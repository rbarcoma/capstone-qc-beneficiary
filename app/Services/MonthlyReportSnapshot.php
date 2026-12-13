<?php

namespace App\Services;

use App\Models\Action;
use App\Models\Building;
use App\Models\Forecast;
use App\Models\ProcessedRecord;
use App\Models\Recommendation;
use App\Models\User;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class MonthlyReportSnapshot
{
    /** @return list<array<string, mixed>> */
    public function periods(Building $building, User $user): array
    {
        $building = Building::findOrFail($building->id);
        $inspection = app(BuildingDataset::class)->inspect($building);
        $analytics = app(BuildingAnalytics::class)->read($building, $user);
        $complete = array_column($inspection['rows'], null, 'month');
        $processed = array_column($analytics['rows'], null, 'month');
        $billingIssues = [];
        foreach ($inspection['issues'] as $issue) {
            if ($issue['kind'] === 'billing') {
                $billingIssues[$issue['month']] = $issue['message'];
            }
        }
        $periods = [];
        foreach ($inspection['manifest']['coverage'] as $month => $records) {
            $verified = count(array_filter($records, fn ($record) => $record['status'] === 'verified'));
            if ($verified === 0) {
                continue;
            }
            $available = isset($processed[$month]);
            $state = $available ? 'Ready' : (! isset($complete[$month]) ? 'Incomplete' : ($analytics['stale'] ? 'Outdated' : 'Not processed'));
            $reason = $available ? 'Complete verified records in the current processed dataset.' : (
                ! isset($complete[$month])
                    ? ($billingIssues[$month] ?? 'Complete verified records are required for every registered meter.')
                    : ($analytics['stale'] ? 'Sources changed. Reprocess verified records before viewing or exporting.' : 'Build a current processed dataset before viewing or exporting.'));
            $periods[] = ['month' => $month, 'state' => $state, 'reason' => $reason, 'available' => $available, 'verifiedRecords' => $verified];
        }
        usort($periods, fn ($a, $b) => strcmp($b['month'], $a['month']));

        return $periods;
    }

    /** @return array<string, mixed> */
    public function read(Building $building, User $user, string $month, ?string $generatedAt = null): array
    {
        return DB::transaction(function () use ($building, $user, $month, $generatedAt) {
            $actor = User::findOrFail($user->id);
            abort_unless($actor->canAccessModule('reports'), 403);
            $building = Building::findOrFail($building->id);
            Gate::forUser($actor)->authorize('view', $building);
            $period = collect($this->periods($building, $actor))->firstWhere('month', $month);
            abort_unless($period !== null, 404);
            $analytics = app(BuildingAnalytics::class)->read($building, $actor);
            $row = collect($analytics['rows'])->firstWhere('month', $month);
            if ($row && ! $analytics['canViewCost']) {
                $row = Arr::except($row, ['costPhp', 'costMomPercent']);
            }
            $record = $row ? ProcessedRecord::where('dataset_id', $analytics['dataset']['id'])->whereDate('month', $month)->firstOrFail() : null;
            $billing = [];
            foreach ($record->source_snapshot ?? [] as $source) {
                $bill = ['recordId' => $source['id'], 'meterId' => $source['meter_id'], 'kwh' => (float) $source['kwh'],
                    'billedDemandKw' => $source['billed_demand_kw'] === null ? null : (float) $source['billed_demand_kw'],
                    'powerFactor' => $source['power_factor'] === null ? null : (float) $source['power_factor'],
                    'version' => $source['version'], 'verifiedAt' => $source['verified_at'] ?? null];
                if ($analytics['canViewCost']) {
                    $bill['costPhp'] = $source['cost_php'] === null ? null : (float) $source['cost_php'];
                }
                $billing[] = $bill;
            }
            $next = Carbon::parse($month)->addMonth()->toDateString();
            $run = Forecast::where('building_id', $building->id)->whereDate('training_end_month', $month)->whereDate('target_month', $next)
                ->orderByDesc('issued_at')->orderByDesc('id')->first();
            $forecast = $row && $run ? app(ForecastRead::class)->read($building, $actor, $run->id)['evaluation'] : null;
            $forecastAvailable = $forecast !== null && $forecast['sourceCurrent'];
            $forecastReason = ! $row ? $period['reason'] : (! $run ? 'No stored forecast trained through this reporting month and targeting the following month.' : (
                $forecastAvailable ? 'Stored next-month forecast; issuance date is shown. It may have been issued after the reporting month.' : 'The matched run’s training sources changed. Its prediction and model evidence are withheld; no other run is substituted.'));
            $recommendations = [];
            $actions = [];
            if ($forecastAvailable) {
                $recommendations = Recommendation::where('forecast_id', $run->id)->where('source_fingerprint', $run->dataset_fingerprint)
                    ->where('evaluation_status', 'evaluated')
                    ->unless($analytics['canViewCost'], fn ($query) => $query->where('contains_cost_data', false)->where('rule_code', '!=', 'R1'))
                    ->with(['decisions' => fn ($query) => $query->orderBy('id')])->orderBy('id')->limit(501)->get()
                    ->map(fn (Recommendation $item) => [
                        ...$item->only(['id', 'rule_code', 'title', 'message', 'priority', 'evidence', 'decision', 'version']),
                        'decisions' => $item->decisions->map(fn ($decision) => ['state' => $decision->to_state, 'recordedAt' => $decision->created_at?->toIso8601String()])->all(),
                    ])->all();
                $actions = Action::query()->forUser($actor)->whereIn('recommendation_id', array_column($recommendations, 'id'))
                    ->whereHas('recommendation.decisions', fn ($query) => $query->where('to_state', 'accepted'))
                    ->with(['owner:id,name', 'recommendation'])->orderBy('id')->limit(501)->get()->map(fn (Action $action) => [
                        'id' => $action->id, 'title' => $action->title, 'owner' => $action->owner_id === null ? 'Former user' : $action->owner->name,
                        'dueDate' => $action->due_date->toDateString(), 'status' => $action->status, 'version' => $action->version,
                        'sourceForecastId' => $action->recommendation->forecast_id,
                    ])->all();
            }
            if (count($billing) > 5000 || count($recommendations) > 500 || count($actions) > 500) {
                throw ValidationException::withMessages(['report' => 'This month exceeds the synchronous report capacity (5,000 billing rows / 500 advice or action rows). No partial report was generated.']);
            }

            $report = ['reportVersion' => 'internal-monthly-v1', 'classification' => 'INTERNAL', 'building' => $building->only(['id', 'code', 'name']),
                'month' => $month, 'period' => $period, 'generatedAt' => $generatedAt ?? now()->toIso8601String(),
                'dataset' => $analytics['dataset'], 'canViewCost' => $analytics['canViewCost'], 'analytics' => $row, 'billing' => $billing,
                'forecast' => $forecast, 'forecastReason' => $forecastReason, 'matchedRunId' => $run?->id,
                'recommendations' => $recommendations, 'actions' => $actions,
                'recommendationReason' => ! $forecastAvailable ? $forecastReason : ($recommendations === [] ? 'No accessible evaluated recommendations were stored for the matched run.' : 'Recorded evidence for the matched run. Decisions shown are the latest recorded state; this is not current actionable advice.'),
                'actionReason' => ! $forecastAvailable ? $forecastReason : ($actions === [] ? 'No accessible accepted actions are linked to the matched run.' : 'Current follow-up status of accepted work linked to the matched run; not month-end status or measured savings.'),
                'renewableReason' => 'No saved renewable assessment exists for this reporting period. Scenario calculations are not stored monthly assessments; current scenarios are not substituted.',
                'budgetReason' => $analytics['canViewCost'] ? 'No saved budget allocation or estimate exists for this reporting period. Current planning estimates and tariffs are not substituted.' : 'Budget and cost information is excluded for your role.',
                'limitations' => [
                    'Prepared now from currently verified records. This is not an immutable month-end archive; later corrections may supersede it.',
                    'Complete building totals require every registered, non-removed meter, including inactive meters. Historical meter effective dates are not recorded.',
                    'Billed demand is a bill measure, not an interval peak. Multi-meter coincident peak demand is unknown; individual demands are not summed.',
                    'Forecasts match this building, training through the reporting month and targeting the following month. The latest matching issuance is checked without fallback.',
                    'Empirical forecast bounds are not calibrated confidence or a guaranteed outcome. Model evidence retains its original held-out periods.',
                    'Private account references, record notes and raw correction history are excluded. Internal distribution only.',
                ],
                'issues' => array_values(array_filter($analytics['issues'], fn ($issue) => $issue['month'] === $month)),
            ];

            return [...$report, 'sections' => app(MonthlyReportContent::class)->sections($report)];
        });
    }
}
