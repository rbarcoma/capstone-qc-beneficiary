<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\DssConfiguration;
use App\Models\Forecast;
use App\Models\MonthlyRecord;
use App\Models\User;
use App\Services\BudgetPlanningRead;
use App\Services\BudgetTariffAuthorization;
use App\Services\PythonForecast;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Tests\Support\ReviewedDssData;
use Tests\TestCase;

class BudgetPlanningTest extends TestCase
{
    use RefreshDatabase, ReviewedDssData {
        ReviewedDssData::beforeRefreshingDatabase insteadof RefreshDatabase;
    }

    private Forecast $run;

    private DssConfiguration $tariff;

    protected function setUp(): void
    {
        parent::setUp();
        $this->f = $this->forecastFixture();
        $this->reviewer = User::factory()->admin()->create();
        $this->run = Forecast::findOrFail($this->issue());
        $this->tariff = $this->configuration('R1', kind: 'tariff');
    }

    private function authorization(): array
    {
        return ['building_id' => $this->f['building']->id, 'from' => '2026-09-01', 'to' => '2026-09-01',
            'authorization_reference' => 'SYNTHETIC isolated budget permission', 'authorized_by' => 'Fictional test authority', 'authorized_at' => '2026-01-01T00:00:00+00:00',
            'tariff' => ['configuration_id' => $this->tariff->id, 'version' => $this->tariff->version, 'approved_hash' => $this->tariff->approved_hash]];
    }

    private function authorizeTariff(): void
    {
        config(['budget_planning.authorizations' => [$this->authorization()]]);
    }

    private function read(): array
    {
        return app(BudgetPlanningRead::class)->read($this->f['building'], $this->f['user']);
    }

    public function test_reviewed_database_tariff_alone_never_authorizes_costs(): void
    {
        $this->assertSame([], config('budget_planning.authorizations'));
        $result = $this->read();
        $this->assertSame('420.000', $result['forecast']['kwh']);
        $this->assertSame('not_authorized', $result['state']);
        foreach (['tariff', 'estimatedCost', 'lowerCost', 'upperCost'] as $key) {
            $this->assertNull($result[$key]);
        }
    }

    public function test_exact_decimal_half_up_values_and_read_only_projection(): void
    {
        $this->authorizeTariff();
        DB::table('forecasts')->where('id', $this->run->id)->update(['predicted_kwh' => '1.002', 'lower_kwh' => '1.001', 'upper_kwh' => '1.003']);
        $before = [];
        foreach (['forecasts', 'monthly_records', 'datasets', 'audit_logs', 'dss_configurations', 'dss_configuration_events', 'recommendations', 'actions'] as $table) {
            $before[$table] = DB::table($table)->get()->toJson();
        }
        $this->mock(PythonForecast::class)->shouldNotReceive('evaluate');
        $result = $this->read();
        $this->assertSame('2.51', $result['estimatedCost']);
        $this->assertSame('2.50', $result['lowerCost']);
        $this->assertSame('2.51', $result['upperCost']);
        $this->assertSame('1.002', $result['forecast']['kwh']);
        $this->assertSame('available', $result['state']);
        $response = $this->actingAs($this->f['user'])->get('/budget-planning');
        $response->assertOk()->assertInertia(fn ($p) => $p->component('budget-planning')->where('budget.estimatedCost', '2.51')
            ->missing('budget.tariff.payload')->missing('budget.tariff.sourceSnapshot')->missing('budget.tariff.approved_hash')
            ->missing('budget.forecast.worker_result'));
        $this->assertStringContainsString('no-store', $response->headers->get('Cache-Control'));
        $this->assertStringNotContainsString($this->f['meters'][0]->meralco_account_ref, $response->getContent());
        foreach ($before as $table => $rows) {
            $this->assertSame($rows, DB::table($table)->get()->toJson(), $table);
        }
        $this->assertSame([], config('recommendations.activations'));
        $this->assertNull(config('recommendations.policy_fingerprint'));
    }

