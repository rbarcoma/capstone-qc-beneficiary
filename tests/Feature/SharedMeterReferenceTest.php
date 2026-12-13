<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use App\Models\User;
use App\Services\BuildingDataset;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SharedMeterReferenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_combined_building_registration_allows_a_shared_reference_with_distinct_meter_ids(): void
    {
        $first = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-SHARED-ACCOUNT']);
        $this->actingAs(User::factory()->admin()->create())->post('/buildings', [
            'name' => 'Shared reference example', 'code' => 'SHARED_EXAMPLE', 'floor_area_m2' => 100,
            'register_meter' => true, 'meralco_account_ref' => $first->meralco_account_ref, 'meter_status' => 'active',
        ])->assertSessionHasNoErrors();
        $building = Building::where('code', 'SHARED_EXAMPLE')->firstOrFail();
        $second = $building->meters()->firstOrFail();
        $this->assertNotSame($first->id, $second->id);
        $this->assertSame($first->meralco_account_ref, $second->meralco_account_ref);
        $this->assertNotSame($first->building_id, $second->building_id);
    }

    public function test_direct_registration_and_building_edit_allow_cross_building_sharing_only(): void
    {
        $first = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-SHARED-ACCOUNT']);
        $second = Building::factory()->create();
        $third = Building::factory()->create();
        $this->actingAs(User::factory()->admin()->create());
        $this->post('/meters', ['building_id' => $second->id, 'meralco_account_ref' => $first->meralco_account_ref])->assertSessionHasNoErrors();
        $this->patch('/buildings/'.$third->id, ['name' => $third->name, 'code' => $third->code, 'floor_area_m2' => 10,
            'register_meter' => true, 'meralco_account_ref' => $first->meralco_account_ref, 'meter_status' => 'inactive'])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('meters', 3);
        $this->post('/meters', ['building_id' => $second->id, 'meralco_account_ref' => $first->meralco_account_ref])->assertSessionHasErrors('meralco_account_ref');
        $this->patch('/buildings/'.$third->id, ['name' => 'Do not partially save', 'code' => $third->code, 'floor_area_m2' => 10,
            'register_meter' => true, 'meralco_account_ref' => $first->meralco_account_ref, 'meter_status' => 'active'])->assertSessionHasErrors('meralco_account_ref');
        $this->assertSame($third->name, $third->fresh()->name);
        $this->assertDatabaseCount('meters', 3);
    }

    public function test_meter_update_can_share_another_buildings_reference_and_keeps_its_building_fixed(): void
    {
        $first = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-SHARED-ACCOUNT']);
        $second = Meter::factory()->create();
        $this->actingAs(User::factory()->admin()->create())->patch('/meters/'.$second->id, [
            'building_id' => $first->building_id, 'meralco_account_ref' => $first->meralco_account_ref, 'status' => 'inactive',
        ])->assertSessionHasNoErrors();
        $this->assertSame($first->meralco_account_ref, $second->fresh()->meralco_account_ref);
        $this->assertNotSame($first->building_id, $second->fresh()->building_id);
        $this->patch('/meters/'.$second->id, ['meralco_account_ref' => '', 'status' => 'active'])->assertSessionHasNoErrors();
        $this->assertSame($first->meralco_account_ref, $second->fresh()->meralco_account_ref);
        $sibling = Meter::factory()->create(['building_id' => $second->building_id]);
        $this->patch('/meters/'.$sibling->id, ['meralco_account_ref' => $first->meralco_account_ref, 'status' => 'active'])->assertSessionHasErrors('meralco_account_ref');
    }

    public function test_removed_references_remain_reserved_within_their_building_but_not_other_buildings(): void
    {
        $removed = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-REMOVED-ACCOUNT']);
        $removed->delete();
        $other = Building::factory()->create();
        $this->actingAs(User::factory()->admin()->create());
        $this->post('/meters', ['building_id' => $removed->building_id, 'meralco_account_ref' => $removed->meralco_account_ref])->assertSessionHasErrors('meralco_account_ref');
        $this->post('/meters', ['building_id' => $other->id, 'meralco_account_ref' => $removed->meralco_account_ref])->assertSessionHasNoErrors();
        $this->assertSoftDeleted($removed);
        $this->assertSame(2, Meter::withTrashed()->count());
    }

    public function test_saved_references_are_admin_only_private_and_never_added_to_shared_page_props(): void
    {
        $meter = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-PRIVATE-SAVED-1234']);
        $other = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-OTHER-BUILDING-5678']);
        $url = '/buildings/'.$meter->building_id.'/edit';
        $this->get($url)->assertRedirect('/login');
        foreach (['admin', 'energy_manager', 'facilities_personnel', 'budget_officer', 'viewer'] as $role) {
            $user = User::factory()->role($role)->create();
            $user->buildings()->attach($meter->building_id);
            $this->actingAs($user);
            if ($role === 'admin') {
                $this->getJson($url)->assertOk()->assertHeader('Cache-Control', 'no-store, private')->assertHeader('X-Content-Type-Options', 'nosniff')
                    ->assertJsonPath('meters.0.accountReference', $meter->meralco_account_ref)->assertJsonCount(1, 'meters')
                    ->assertDontSee($other->meralco_account_ref);
            } else {
                $this->getJson($url)->assertForbidden()->assertDontSee($meter->meralco_account_ref);
            }
            if (in_array($role, ['admin', 'energy_manager', 'facilities_personnel'])) {
                $this->get('/buildings-meters')->assertOk()->assertDontSee($meter->meralco_account_ref)->assertDontSee($other->meralco_account_ref);
            }
        }
    }

    public function test_saved_reference_read_respects_module_account_and_archival_boundaries(): void
    {
        $meter = Meter::factory()->create();
        $admin = User::factory()->admin()->create();
        $url = '/buildings/'.$meter->building_id.'/edit';
        $this->actingAs($admin);
        $admin->moduleRestrictions()->create(['module_key' => 'buildings_meters']);
        $this->getJson($url)->assertForbidden();
        $admin->moduleRestrictions()->delete();
        $meter->delete();
        $this->getJson($url)->assertOk()->assertJsonCount(0, 'meters');
        $meter->building->delete();
        $this->getJson($url)->assertNotFound();
    }

    public function test_shared_references_do_not_combine_building_bills_or_change_meter_history(): void
    {
        $admin = User::factory()->admin()->create();
        $first = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-SHARED-ACCOUNT']);
        $second = Meter::factory()->create(['meralco_account_ref' => $first->meralco_account_ref]);
        foreach ([$first->id => 100, $second->id => 250] as $id => $kwh) {
            MonthlyRecord::create(['meter_id' => $id, 'month' => '2026-01-01', 'kwh' => $kwh, 'verification_status' => 'verified', 'source' => 'manual']);
        }
        $before = MonthlyRecord::orderBy('id')->get()->toJson();
        $this->assertSame(100.0, app(BuildingDataset::class)->inspect($first->building)['rows'][0]['kwh']);
        $this->assertSame(250.0, app(BuildingDataset::class)->inspect($second->building)['rows'][0]['kwh']);
        $this->actingAs($admin)->patch('/meters/'.$second->id, ['meralco_account_ref' => 'SYNTHETIC-UPDATED', 'status' => 'active'])->assertSessionHasNoErrors();
        $this->assertSame($before, MonthlyRecord::orderBy('id')->get()->toJson());
        $this->delete('/meters/'.$first->id)->assertSessionHasErrors('registry');
        $this->assertNotSoftDeleted($first);
    }
}
