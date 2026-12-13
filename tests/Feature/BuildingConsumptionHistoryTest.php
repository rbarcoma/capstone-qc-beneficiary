<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use App\Models\User;
use App\Services\BuildingDataset;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class BuildingConsumptionHistoryTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Http::preventStrayRequests();
    }

    private function record(Meter $meter, string $month, float $kwh, string $status = 'verified'): MonthlyRecord
    {
        return MonthlyRecord::create(['meter_id' => $meter->id, 'month' => $month, 'kwh' => $kwh, 'cost_php' => 123.45, 'verification_status' => $status, 'source' => 'manual']);
    }

    public function test_selected_historical_common_month_uses_its_verified_values_without_an_unused_history_projection(): void
    {
        $admin = User::factory()->admin()->create();
        $first = Meter::factory()->create();
        $second = Meter::factory()->create();
        $first->building->update(['name' => 'Synthetic A']);
        $second->building->update(['name' => 'Synthetic B']);
        for ($index = 0; $index < 8; $index++) {
            $month = CarbonImmutable::parse('2025-11-01')->addMonths($index)->toDateString();
            $this->record($first, $month, 100 + $index);
            $this->record($second, $month, 200 + $index);
        }
        foreach ([$first, $second] as $meter) {
            app(BuildingDataset::class)->build($meter->building, $admin);
        }
        $this->actingAs($admin)->get('/building-comparison?period=2026-05-01')->assertInertia(fn ($page) => $page
            ->missing('consumptionHistory')->where('selectedPeriod', '2026-05-01')
            ->where('rows.0.kwh', 106)->where('rows.1.kwh', 206)
            ->where('portfolioKwh', 312))->assertDontSee($first->meralco_account_ref);
        $this->get('/building-comparison?period=2026-03-01')->assertInertia(fn ($page) => $page
            ->missing('consumptionHistory')->where('selectedPeriod', '2026-03-01')
            ->where('rows.0.kwh', 104)->where('rows.1.kwh', 204)->where('portfolioKwh', 308));
        $this->get('/building-comparison?period=2026-07-01')->assertNotFound();
        Http::assertNothingSent();
    }

    public function test_incomplete_multimeter_and_missing_months_cannot_be_selected_while_real_zero_is_retained(): void
    {
        $admin = User::factory()->admin()->create();
        $first = Meter::factory()->create();
        $extra = Meter::factory()->create(['building_id' => $first->building_id]);
        $second = Meter::factory()->create();
        $first->building->update(['name' => 'Synthetic A']);
        $second->building->update(['name' => 'Synthetic B']);
        for ($index = 0; $index < 6; $index++) {
            $month = CarbonImmutable::parse('2026-01-01')->addMonths($index)->toDateString();
            $this->record($first, $month, $index === 5 ? 0 : 100);
            $this->record($extra, $month, $index === 5 ? 0 : 20, $index === 2 ? 'draft' : 'verified');
            if ($index !== 4) {
                $this->record($second, $month, 50);
            }
        }
        foreach ([$first, $second] as $meter) {
            app(BuildingDataset::class)->build($meter->building, $admin);
        }
        $this->actingAs($admin)->get('/building-comparison')->assertInertia(fn ($page) => $page
            ->missing('consumptionHistory')->where('selectedPeriod', '2026-06-01')
            ->where('rows.0.kwh', 0)->where('rows.1.kwh', 50)->where('portfolioKwh', 50));
        $this->get('/building-comparison?period=2026-03-01')->assertNotFound();
        $this->get('/building-comparison?period=2026-05-01')->assertNotFound();

    }

    public function test_stale_missing_and_empty_scope_withhold_comparison_without_falling_back_to_old_datasets(): void
    {
        $admin = User::factory()->admin()->create();
        $meter = Meter::factory()->create();
        $bill = $this->record($meter, '2026-06-01', 100);
        app(BuildingDataset::class)->build($meter->building, $admin);
        $bill->update(['verification_status' => 'draft', 'version' => 2]);
        $this->actingAs($admin)->get('/building-comparison')->assertInertia(fn ($page) => $page->missing('consumptionHistory')->where('portfolioKwh', null)->where('rows.0.stale', true));
        Building::factory()->create();
        $this->get('/building-comparison')->assertInertia(fn ($page) => $page->missing('consumptionHistory'));
        $facilities = User::factory()->role('facilities_personnel')->create();
        $this->actingAs($facilities)->get('/building-comparison')->assertInertia(fn ($page) => $page->has('rows', 0)->missing('consumptionHistory'));
    }

    public function test_selected_month_obeys_assigned_buildings_and_excludes_restricted_cost_and_account_fields(): void
    {
        $admin = User::factory()->admin()->create();
        $assigned = Meter::factory()->create();
        $other = Meter::factory()->create();
        foreach ([$assigned, $other] as $meter) {
            $this->record($meter, '2026-06-01', $meter->id * 10);
            app(BuildingDataset::class)->build($meter->building, $admin);
        }
        $facilities = User::factory()->role('facilities_personnel')->create();
        $facilities->buildings()->attach($assigned->building_id);
        $this->actingAs($facilities)->get('/building-comparison')->assertInertia(fn ($page) => $page
            ->has('rows', 1)->missing('consumptionHistory')->where('selectedPeriod', '2026-06-01')
            ->where('rows.0.id', $assigned->building_id)->where('rows.0.kwh', $assigned->id * 10)
            ->where('canViewCost', false)->where('portfolioCostPhp', null))
            ->assertDontSee($other->meralco_account_ref)->assertDontSee($assigned->meralco_account_ref)->assertDontSee($other->building->name);
        $facilities->moduleRestrictions()->create(['module_key' => 'building_comparison']);
        $this->get('/building-comparison')->assertForbidden();
    }
}