    public function test_large_decimal_values_are_not_float_rounded_and_real_zero_is_preserved(): void
    {
        $this->transition($this->tariff, $this->reviewer, 'revoke');
        $this->tariff = $this->configuration('R1', ['rate_php_per_kwh' => '0.00001'], 'tariff');
        $this->authorizeTariff();
        DB::table('forecasts')->where('id', $this->run->id)->update(['predicted_kwh' => '999999999999.999', 'lower_kwh' => '999999999999.998', 'upper_kwh' => '999999999999.999']);
        $this->assertSame('10000000.00', $this->read()['estimatedCost']);
        DB::table('forecasts')->where('id', $this->run->id)->update(['predicted_kwh' => '0.000', 'lower_kwh' => '0.000', 'upper_kwh' => '0.000']);
        $this->assertSame('0.00', $this->read()['estimatedCost']);
        $this->assertSame('0.00', $this->read()['lowerCost']);
        $this->transition($this->tariff, $this->reviewer, 'revoke');
        $this->tariff = $this->configuration('R1', ['rate_php_per_kwh' => '0'], 'tariff');
        $this->authorizeTariff();
        $this->assertSame('0.00', $this->read()['estimatedCost']);
    }

    public function test_invalid_bounds_do_not_fabricate_a_range_or_erase_valid_central_estimate(): void
    {
        $this->authorizeTariff();
        DB::table('forecasts')->where('id', $this->run->id)->update(['lower_kwh' => '421.000', 'upper_kwh' => '419.000']);
        $result = $this->read();
        $this->assertSame('1050.00', $result['estimatedCost']);
        $this->assertNull($result['lowerCost']);
        $this->assertNull($result['upperCost']);
        $this->assertNull($result['forecast']['lowerKwh']);
        $this->assertNotNull($result['rangeReason']);
    }

    public function test_missing_ambiguous_malformed_wrong_building_and_wrong_pins_are_unavailable(): void
    {
        $entry = $this->authorization();
        $pin = $entry['tariff'];
        $variants = [null, 'invalid', ['key' => $entry], [$entry, $entry],
            [[...$entry, 'building_id' => $entry['building_id'] + 100]], [[...$entry, 'building_id' => (string) $entry['building_id']]],
            [[...$entry, 'from' => '2026-00-01']], [[...$entry, 'to' => '2026-09-02']], [[...$entry, 'from' => '2026-10-01']],
            [[...$entry, 'from' => '2026-08-01', 'to' => '2026-08-01']], [[...$entry, 'authorization_reference' => ' ']],
            [[...$entry, 'authorized_by' => '']], [[...$entry, 'authorized_at' => '2026-02-30T00:00:00+00:00']],
            [[...$entry, 'authorized_at' => '2099-01-01T00:00:00+00:00']], [[...$entry, 'tariff' => null]],
            [[...$entry, 'tariff' => [...$pin, 'version' => 2]]], [[...$entry, 'tariff' => [...$pin, 'configuration_id' => 999999]]],
            [[...$entry, 'tariff' => [...$pin, 'approved_hash' => str_repeat('a', 64)]]],
            [[...$entry, 'from' => '2025-12-01']], [[...$entry, 'to' => '2026-10-01']],
        ];
        foreach ($variants as $entries) {
            config(['budget_planning.authorizations' => $entries]);
            $result = $this->read();
            $this->assertNull($result['estimatedCost'], json_encode($entries));
            $this->assertNull($result['tariff']);
        }
    }

    public function test_revoked_tariff_is_withdrawn_immediately(): void
    {
        $this->authorizeTariff();
        $this->assertSame('available', $this->read()['state']);
        $this->transition($this->tariff, $this->reviewer, 'revoke');
        $this->assertNull($this->read()['estimatedCost']);
    }

    public function test_new_draft_invalidates_old_authorization_without_fallback(): void
    {
        $this->authorizeTariff();
        $this->configuration('R1', kind: 'tariff', approve: false);
        $this->assertSame('tariff_unavailable', $this->read()['state']);
        $this->assertNull($this->read()['tariff']);
    }

    public function test_tampering_independence_source_confirmation_and_scope_checks(): void
    {
        $this->authorizeTariff();
        $original = $this->tariff->getAttributes();
        foreach ([['status' => 'submitted'], ['reviewer_id' => $this->tariff->author_id], ['reviewer_id' => null], ['approval_reference' => ''],
            ['source_confirmation' => null], ['source_confirmation' => json_encode(['actorId' => $this->tariff->author_id, 'contentHash' => $this->tariff->approved_hash])],
            ['source_confirmation' => json_encode(['actorId' => 42, 'contentHash' => str_repeat('a', 64)])],
            ['payload' => json_encode([...$this->tariff->payload, 'rate_php_per_kwh' => '999'])], ['scope_hash' => str_repeat('0', 64)],
            ['building_id' => Building::factory()->create()->id], ['valid_to' => '2026-08-01']] as $change) {
            DB::table('dss_configurations')->where('id', $this->tariff->id)->update($change);
            $this->assertNull($this->read()['estimatedCost'], json_encode($change));
            DB::table('dss_configurations')->where('id', $this->tariff->id)->update($original);
        }
        $this->f['meters'][0]->update(['status' => 'inactive']);
        $this->assertSame('tariff_unavailable', app(BudgetTariffAuthorization::class)->resolve($this->f['building'], '2026-09-01', $this->f['user'])['state']);
    }

