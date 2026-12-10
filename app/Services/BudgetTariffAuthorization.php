<?php

namespace App\Services;

use App\Models\Building;
use App\Models\DssConfiguration;
use App\Models\User;
use DateTimeImmutable;

class BudgetTariffAuthorization
{
    /** @return array{state: string, reason: string, tariff: array<string, mixed>|null} */
    public function resolve(Building $building, string $month, User $user): array
    {
        $actor = User::findOrFail($user->id);
        abort_unless($actor->canAccessModule('budget_planning') && $actor->hasBuildingAccess($building), 403);
        $entries = config('budget_planning.authorizations');
        if ($entries === []) {
            return $this->unavailable('not_authorized', 'No planning tariff has been authorized for this building and forecast month.');
        }
        if (! is_array($entries) || ! array_is_list($entries) || ! $this->month($month)) {
            return $this->unavailable('invalid_authorization', 'The planning tariff authorization is invalid.');
        }
        $matches = [];
        foreach ($entries as $entry) {
            if (! $this->validEntry($entry)) {
                return $this->unavailable('invalid_authorization', 'The planning tariff authorization is incomplete or invalid.');
            }
            if ($entry['building_id'] === $building->id && $entry['from'] <= $month && $entry['to'] >= $month) {
                $matches[] = $entry;
            }
        }
        if (count($matches) !== 1) {
            return $this->unavailable(count($matches) > 1 ? 'ambiguous_authorization' : 'not_authorized',
                count($matches) > 1 ? 'Multiple planning authorizations cover this building and forecast month.' : 'No planning tariff has been authorized for this building and forecast month.');
        }
        $entry = $matches[0];
        $pin = $entry['tariff'];
        $row = DssConfiguration::find($pin['configuration_id']);
        $workflow = app(DssConfigurationWorkflow::class);
        if (! $row || $row->building_id !== $building->id || $row->kind !== 'tariff' || $row->subject_key !== 'R1'
            || $row->version !== $pin['version'] || $row->status !== 'approved'
            || ! is_string($row->approved_hash) || $row->approved_hash !== $row->content_hash
            || ! hash_equals($row->approved_hash, $pin['approved_hash']) || ! hash_equals($row->approved_hash, $workflow->hash($row))
            || $row->reviewer_id === null || $row->reviewer_id === $row->author_id || trim((string) $row->approval_reference) === ''
            || ($row->source_confirmation['contentHash'] ?? null) !== $row->approved_hash
            || ! is_int($row->source_confirmation['actorId'] ?? null) || $row->source_confirmation['actorId'] <= 0
            || $row->source_confirmation['actorId'] === $row->author_id
            || ! $row->valid_from || ! $row->valid_to
            || $row->valid_from->toDateString() > $entry['from'] || $row->valid_to->toDateString() < $entry['to']
            || DssConfiguration::where('building_id', $building->id)->where('kind', 'tariff')->where('subject_key', 'R1')->where('version', '>', $row->version)->exists()
            || ! $workflow->fresh($row, $actor)) {
            return $this->unavailable('tariff_unavailable', 'The authorized tariff is no longer approved, current, or applicable. A current reviewed version must be explicitly authorized.');
        }
        if (DssConfiguration::where('building_id', $building->id)->where('kind', 'tariff')->where('subject_key', 'R1')->where('status', 'approved')
            ->where('valid_from', '<=', $month)->where('valid_to', '>=', $month)->count() !== 1) {
            return $this->unavailable('ambiguous_tariff', 'Multiple approved tariffs cover this building and forecast month.');
        }
        $payload = $row->payload;
        foreach (['source_reference', 'included_charges', 'excluded_charges'] as $field) {
            if (! is_string($payload[$field] ?? null) || trim($payload[$field]) === '') {
                return $this->unavailable('invalid_tariff', 'The planning tariff is missing its charge scope or source.');
            }
        }
        if (! in_array($payload['tariff_basis'] ?? null, ['energy_only', 'blended_planning'], true)
            || ! is_string($payload['rate_php_per_kwh'] ?? null) || ! preg_match('/^\d{1,12}(\.\d{1,8})?$/D', $payload['rate_php_per_kwh'])
            || ! is_string($payload['source_document_hash'] ?? null) || ! preg_match('/^[a-f0-9]{64}$/D', $payload['source_document_hash'])) {
            return $this->unavailable('invalid_tariff', 'The planning tariff rate, basis, or source evidence is invalid.');
        }

        // Explicit projection: never expose the configuration payload/source snapshot wholesale.
        return ['state' => 'available', 'reason' => 'Explicitly authorized planning tariff.', 'tariff' => [
            'id' => $row->id, 'version' => $row->version, 'rate' => $payload['rate_php_per_kwh'], 'basis' => $payload['tariff_basis'],
            'source' => $payload['source_reference'], 'includedCharges' => $payload['included_charges'], 'excludedCharges' => $payload['excluded_charges'],
            'validFrom' => $row->valid_from->toDateString(), 'validTo' => $row->valid_to->toDateString(),
            'authorizationReference' => $entry['authorization_reference'], 'authorizedFrom' => $entry['from'], 'authorizedTo' => $entry['to'],
        ]];
    }

    private function validEntry(mixed $entry): bool
    {
        if (! is_array($entry) || ! is_int($entry['building_id'] ?? null) || $entry['building_id'] <= 0
            || ! $this->month($entry['from'] ?? null) || ! $this->month($entry['to'] ?? null) || $entry['from'] > $entry['to']) {
            return false;
        }
        foreach (['authorization_reference', 'authorized_by', 'authorized_at'] as $field) {
            if (! is_string($entry[$field] ?? null) || trim($entry[$field]) === '') {
                return false;
            }
        }
        $at = DateTimeImmutable::createFromFormat('!Y-m-d\TH:i:sP', $entry['authorized_at']);
        $pin = $entry['tariff'] ?? null;

        return $at !== false && $at->format('Y-m-d\TH:i:sP') === $entry['authorized_at'] && $at->getTimestamp() <= now()->timestamp
            && is_array($pin) && is_int($pin['configuration_id'] ?? null) && $pin['configuration_id'] > 0
            && is_int($pin['version'] ?? null) && $pin['version'] > 0 && is_string($pin['approved_hash'] ?? null)
            && preg_match('/^[a-f0-9]{64}$/D', $pin['approved_hash']) === 1;
    }

    private function month(mixed $value): bool
    {
        if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-01$/D', $value)) {
            return false;
        }
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);

        return $date !== false && $date->format('Y-m-d') === $value;
    }

    /** @return array{state: string, reason: string, tariff: null} */
    private function unavailable(string $state, string $reason): array
    {
        return ['state' => $state, 'reason' => $reason, 'tariff' => null];
    }
}
