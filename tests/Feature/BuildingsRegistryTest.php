<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\Meter;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BuildingsRegistryTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_sees_registry_with_real_rows(): void
    {
        $building = Building::factory()->create([
            'name' => 'Highrise Building',
            'code' => 'HIGHRISE',
        ]);

        $response = $this->actingAs(User::factory()->admin()->create())
            ->get('/buildings-meters');

        $response->assertOk();
        $response->assertInertia(fn ($page) => $page
            ->component('buildings-meters')
            ->has('buildings', 1)
            ->where('buildings.0.code', 'HIGHRISE')
            ->where('buildings.0.accountRefMasked', null));
    }

    public function test_energy_manager_sees_registry(): void
    {
        Building::factory()->create();

        $this->actingAs(User::factory()->role('energy_manager')->create())
            ->get('/buildings-meters')
            ->assertOk();
    }

    public function test_facilities_sees_only_assigned_buildings(): void
    {
        $assigned = Building::factory()->create(['code' => 'HIGHRISE']);
        Building::factory()->create(['code' => 'TREASURY']);

        $user = User::factory()->role('facilities_personnel')->create();
        $user->buildings()->attach($assigned->id);

        $this->actingAs($user)
            ->get('/buildings-meters')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('buildings', 1)
                ->where('buildings.0.code', 'HIGHRISE'));
    }

    public function test_facilities_without_assignments_sees_empty_registry(): void
    {
        Building::factory()->create();

        $this->actingAs(User::factory()->role('facilities_personnel')->create())
            ->get('/buildings-meters')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->has('buildings', 0));
    }

    public function test_budget_officer_and_viewer_are_denied(): void
    {
        foreach (['budget_officer', 'viewer'] as $role) {
            $this->actingAs(User::factory()->role($role)->create())
                ->get('/buildings-meters')
                ->assertForbidden();
        }
    }

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/buildings-meters')->assertRedirect('/login');
    }

    public function test_admin_can_register_a_building(): void
    {
        $response = $this->actingAs(User::factory()->admin()->create())
            ->post('/buildings', [
                'name' => 'Annex Building',
                'code' => 'ANNEX',
                'floor_area_m2' => '1250.5',
                'operating_hours' => '08:00-18:00',
                'notes' => 'Pilot candidate',
            ]);

        $response->assertRedirect();
        $this->assertDatabaseHas('buildings', [
            'code' => 'ANNEX',
            'name' => 'Annex Building',
            'floor_area_m2' => 1250.5,
        ]);
    }

    public function test_building_code_must_be_uppercase_and_unique(): void
    {
        Building::factory()->create(['code' => 'HIGHRISE']);

        $this->actingAs(User::factory()->admin()->create())
            ->from('/buildings-meters')
            ->post('/buildings', ['name' => 'X', 'code' => 'highrise'])
            ->assertSessionHasErrors('code');

        $this->post('/buildings', ['name' => 'X', 'code' => 'HIGHRISE'])
            ->assertSessionHasErrors('code');
    }

    public function test_only_admin_can_register_buildings(): void
    {
        foreach (['energy_manager', 'facilities_personnel'] as $role) {
            $this->actingAs(User::factory()->role($role)->create())
                ->post('/buildings', ['name' => 'X', 'code' => 'NOPE'])
                ->assertForbidden();
        }

        $this->assertDatabaseCount('buildings', 0);
    }

    public function test_admin_can_register_a_meter(): void
    {
        $building = Building::factory()->create();

        $this->actingAs(User::factory()->admin()->create())
            ->post('/meters', [
                'building_id' => $building->id,
                'meralco_account_ref' => '25-1234567-89',
                'tariff_class' => 'Commercial',
                'status' => 'active',
            ]);

        $this->assertDatabaseHas('meters', [
            'building_id' => $building->id,
            'meralco_account_ref' => '25-1234567-89',
        ]);
    }

    public function test_meter_requires_existing_building_and_unique_ref(): void
    {
        $building = Building::factory()->create();

        Meter::factory()->create([
            'building_id' => $building->id,
            'meralco_account_ref' => 'REF-1',
        ]);

        $this->actingAs(User::factory()->admin()->create())
            ->post('/meters', [
                'building_id' => 99999,
                'meralco_account_ref' => 'REF-1',
            ])
            ->assertSessionHasErrors(['building_id', 'meralco_account_ref']);
    }

    public function test_account_ref_is_masked_never_raw(): void
    {
        $building = Building::factory()->create();
        Meter::factory()->create([
            'building_id' => $building->id,
            'meralco_account_ref' => '25-1234567-89',
        ]);

        $response = $this->actingAs(User::factory()->admin()->create())
            ->get('/buildings-meters');

        $response->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('buildings.0.accountRefMasked', '•••• 7-89')
                ->etc());
        $this->assertStringNotContainsString(
            '25-1234567-89',
            $response->getContent(),
            'Raw Meralco account reference must never reach the frontend.',
        );
    }

    public function test_admin_can_create_building_and_first_meter_in_one_request(): void
    {
        $this->actingAs(User::factory()->admin()->create())->from('/buildings-meters')->post('/buildings', [
            'floor_area_m2' => '100', 'name' => 'Combined registration test', 'code' => 'COMBINED_TEST', 'register_meter' => true,
            'meralco_account_ref' => 'SYNTHETIC-COMBINED-REF', 'tariff_class' => 'Test class', 'meter_status' => 'inactive',
        ])->assertRedirect('/buildings-meters')->assertSessionHasNoErrors();
        $building = Building::where('code', 'COMBINED_TEST')->firstOrFail();
        $this->assertDatabaseHas('meters', ['building_id' => $building->id, 'meralco_account_ref' => 'SYNTHETIC-COMBINED-REF', 'status' => 'inactive', 'tariff_class' => 'Test class']);
        $response = $this->get('/buildings-meters');
        $response->assertInertia(fn ($page) => $page->where('buildings.0.metersCount', 1)->where('buildings.0.meters.0.accountRefMasked', '•••• -REF'));
        $this->assertStringNotContainsString('SYNTHETIC-COMBINED-REF', $response->getContent());
    }

    public function test_invalid_meter_details_never_leave_a_partially_created_building(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $payload = ['floor_area_m2' => '100', 'name' => 'Invalid test', 'code' => 'INVALID_TEST', 'register_meter' => true];
        $this->post('/buildings', $payload)->assertSessionHasErrors(['meralco_account_ref', 'meter_status']);
        $this->assertDatabaseCount('buildings', 0);
        $this->assertDatabaseCount('meters', 0);
        $meter = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-RESERVED']);
        $meter->delete();
        $this->post('/buildings', [...$payload, 'meralco_account_ref' => 'SYNTHETIC-RESERVED', 'meter_status' => 'active'])->assertSessionHasErrors('meralco_account_ref');
        $this->assertDatabaseMissing('buildings', ['code' => 'INVALID_TEST']);
        $this->post('/buildings', [...$payload, 'meralco_account_ref' => 'SYNTHETIC-NEW', 'meter_status' => 'invalid'])->assertSessionHasErrors('meter_status');
        $this->assertDatabaseMissing('buildings', ['code' => 'INVALID_TEST']);
    }

    public function test_meter_persistence_failure_rolls_back_new_building(): void
    {
        Meter::creating(fn () => throw new \RuntimeException('Synthetic meter write failure'));
        try {
            $this->actingAs(User::factory()->admin()->create())->post('/buildings', [
                'floor_area_m2' => '100', 'name' => 'Rollback test', 'code' => 'ROLLBACK_TEST', 'register_meter' => true,
                'meralco_account_ref' => 'SYNTHETIC-ROLLBACK', 'meter_status' => 'active',
            ])->assertStatus(500);
            $this->assertDatabaseCount('buildings', 0);
            $this->assertDatabaseCount('meters', 0);
        } finally {
            Meter::flushEventListeners();
        }
    }

    public function test_building_only_registration_ignores_disabled_meter_values(): void
    {
        $this->actingAs(User::factory()->admin()->create())->post('/buildings', [
            'floor_area_m2' => '100', 'name' => 'Building only test', 'code' => 'BUILDING_ONLY', 'register_meter' => false,
            'meralco_account_ref' => 'SYNTHETIC-IGNORED', 'meter_status' => 'invalid',
        ])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('buildings', 1);
        $this->assertDatabaseCount('meters', 0);
    }

    public function test_combined_registration_enforces_admin_role_and_module_restriction(): void
    {
        $payload = ['name' => 'Permission test', 'code' => 'PERMISSION_TEST', 'register_meter' => true, 'meralco_account_ref' => 'SYNTHETIC-PERMISSION', 'meter_status' => 'active'];
        foreach (['energy_manager', 'facilities_personnel', 'budget_officer', 'viewer'] as $role) {
            $this->actingAs(User::factory()->role($role)->create())->post('/buildings', $payload)->assertForbidden();
        }
        $admin = User::factory()->admin()->create();
        $admin->moduleRestrictions()->create(['module_key' => 'buildings_meters']);
        $this->actingAs($admin)->post('/buildings', $payload)->assertForbidden();
        $this->assertDatabaseCount('buildings', 0);
        $this->assertDatabaseCount('meters', 0);
    }

    public function test_floor_area_is_required_on_create_and_edit_without_backfilling_existing_rows(): void
    {
        $building = Building::factory()->create(['floor_area_m2' => null]);
        $this->actingAs(User::factory()->admin()->create());
        foreach ([null, '', -1] as $area) {
            $this->post('/buildings', ['name' => 'Area test', 'code' => 'AREA_TEST', 'floor_area_m2' => $area])->assertSessionHasErrors('floor_area_m2');
            $this->patch("/buildings/{$building->id}", ['name' => 'Changed', 'code' => $building->code, 'floor_area_m2' => $area])->assertSessionHasErrors('floor_area_m2');
        }
        $this->assertNull($building->fresh()->floor_area_m2);
        $this->assertDatabaseCount('buildings', 1);
    }

    public function test_edit_can_add_a_meter_atomically_and_invalid_meter_keeps_original_building(): void
    {
        $building = Building::factory()->create(['name' => 'Original name']);
        $payload = ['name' => 'Updated name', 'code' => $building->code, 'floor_area_m2' => 456,
            'register_meter' => true, 'meralco_account_ref' => 'SYNTHETIC-EDIT-1234', 'meter_status' => 'active'];
        $this->actingAs(User::factory()->admin()->create());
        $this->patch("/buildings/{$building->id}", [...$payload, 'meralco_account_ref' => ''])->assertSessionHasErrors('meralco_account_ref');
        $this->assertSame('Original name', $building->fresh()->name);
        $this->assertDatabaseCount('meters', 0);
        $this->patch("/buildings/{$building->id}", $payload)->assertSessionHasNoErrors();
        $this->assertSame('Updated name', $building->fresh()->name);
        $this->assertDatabaseHas('meters', ['building_id' => $building->id, 'meralco_account_ref' => 'SYNTHETIC-EDIT-1234']);
    }

    public function test_meter_failure_during_edit_rolls_back_building_update(): void
    {
        $building = Building::factory()->create(['name' => 'Original name']);
        Meter::creating(fn () => throw new \RuntimeException('Synthetic write failure'));
        try {
            $this->actingAs(User::factory()->admin()->create())->patch("/buildings/{$building->id}", [
                'name' => 'Changed', 'code' => $building->code, 'floor_area_m2' => 100, 'register_meter' => true,
                'meralco_account_ref' => 'SYNTHETIC-ROLLBACK-EDIT', 'meter_status' => 'active',
            ])->assertStatus(500);
            $this->assertSame('Original name', $building->fresh()->name);
            $this->assertDatabaseCount('meters', 0);
        } finally {
            Meter::flushEventListeners();
        }
    }

    public function test_registry_search_filters_and_pagination_keep_authorized_options_and_query(): void
    {
        for ($i = 1; $i <= 12; $i++) {
            $building = Building::factory()->create(['name' => sprintf('Pagination test %02d', $i), 'code' => 'PAGE_'.$i]);
            Meter::factory()->create(['building_id' => $building->id, 'status' => 'active']);
        }
        $empty = Building::factory()->create(['name' => 'No meters', 'code' => 'NO_METERS']);
        $inactive = Meter::factory()->create(['status' => 'inactive']);
        $this->actingAs(User::factory()->admin()->create());
        $response = $this->get('/buildings-meters?search=Pagination&meter_status=active');
        $response->assertInertia(fn ($page) => $page->has('buildings', 10)->has('buildingOptions', 14)
            ->where('pagination.total', 12)->where('pagination.currentPage', 1)->where('pagination.from', 1)->where('pagination.to', 10));
        $next = $response->inertiaProps('pagination.nextPageUrl');
        $this->assertStringContainsString('search=Pagination', $next);
        $this->assertStringContainsString('meter_status=active', $next);
        $this->get($next)->assertInertia(fn ($page) => $page->has('buildings', 2)->where('pagination.from', 11)->where('pagination.to', 12)->where('pagination.nextPageUrl', null));
        $this->get('/buildings-meters?meter_status=inactive')->assertInertia(fn ($page) => $page->has('buildings', 1)->where('buildings.0.id', $inactive->building_id));
        $this->get('/buildings-meters?meter_status=unregistered')->assertInertia(fn ($page) => $page->has('buildings', 1)->where('buildings.0.id', $empty->id));
        $this->get('/buildings-meters?building=NO_METERS&search=Pagination')->assertInertia(fn ($page) => $page->has('buildings', 0)->where('pagination.total', 0));
        $this->get('/buildings-meters')->assertInertia(fn ($page) => $page->where('pagination.total', 14)->where('filters.search', '')->where('filters.meterStatus', 'all'));
        $this->get('/buildings-meters?meter_status=invalid')->assertSessionHasErrors('meter_status');
    }

    public function test_search_pagination_and_filter_options_never_expand_facilities_scope_or_search_private_refs(): void
    {
        $assigned = Building::factory()->create(['name' => 'Assigned test', 'code' => 'ASSIGNED']);
        $other = Building::factory()->create(['name' => 'Hidden test', 'code' => 'HIDDEN']);
        Meter::factory()->create(['building_id' => $assigned->id, 'meralco_account_ref' => 'SYNTHETIC-PRIVATE-SEARCH', 'status' => 'active']);
        $user = User::factory()->role('facilities_personnel')->create();
        $user->buildings()->attach($assigned);
        $this->actingAs($user)->get('/buildings-meters?meter_status=active')->assertInertia(fn ($page) => $page
            ->has('buildings', 1)->has('buildingOptions', 1)->where('buildingOptions.0.id', $assigned->id)->where('pagination.total', 1));
        $this->get('/buildings-meters?search=Hidden')->assertInertia(fn ($page) => $page->has('buildings', 0)->has('buildingOptions', 1));
        $this->get('/buildings-meters?search=SYNTHETIC-PRIVATE-SEARCH')->assertInertia(fn ($page) => $page->has('buildings', 0));
        $this->get('/buildings-meters?building=HIDDEN')->assertNotFound();
    }

    public function test_registry_summary_counts_follow_building_meter_and_status_changes(): void
    {
        $this->actingAs(User::factory()->admin()->create());
        $assertCounts = function (int $buildings, int $meters, int $active, int $inactive): void {
            $this->get('/buildings-meters')->assertInertia(fn ($page) => $page
                ->where('counts.totalBuildings', $buildings)->where('counts.totalMeters', $meters)
                ->where('counts.activeMeters', $active)->where('counts.inactiveMeters', $inactive));
        };
        $assertCounts(0, 0, 0, 0);
        $this->post('/buildings', ['name' => 'Summary test', 'code' => 'SUMMARY_TEST', 'floor_area_m2' => 100])->assertSessionHasNoErrors();
        $building = Building::where('code', 'SUMMARY_TEST')->firstOrFail();
        $assertCounts(1, 0, 0, 0);
        $this->patch("/buildings/{$building->id}", ['name' => $building->name, 'code' => $building->code, 'floor_area_m2' => 100,
            'register_meter' => true, 'meralco_account_ref' => 'SYNTHETIC-SUMMARY', 'meter_status' => 'active'])->assertSessionHasNoErrors();
        $meter = $building->meters()->firstOrFail();
        $assertCounts(1, 1, 1, 0);
        $this->patch("/meters/{$meter->id}", ['status' => 'inactive'])->assertSessionHasNoErrors();
        $assertCounts(1, 1, 0, 1);
        $this->delete("/meters/{$meter->id}")->assertSessionHasNoErrors();
        $assertCounts(1, 0, 0, 0);
        $this->delete("/buildings/{$building->id}")->assertSessionHasNoErrors();
        $assertCounts(0, 0, 0, 0);
    }

    public function test_registry_summary_excludes_removed_and_unassigned_rows_independently_of_table_filters(): void
    {
        $assigned = Building::factory()->create();
        Meter::factory()->create(['building_id' => $assigned->id, 'status' => 'active']);
        Meter::factory()->create(['building_id' => $assigned->id, 'status' => 'inactive']);
        Meter::factory()->create(['building_id' => $assigned->id, 'status' => 'active'])->delete();
        $other = Building::factory()->create();
        Meter::factory()->count(4)->create(['building_id' => $other->id, 'status' => 'active']);
        $removed = Meter::factory()->create(['status' => 'active']);
        $removed->building->delete();
        $this->actingAs(User::factory()->admin()->create())->get('/buildings-meters?search=no-match&meter_status=inactive&page=2')
            ->assertInertia(fn ($page) => $page->has('buildings', 0)
                ->where('counts.totalBuildings', 2)->where('counts.totalMeters', 6)->where('counts.activeMeters', 5)->where('counts.inactiveMeters', 1));
        $facilities = User::factory()->role('facilities_personnel')->create();
        $facilities->buildings()->attach($assigned);
        $this->actingAs($facilities)->get('/buildings-meters?search=no-match')->assertInertia(fn ($page) => $page
            ->where('counts.totalBuildings', 1)->where('counts.totalMeters', 2)->where('counts.activeMeters', 1)->where('counts.inactiveMeters', 1));
        $this->actingAs(User::factory()->role('facilities_personnel')->create())->get('/buildings-meters')->assertInertia(fn ($page) => $page
            ->where('counts.totalBuildings', 0)->where('counts.totalMeters', 0)->where('counts.activeMeters', 0)->where('counts.inactiveMeters', 0));
    }
}