    public function test_overlapping_approved_tariffs_fail_closed_even_when_out_of_band(): void
    {
        $this->authorizeTariff();
        $copy = $this->tariff->getAttributes();
        unset($copy['id']);
        $copy['version'] = 0;
        DB::table('dss_configurations')->insert($copy);
        $this->assertSame('ambiguous_tariff', $this->read()['state']);
        $this->assertNull($this->read()['estimatedCost']);
    }

    public function test_corrections_and_engine_changes_withhold_old_forecasts(): void
    {
        $this->authorizeTariff();
        DB::table('forecasts')->where('id', $this->run->id)->update(['issuance_key' => str_repeat('1', 64), 'engine_signature' => 'previous-engine']);
        $this->assertSame('forecast_unavailable', $this->read()['state']);
        DB::table('forecasts')->where('id', $this->run->id)->update(['issuance_key' => $this->run->issuance_key, 'engine_signature' => $this->run->engine_signature]);
        MonthlyRecord::where('meter_id', $this->f['meters'][0]->id)->firstOrFail()->update(['verification_status' => 'draft', 'version' => 2]);
        $result = $this->read();
        $this->assertSame('forecast_unavailable', $result['state']);
        $this->assertNull($result['forecast']);
        $this->assertNull($result['estimatedCost']);
    }

    public function test_all_roles_account_restrictions_and_module_independence(): void
    {
        $this->authorizeTariff();
        $this->get('/budget-planning')->assertRedirect('/login');
        foreach (['admin', 'energy_manager', 'budget_officer', 'viewer'] as $role) {
            $user = User::factory()->role($role)->create();
            $user->moduleRestrictions()->create(['module_key' => 'decision_support']);
            $user->moduleRestrictions()->create(['module_key' => 'forecasting']);
            $this->actingAs($user)->get('/budget-planning')->assertOk()->assertInertia(fn ($p) => $p->where('budget.estimatedCost', '1050.00'));
            $user->moduleRestrictions()->create(['module_key' => 'budget_planning']);
            $this->get('/budget-planning')->assertForbidden();
        }
        $facilities = User::factory()->role('facilities_personnel')->create();
        $facilities->buildings()->attach($this->f['building']);
        $this->actingAs($facilities)->get('/budget-planning')->assertForbidden();
        $this->actingAs(User::factory()->admin()->create(['is_active' => false]))->get('/budget-planning')->assertRedirect('/login');
        $this->actingAs(User::factory()->admin()->create(['must_change_password' => true, 'temporary_password_expires_at' => now()->addDay()]))->get('/budget-planning')->assertRedirect(route('password.setup'));
    }

    public function test_direct_service_does_not_bypass_facilities_or_persisted_restrictions(): void
    {
        $this->authorizeTariff();
        $user = $this->f['user'];
        DB::table('users')->where('id', $user->id)->update(['role' => 'facilities_personnel']);
        $this->expectException(HttpException::class);
        app(BudgetPlanningRead::class)->read($this->f['building'], $user);
    }

    public function test_empty_building_selection_and_client_input_cannot_authorize_or_change_calculations(): void
    {
        $empty = Building::factory()->create(['code' => 'EMPTY_BUDGET']);
        $this->actingAs($this->f['user'])->get('/budget-planning?building='.$empty->code)->assertInertia(fn ($p) => $p->where('budget.forecast', null)->where('budget.state', 'forecast_unavailable'));
        $this->get('/budget-planning?building=NOT_ALLOWED')->assertNotFound();
        $this->get('/budget-planning?building[]=bad')->assertNotFound();
        $this->get('/budget-planning?building='.$this->f['building']->code.'&tariff=1&target_month=2030-01-01&forecast_id=999')
            ->assertInertia(fn ($p) => $p->where('budget.estimatedCost', null)->where('budget.forecast.targetMonth', '2026-09-01'));
        $this->authorizeTariff();
        $this->get('/budget-planning?building='.$this->f['building']->code.'&tariff=1')->assertInertia(fn ($p) => $p->where('budget.estimatedCost', '1050.00'));
        $this->post('/budget-planning', ['tariff' => '1'])->assertStatus(405);
    }
}
