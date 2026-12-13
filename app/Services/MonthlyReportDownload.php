<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\Building;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class MonthlyReportDownload
{
    /** @return array{bytes: string, filename: string, mime: string} */
    public function generate(Building $building, User $user, string $month, string $format, string $expectedFingerprint): array
    {
        abort_unless(in_array($format, ['pdf', 'xlsx'], true), 404);
        $reader = app(MonthlyReportSnapshot::class);
        $guard = app(ReportSnapshot::class);
        $snapshot = $reader->read($building, $user, $month);
        $fingerprint = $guard->fingerprint($snapshot);
        $this->check($fingerprint, $expectedFingerprint);
        if (! $snapshot['period']['available']) {
            throw ValidationException::withMessages(['report' => $snapshot['period']['reason']]);
        }
        $bytes = app(MonthlyReportRenderer::class)->render($snapshot, $format);
        if ($bytes === '') {
            throw new \RuntimeException('Report renderer produced no content.');
        }

        return DB::transaction(function () use ($building, $user, $month, $format, $reader, $guard, $snapshot, $fingerprint, $bytes) {
            $guard->lockSources($building, $user);
            $actor = User::findOrFail($user->id);
            abort_unless($actor->canAccessModule('reports'), 403);
            $building = Building::findOrFail($building->id);
            Gate::forUser($actor)->authorize('view', $building);
            $current = $reader->read($building, $actor, $month, $snapshot['generatedAt']);
            $this->check($guard->fingerprint($current), $fingerprint);
            AuditLog::create(['actor_id' => $actor->id, 'forecast_id' => $snapshot['matchedRunId'], 'event' => 'report.downloaded',
                'after' => ['classification' => 'INTERNAL', 'building_id' => $building->id, 'type' => 'monthly', 'period' => $month, 'format' => $format,
                    'dataset_id' => $snapshot['dataset']['id'], 'dataset_fingerprint' => $snapshot['dataset']['fingerprint'],
                    'snapshot_fingerprint' => $fingerprint, 'sha256' => hash('sha256', $bytes), 'bytes' => strlen($bytes),
                    'billing_rows' => count($snapshot['billing']), 'can_view_cost' => $snapshot['canViewCost']]]);

            return ['bytes' => $bytes, 'filename' => 'qc-energy-internal-'.$building->code.'-'.substr($month, 0, 7).'.'.$format,
                'mime' => $format === 'pdf' ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
        }, 3);
    }

    private function check(string $actual, string $expected): void
    {
        if (! hash_equals($actual, $expected)) {
            throw ValidationException::withMessages(['report' => 'Report sources or permissions changed. Refresh the monthly report before printing or downloading.']);
        }
    }
}
