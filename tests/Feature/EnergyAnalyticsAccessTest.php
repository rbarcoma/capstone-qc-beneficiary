<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\Dataset;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use App\Models\User;
use App\Models\WeatherRecord;
use App\Services\BuildingDataset;
use App\Services\DataFingerprint;
use App\Services\NasaPowerWeather;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Mockery;
use Tests\TestCase;

class EnergyAnalyticsAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-11-14 12:00:00', 'UTC'));
        Http::preventStrayRequests();
    }

    private function meter(string $code, ?float $area = 100): Meter
    {
        return Meter::factory()->create(['building_id' => Building::factory()->create(['code' => $code, 'name' => $code, 'floor_area_m2' => $area])->id, 'meralco_account_ref' => 'PRIVATE-'.$code.'-4321']);
    }

    private function record(Meter $meter, string $month, string $kwh, ?string $cost = '98765.43'): MonthlyRecord
    {
        return MonthlyRecord::create(['meter_id' => $meter->id, 'month' => $month.'-01', 'kwh' => $kwh, 'cost_php' => $cost, 'source' => 'manual', 'verification_status' => 'verified'])->refresh();
    }

    private function weatherRecord(string $month, bool $complete = true): WeatherRecord
    {
        $values = ['T2M' => $complete ? 26.582903 : null, 'RH2M' => 84.920323, 'PRECTOTCORR' => 0, 'rainfall_total_mm' => 0, 'ALLSKY_SFC_SW_DWN' => 4.644958];

        return WeatherRecord::create([
            'location_key' => app(NasaPowerWeather::class)->locationKey(), 'source' => 'NASA_POWER', 'month' => $month.'-01',
            'latitude' => config('weather.latitude'), 'longitude' => config('weather.longitude'), 'weather_values' => $values,
            'units' => [...NasaPowerWeather::UNITS, 'rainfall_total_mm' => 'mm'],
            'quality' => ['expected_days' => 31, 'missing_days' => ['T2M' => $complete ? [] : [$month.'-01']]],
            'is_complete' => $complete, 'raw_values' => [],
            'source_metadata' => ['fixture' => true, 'header' => ['api' => ['version' => 'test'], 'sources' => ['fixture']], 'time_standard' => 'LST'],
            'content_hash' => DataFingerprint::hash($values), 'fetched_at' => now(),
        ]);
    }

    public function test_all_roles_can_view_authorized_analytics_and_comparison_but_only_managers_preprocess(): void
    {
        foreach (['admin', 'energy_manager', 'facilities_personnel', 'budget_officer', 'viewer'] as $role) {
            $this->actingAs(User::factory()->role($role)->create())->get('/energy-analytics')->assertOk();
            $this->get('/building-comparison')->assertOk();
            $response = $this->get('/preprocessing');
            in_array($role, ['admin', 'energy_manager'], true) ? $response->assertOk() : $response->assertForbidden();
        }
        Http::assertNothingSent();
    }

    public function test_guest_requests_redirect_to_login(): void
    {
        foreach (['/preprocessing', '/energy-analytics', '/building-comparison'] as $path) {
            $this->get($path)->assertRedirect('/login');
        }
        $this->post('/preprocessing/build', [])->assertRedirect('/login');
        $this->post('/preprocessing/weather', [])->assertRedirect('/login');
    }

    public function test_build_action_reuses_versions_and_lineage_is_reviewer_only(): void
    {
        $meter = $this->meter('HIGHRISE');
        $record = $this->record($meter, '2026-10', '100');
        $this->actingAs(User::factory()->admin()->create());
        $this->post('/preprocessing/build', ['building_id' => $meter->building_id])->assertSessionHasNoErrors();
        $this->post('/preprocessing/build', ['building_id' => $meter->building_id])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('datasets', 1);
        $dataset = Dataset::firstOrFail();
        $this->get('/preprocessing?building=HIGHRISE')->assertInertia(fn ($page) => $page
            ->where('currentDataset.id', $dataset->id)->where('currentDataset.version', 1));
        $this->getJson("/datasets/{$dataset->id}/lineage")->assertOk()->assertJsonPath('dataset.input_manifest.verified_records.0.id', $record->id)->assertJsonCount(1, 'records.data');
        foreach (['facilities_personnel', 'budget_officer', 'viewer'] as $role) {
            $this->actingAs(User::factory()->role($role)->create());
            $this->post('/preprocessing/build', ['building_id' => $meter->building_id])->assertForbidden();
            $this->post('/preprocessing/weather', ['start' => '2025-01', 'end' => '2025-01'])->assertForbidden();
            $this->getJson("/datasets/{$dataset->id}/lineage")->assertForbidden();
        }
        Http::assertNothingSent();
    }

    public function test_weather_http_action_is_explicit_and_passes_the_authenticated_actor(): void
    {
        $admin = User::factory()->admin()->create();
        $this->mock(NasaPowerWeather::class, function ($mock) use ($admin) {
            $mock->shouldReceive('sync')->once()->with('2025-01', '2025-01', Mockery::on(fn ($actor) => $actor->id === $admin->id))
                ->andReturn(['created' => 1, 'updated' => 0, 'unchanged' => 0, 'incomplete' => 0]);
        });
        $this->actingAs($admin)->post('/preprocessing/weather', ['start' => '2025-01', 'end' => '2025-01'])->assertRedirect()->assertSessionHasNoErrors()->assertSessionHas('operationResult');
    }

    public function test_facilities_analytics_and_comparison_do_not_expose_unassigned_buildings_or_costs(): void
    {
        $own = $this->meter('HIGHRISE');
        $other = $this->meter('TREASURY');
        $this->record($own, '2026-10', '100');
        $this->record($other, '2026-10', '500');
        $manager = User::factory()->role('energy_manager')->create();
        app(BuildingDataset::class)->build($own->building, $manager);
        app(BuildingDataset::class)->build($other->building, $manager);
        $facilities = User::factory()->role('facilities_personnel')->create();
        $facilities->buildings()->attach($own->building_id);
        $response = $this->actingAs($facilities)->get('/energy-analytics');
        $response->assertInertia(fn ($page) => $page->has('buildings', 1)->has('analytics.rows', 1)
            ->where('analytics.rows.0.kwh', 100)->where('analytics.rows.0.costPhp', null)->where('analytics.canViewCost', false)
            ->missing('analytics.dataset.input_manifest'));
        $this->assertStringNotContainsString('98765.43', $response->getContent());
        $this->assertStringNotContainsString('PRIVATE-', $response->getContent());
        $this->get('/energy-analytics?building=TREASURY')->assertNotFound();
        $this->get('/building-comparison')->assertInertia(fn ($page) => $page->has('rows', 1)->where('rows.0.name', 'HIGHRISE')->where('rows.0.costPhp', null));
    }

    public function test_comparisons_use_a_common_month_and_do_not_rank_unknown_cost_or_intensity(): void
    {
        $first = $this->meter('HIGHRISE');
        $second = $this->meter('TREASURY', null);
        $this->record($first, '2026-09', '100');
        $this->record($first, '2026-10', '1000');
        $this->record($second, '2026-09', '200', null);
        $manager = User::factory()->role('energy_manager')->create();
        app(BuildingDataset::class)->build($first->building, $manager);
        app(BuildingDataset::class)->build($second->building, $manager);
        $this->actingAs(User::factory()->role('viewer')->create())->get('/building-comparison')
            ->assertInertia(fn ($page) => $page->where('selectedPeriod', '2026-09-01')->where('portfolioKwh', 300)->where('portfolioCostPhp', null)
                ->where('rows.0.kwh', 100)->where('rows.0.kwhRank', 2)->where('rows.1.kwhRank', 1)
                ->where('rows.1.costPhpRank', null)->where('rows.1.kwhPerM2Rank', null));
        $this->get('/building-comparison?period=2026-10-01')->assertNotFound();
    }

    public function test_no_portfolio_sum_is_shown_when_one_building_is_stale_or_missing(): void
    {
        $first = $this->meter('HIGHRISE');
        $second = $this->meter('TREASURY');
        $this->record($first, '2026-10', '100');
        $other = $this->record($second, '2026-10', '200');
        $manager = User::factory()->role('energy_manager')->create();
        app(BuildingDataset::class)->build($first->building, $manager);
        app(BuildingDataset::class)->build($second->building, $manager);
        $other->update(['verification_status' => 'draft', 'version' => 2]);
        $this->actingAs($manager)->get('/building-comparison')->assertInertia(fn ($page) => $page
            ->where('portfolioKwh', null)->has('periods', 0)->where('rows.0.kwh', null)->where('rows.1.stale', true));
    }

    public function test_dashboard_and_registry_use_complete_building_periods_and_hide_stale_trends(): void
    {
        $meter = $this->meter('HIGHRISE');
        $second = Meter::factory()->create(['building_id' => $meter->building_id]);
        $this->record($meter, '2026-10', '100');
        $admin = User::factory()->admin()->create();
        $this->actingAs($admin)->get('/dashboard')->assertInertia(fn ($page) => $page->where('kpis.verifiedMonths', 0)->where('readiness.0.verifiedCoverage', 0)->has('trend', 0));
        $this->get('/buildings-meters')->assertInertia(fn ($page) => $page->where('buildings.0.verifiedMonths', 0));
        $other = $this->record($second, '2026-10', '200');
        app(BuildingDataset::class)->build($meter->building, $admin);
        $this->get('/dashboard')->assertInertia(fn ($page) => $page->where('kpis.verifiedMonths', 1)->has('trend', 1)->where('trend.0.kwh', 300));
        $other->update(['verification_status' => 'draft', 'version' => 2]);
        $this->get('/dashboard')->assertInertia(fn ($page) => $page->where('kpis.verifiedMonths', 0)->has('trend', 0));
    }

    public function test_preprocessing_summaries_use_selected_current_inputs_and_suppress_stale_processed_counts(): void
    {
        $meter = $this->meter('PREPROCESS_STATS');
        $this->record($meter, '2026-08', '100');
        $october = $this->record($meter, '2026-10', '200');
        $this->weatherRecord('2026-08');
        $this->weatherRecord('2026-10', false);
        $this->meter('EMPTY');
        $admin = User::factory()->admin()->create();
        $this->actingAs($admin)->get('/preprocessing?building=PREPROCESS_STATS')->assertInertia(fn ($page) => $page
            ->where('metrics.verified', 2)->where('metrics.processed', 0)->where('metrics.gaps', 1)->where('metrics.weatherComplete', 1)
            ->where('currentDataset', null)->where('latestVerifiedPeriod', '2026-10-01'));
        $dataset = app(BuildingDataset::class)->build($meter->building, $admin)['dataset'];
        $this->get('/preprocessing?building=PREPROCESS_STATS&weather_search=no-match')->assertInertia(fn ($page) => $page
            ->where('metrics.verified', 2)->where('metrics.processed', 2)->where('metrics.weatherComplete', 1)
            ->where('currentDataset.id', $dataset->id)->where('versions.data.0.current', true)->where('weather.total', 0));
        $october->update(['kwh' => 210, 'version' => 2]);
        $this->get('/preprocessing?building=PREPROCESS_STATS')->assertInertia(fn ($page) => $page
            ->where('metrics.verified', 2)->where('metrics.processed', 0)->where('metrics.weatherComplete', 1)
            ->where('currentDataset', null)->where('versions.total', 1)->where('versions.data.0.id', $dataset->id)->where('versions.data.0.current', false));
        $this->get('/preprocessing?building=EMPTY')->assertInertia(fn ($page) => $page
            ->where('metrics.verified', 0)->where('metrics.processed', 0)->where('metrics.gaps', 0)->where('metrics.weatherComplete', 0)
            ->where('versions.total', 0)->where('latestVerifiedPeriod', null));
        $this->assertDatabaseCount('datasets', 1);
        $this->assertDatabaseCount('processed_records', 2);
        Http::assertNothingSent();
    }

    public function test_preprocessing_weather_filters_keep_precision_provenance_and_independent_pagination(): void
    {
        $meter = $this->meter('PREPROCESS_PAGES');
        $record = $this->record($meter, '2026-10', '100');
        for ($month = 1; $month <= 12; $month++) {
            $this->weatherRecord(sprintf('2025-%02d', $month), $month !== 1);
        }
        $this->weatherRecord('2026-10');
        $otherLocation = $this->weatherRecord('2024-12');
        $otherLocation->update(['location_key' => 'OTHER-LOCATION']);
        $admin = User::factory()->admin()->create();
        for ($version = 1; $version <= 11; $version++) {
            $record->update(['kwh' => 100 + $version, 'version' => $version]);
            $dataset = app(BuildingDataset::class)->build($meter->building, $admin)['dataset'];
        }
        $this->actingAs($admin);
        $response = $this->get('/preprocessing?building=PREPROCESS_PAGES&versions_page=2&weather_search=2025&weather_year=2025&weather_coverage=complete');
        $response->assertInertia(fn ($page) => $page->where('versions.total', 11)->has('versions.data', 1)
            ->where('versions.current_page', 2)->where('versions.data.0.version', 1)->where('versions.data.0.current', false)
            ->where('currentDataset.id', $dataset->id)->where('metrics.processed', 1)->where('metrics.weatherComplete', 1)
            ->where('weatherFilters', ['search' => '2025', 'year' => '2025', 'coverage' => 'complete'])->where('weatherYears', ['2026', '2025'])
            ->has('weather.data', 10)->where('weather.total', 11)->where('weather.per_page', 10)->where('weather.from', 1)->where('weather.to', 10)
            ->where('weather.current_page', 1)->where('weather.last_page', 2)->where('weather.prev_page_url', null)
            ->where('weather.data.0.values.T2M', 26.582903)->where('weather.data.0.values.PRECTOTCORR', 0)
            ->where('weather.data.0.units.T2M', 'C')->where('weather.data.0.source.time_standard', 'LST')->where('weather.data.0.quality.expected_days', 31));
        $next = $response->inertiaProps('weather.next_page_url');
        foreach (['building=PREPROCESS_PAGES', 'versions_page=2', 'weather_search=2025', 'weather_year=2025', 'weather_coverage=complete', 'weather_page=2'] as $parameter) {
            $this->assertStringContainsString($parameter, $next);
        }
        $second = $this->get($next);
        $second->assertInertia(fn ($page) => $page->where('versions.current_page', 2)->has('weather.data', 1)
            ->where('weather.from', 11)->where('weather.to', 11)->where('weather.next_page_url', null)->where('weather.data.0.month', '2025-02-01'));
        $this->get($second->inertiaProps('versions.prev_page_url'))->assertInertia(fn ($page) => $page
            ->where('versions.current_page', 1)->has('versions.data', 10)->where('versions.data.0.current', true)->where('weather.current_page', 2));
        foreach (['October%202026', 'Oct%202026', '2026-10'] as $search) {
            $this->get('/preprocessing?building=PREPROCESS_PAGES&weather_search='.$search)->assertInertia(fn ($page) => $page->where('weather.total', 1));
        }
        $this->get('/preprocessing?building=PREPROCESS_PAGES&weather_year=2025&weather_coverage=incomplete')
            ->assertInertia(fn ($page) => $page->has('weather.data', 1)->where('weather.data.0.complete', false)->where('weather.data.0.values.T2M', null)
                ->where('weather.data.0.quality.missing_days.T2M', ['2025-01-01']));
        $this->getJson('/datasets/'.$dataset->id.'/lineage')->assertOk()->assertJsonPath('dataset.version', 11)->assertJsonCount(1, 'records.data');
        Http::assertNothingSent();
    }

    public function test_preprocessing_weather_empty_reset_and_invalid_queries_are_read_only(): void
    {
        $this->meter('PREPROCESS_EMPTY');
        $this->weatherRecord('2026-10');
        $this->actingAs(User::factory()->role('energy_manager')->create());
        $this->get('/preprocessing?building=PREPROCESS_EMPTY&weather_search=no-match')->assertInertia(fn ($page) => $page
            ->where('weather.total', 0)->where('weather.from', null)->where('weather.to', null)->where('weather.last_page', 1)
            ->where('weather.prev_page_url', null)->where('weather.next_page_url', null)->where('versions.total', 0));
        $this->get('/preprocessing?building=PREPROCESS_EMPTY')->assertInertia(fn ($page) => $page
            ->where('weatherFilters', ['search' => '', 'year' => '', 'coverage' => 'all'])->where('weather.total', 1)->where('weather.current_page', 1));
        foreach (['weather_search[]=bad' => 'weather_search', 'weather_year=invalid' => 'weather_year', 'weather_coverage=unknown' => 'weather_coverage', 'weather_page=0' => 'weather_page', 'versions_page=0' => 'versions_page'] as $query => $field) {
            $this->get('/preprocessing?building=PREPROCESS_EMPTY&'.$query)->assertSessionHasErrors($field);
        }
        $this->get('/preprocessing?building=UNKNOWN')->assertNotFound();
        $this->assertDatabaseCount('weather_records', 1);
        $this->assertDatabaseCount('datasets', 0);
        $this->assertDatabaseCount('processed_records', 0);
        $this->assertDatabaseCount('audit_logs', 0);
        Http::assertNothingSent();
    }

    public function test_comparison_complete_zero_costs_and_ties_are_retained_and_role_scoped(): void
    {
        $first = $this->meter('TIE_A');
        $second = $this->meter('TIE_B');
        $admin = User::factory()->admin()->create();
        foreach ([$first, $second] as $meter) {
            $this->record($meter, '2026-10', '0', '0');
            app(BuildingDataset::class)->build($meter->building, $admin);
        }
        $this->actingAs($admin)->get('/building-comparison')->assertInertia(fn ($page) => $page
            ->has('rows', 2)->where('portfolioKwh', 0)->where('portfolioCostPhp', 0)
            ->where('rows.0.kwhRank', 1)->where('rows.1.kwhRank', 1));
        $facilities = User::factory()->role('facilities_personnel')->create();
        $facilities->buildings()->attach($first->building_id);
        $this->actingAs($facilities)->get('/building-comparison')->assertInertia(fn ($page) => $page
            ->has('rows', 1)->where('rows.0.id', $first->building_id)->where('canViewCost', false)
            ->where('portfolioCostPhp', null)->where('rows.0.costPhp', null));
    }
}
