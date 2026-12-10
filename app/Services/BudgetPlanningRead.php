<?php

namespace App\Services;

use App\Models\Building;
use App\Models\Forecast;
use App\Models\User;
use Brick\Math\BigDecimal;
use Brick\Math\RoundingMode;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class BudgetPlanningRead
{
    /** @return array<string, mixed> */
    public function read(Building $building, User $user): array
    {
        return DB::transaction(function () use ($building, $user) {
            $actor = User::findOrFail($user->id);
            abort_unless($actor->canAccessModule('budget_planning'), 403);
            $building = Building::findOrFail($building->id);
            Gate::forUser($actor)->authorize('view', $building);
            $view = app(ForecastRead::class)->read($building, $actor);
            $result = ['state' => 'forecast_unavailable', 'reason' => 'No current eligible issued forecast is available. Review forecast readiness in Forecasting.',
                'forecastState' => $view['eligibility']['reason'] ?? null, 'latestVerifiedPeriod' => $view['latestVerifiedPeriod'],
                'forecast' => null, 'tariff' => null, 'estimatedCost' => null, 'lowerCost' => null, 'upperCost' => null, 'rangeReason' => null];
            $current = $view['current'];
            if ($current === null || $current['state'] !== 'current' || ! $current['sourceCurrent']) {
                return $result;
            }
            // ForecastRead establishes eligibility/current source. Use original decimal casts,
            // never its float presentation DTO, for all financial arithmetic.
            $forecast = Forecast::where('building_id', $building->id)->findOrFail($current['id']);
            if (! $this->decimal($forecast->predicted_kwh)) {
                return [...$result, 'reason' => 'The stored forecast value is invalid.'];
            }
            $value = BigDecimal::of($forecast->predicted_kwh);
            $boundsValid = $this->decimal($forecast->lower_kwh) && $this->decimal($forecast->upper_kwh)
                && BigDecimal::of($forecast->lower_kwh)->isLessThanOrEqualTo($value)
                && BigDecimal::of($forecast->upper_kwh)->isGreaterThanOrEqualTo($value);
            $result['forecast'] = ['id' => $forecast->id, 'targetMonth' => $forecast->target_month->toDateString(),
                'kwh' => $forecast->predicted_kwh, 'lowerKwh' => $boundsValid ? $forecast->lower_kwh : null, 'upperKwh' => $boundsValid ? $forecast->upper_kwh : null,
                'issuedAt' => $forecast->issued_at?->toIso8601String(), 'trainingEndMonth' => $forecast->training_end_month->toDateString(),
                'model' => $forecast->model_name, 'modelVersion' => $forecast->model_version, 'datasetVersion' => $current['datasetVersion'],
                'datasetFingerprint' => $forecast->dataset_fingerprint];
            $tariff = app(BudgetTariffAuthorization::class)->resolve($building, $forecast->target_month->toDateString(), $actor);
            $result = [...$result, ...$tariff];
            $result['rangeReason'] = $boundsValid ? null : 'Stored empirical bounds are missing or invalid; no cost range is available.';
            if ($tariff['tariff'] === null) {
                return $result;
            }
            $rate = BigDecimal::of($tariff['tariff']['rate']);
            $result['estimatedCost'] = (string) $value->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp);
            if ($boundsValid) {
                $result['lowerCost'] = (string) BigDecimal::of($forecast->lower_kwh)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp);
                $result['upperCost'] = (string) BigDecimal::of($forecast->upper_kwh)->multipliedBy($rate)->toScale(2, RoundingMode::HalfUp);
            }

            return $result;
        });
    }

    private function decimal(mixed $value): bool
    {
        return is_string($value) && preg_match('/^\d+(\.\d+)?$/D', $value) === 1;
    }
}
