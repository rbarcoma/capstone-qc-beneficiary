<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class UnifiedBuildingEditTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, mixed> */
    private function details(Building $building): array
    {
        return ['name' => 'Updated building', 'code' => $building->code, 'floor_area_m2' => 150, 'notes' => 'Updated notes', 'register_meter' => false];
    }

    /** @return array<string, mixed> */
    private function edit(Meter $meter, string $reference = 'SYNTHETIC-EDITED'): array
    {
        return ['id' => $meter->id, 'meralco_account_ref' => $reference, 'tariff_class' => 'Synthetic tariff', 'status' => 'inactive'];
    }

    public function test_single_save_updates_building_and_existing_meters_without_registering_or_reassigning_them(): void
    {
        $first = Meter::factory()->create();
        $second = Meter::factory()->create(['building_id' => $first->building_id]);
        Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-SHARED']);
        MonthlyRecord::create(['meter_id' => $first->id, 'month' => '2026-01-01', 'kwh' => 100, 'verification_status' => 'verified', 'source' => 'manual']);
        $bills = DB::table('monthly_records')->get()->toJson();
        $this->actingAs(User::factory()->admin()->create())->patch('/buildings/'.$first->building_id, [
            ...$this->details($first->building), 'meters' => [$this->edit($first, 'SYNTHETIC-SHARED'), $this->edit($second, 'SYNTHETIC-SECOND')],
        ])->assertSessionHasNoErrors()->assertRedirect('/buildings-meters');
        $this->assertDatabaseHas('buildings', ['id' => $first->building_id, 'name' => 'Updated building', 'notes' => 'Updated notes']);
        $this->assertDatabaseHas('meters', ['id' => $first->id, 'building_id' => $first->building_id, 'meralco_account_ref' => 'SYNTHETIC-SHARED', 'status' => 'inactive']);
        $this->assertDatabaseHas('meters', ['id' => $second->id, 'building_id' => $first->building_id, 'meralco_account_ref' => 'SYNTHETIC-SECOND', 'tariff_class' => 'Synthetic tariff']);
        $this->assertDatabaseCount('meters', 3);
        $this->assertSame($bills, DB::table('monthly_records')->get()->toJson());
        $this->delete('/meters/'.$first->id)->assertSessionHasErrors('registry');
    }

    public function test_conflicting_pending_edits_roll_back_all_meter_and_building_changes(): void
    {
        $first = Meter::factory()->create();
        $second = Meter::factory()->create(['building_id' => $first->building_id]);
        $before = DB::table('meters')->orderBy('id')->get()->toJson();
        $this->actingAs(User::factory()->admin()->create())->patch('/buildings/'.$first->building_id, [
            ...$this->details($first->building), 'meters' => [$this->edit($first), $this->edit($second)],
        ])->assertSessionHasErrors('meters.1.meralco_account_ref');
        $this->assertSame($before, DB::table('meters')->orderBy('id')->get()->toJson());
        $this->assertSame($first->building->name, $first->building->fresh()->name);
    }

    public function test_same_building_references_remain_reserved_including_removed_meters(): void
    {
        $first = Meter::factory()->create();
        $reserved = Meter::factory()->create(['building_id' => $first->building_id]);
        $this->actingAs(User::factory()->admin()->create());
        foreach ([false, true] as $removed) {
            if ($removed) {
                $reserved->delete();
            }
            $this->patch('/buildings/'.$first->building_id, [
                ...$this->details($first->building), 'meters' => [$this->edit($first, $reserved->meralco_account_ref)],
            ])->assertSessionHasErrors('meters.0.meralco_account_ref');
            $this->assertSame($first->meralco_account_ref, $first->fresh()->meralco_account_ref);
            $this->assertNotSame('Updated building', $first->building->fresh()->name);
        }
    }

    public function test_foreign_removed_missing_and_repeated_meter_ids_cannot_be_updated(): void
    {
        $first = Meter::factory()->create();
        $foreign = Meter::factory()->create();
        $removed = Meter::factory()->create(['building_id' => $first->building_id]);
        $removed->delete();
        $before = DB::table('meters')->orderBy('id')->get()->toJson();
        $this->actingAs(User::factory()->admin()->create());
        foreach ([$foreign->id, $removed->id, 999999] as $id) {
            $this->patch('/buildings/'.$first->building_id, [...$this->details($first->building), 'meters' => [[...$this->edit($first), 'id' => $id]]])->assertSessionHasErrors('meters.0.id');
            $this->assertSame($before, DB::table('meters')->orderBy('id')->get()->toJson());
        }
        $this->patch('/buildings/'.$first->building_id, [...$this->details($first->building), 'meters' => [$this->edit($first), $this->edit($first)]])->assertSessionHasErrors('meters.0.id');
        $this->assertSame($before, DB::table('meters')->orderBy('id')->get()->toJson());
        $this->assertNotSame('Updated building', $first->building->fresh()->name);
    }

    public function test_unified_edit_rejects_invalid_fields_and_building_reassignment_without_partial_writes(): void
    {
        $meter = Meter::factory()->create();
        $before = DB::table('meters')->get()->toJson();
        $this->actingAs(User::factory()->admin()->create());
        foreach ([['status' => 'invalid'], ['meralco_account_ref' => str_repeat('a', 256)], ['tariff_class' => str_repeat('a', 256)], ['building_id' => 999999]] as $invalid) {
            $this->patch('/buildings/'.$meter->building_id, [...$this->details($meter->building), 'meters' => [[...$this->edit($meter), ...$invalid]]])->assertSessionHasErrors();
            $this->assertSame($before, DB::table('meters')->get()->toJson());
            $this->assertNotSame('Updated building', $meter->building->fresh()->name);
        }
    }

    public function test_blank_reference_retains_saved_value_and_building_only_clients_remain_supported(): void
    {
        $meter = Meter::factory()->create();
        $this->actingAs(User::factory()->admin()->create())->patch('/buildings/'.$meter->building_id, [
            ...$this->details($meter->building), 'meters' => [$this->edit($meter, '')],
        ])->assertSessionHasNoErrors();
        $this->assertSame($meter->meralco_account_ref, $meter->fresh()->meralco_account_ref);
        $before = DB::table('meters')->get()->toJson();
        $this->patch('/buildings/'.$meter->building_id, $this->details($meter->building))->assertSessionHasNoErrors();
        $this->assertSame($before, DB::table('meters')->get()->toJson());
    }

    public function test_non_admins_and_module_restricted_admin_cannot_submit_meter_edits(): void
    {
        $meter = Meter::factory()->create();
        $payload = [...$this->details($meter->building), 'meters' => [$this->edit($meter)]];
        foreach (['energy_manager', 'facilities_personnel', 'budget_officer', 'viewer'] as $role) {
            $user = User::factory()->role($role)->create();
            $user->buildings()->attach($meter->building_id);
            $this->actingAs($user)->patch('/buildings/'.$meter->building_id, $payload)->assertForbidden();
        }
        $admin = User::factory()->admin()->create();
        $admin->moduleRestrictions()->create(['module_key' => 'buildings_meters']);
        $this->actingAs($admin)->patch('/buildings/'.$meter->building_id, $payload)->assertForbidden();
        $this->assertSame($meter->meralco_account_ref, $meter->fresh()->meralco_account_ref);
        $this->assertNotSame('Updated building', $meter->building->fresh()->name);
    }
}
