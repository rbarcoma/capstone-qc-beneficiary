<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Building;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use App\Models\MonthlyRecordRevision;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MonthlyRecordVerificationTest extends TestCase
{
    use RefreshDatabase;

    private function record(?User $uploader = null, ?Meter $meter = null): MonthlyRecord
    {
        $uploader ??= User::factory()->role('facilities_personnel')->create();
        $meter ??= Meter::factory()->create();

        return MonthlyRecord::create([
            'meter_id' => $meter->id, 'month' => '2026-10-01', 'kwh' => '100',
            'billed_demand_kw' => '10', 'cost_php' => '500.25', 'power_factor' => '0.95',
            'notes' => 'Original bill entry', 'source' => 'manual', 'uploaded_by' => $uploader->id,
            'last_edited_by' => $uploader->id,
        ])->refresh();
    }

    public function test_a_different_admin_or_energy_manager_can_verify_with_bill_confirmation(): void
    {
        foreach (['admin', 'energy_manager'] as $role) {
            $record = $this->record();
            $reviewer = User::factory()->role($role)->create();
            $this->actingAs($reviewer)->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => true])
                ->assertRedirect()->assertSessionHasNoErrors();
            $this->assertDatabaseHas('monthly_records', ['id' => $record->id, 'verification_status' => 'verified', 'verified_by' => $reviewer->id, 'version' => 2]);
            $this->assertNotNull($record->fresh()->verified_at);
            $this->assertDatabaseHas('audit_logs', ['monthly_record_id' => $record->id, 'actor_id' => $reviewer->id, 'event' => 'monthly_record.verified']);
        }
    }

    public function test_uploader_cannot_self_verify_even_as_admin_or_energy_manager(): void
    {
        foreach (['admin', 'energy_manager'] as $role) {
            $user = User::factory()->role($role)->create();
            $record = $this->record($user);
            $this->actingAs($user)->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => true])->assertForbidden();
            $this->assertSame('draft', $record->fresh()->verification_status);
            $this->assertDatabaseHas('audit_logs', ['actor_id' => $user->id, 'event' => 'monthly_record.permission_denied']);
        }
    }

    public function test_verification_requires_bill_confirmation_and_current_version(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->admin()->create());
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => false])->assertSessionHasErrors('confirmed_against_bill');
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 999, 'confirmed_against_bill' => true])->assertSessionHasErrors('record');
        $this->assertSame('draft', $record->fresh()->verification_status);
        $this->assertDatabaseCount('audit_logs', 0);
    }

    public function test_repeated_verification_does_not_create_duplicate_actions(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->admin()->create());
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => true])->assertSessionHasNoErrors();
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 2, 'confirmed_against_bill' => true])->assertSessionHasErrors('record');
        $this->assertDatabaseCount('audit_logs', 1);
    }

    public function test_verification_routes_reject_other_roles_and_audit_permission_denials(): void
    {
        $record = $this->record();
        foreach (['facilities_personnel', 'viewer', 'budget_officer'] as $role) {
            $this->actingAs(User::factory()->role($role)->create());
            $this->get('/verification-queue')->assertForbidden();
            $this->post("/monthly-records/{$record->id}/verify", [])->assertForbidden();
            $this->patch("/monthly-records/{$record->id}/correct", [])->assertForbidden();
            $this->get("/monthly-records/{$record->id}/history")->assertForbidden();
        }
        $this->assertSame(12, AuditLog::where('event', 'authorization.denied')->count());
        $this->assertDatabaseCount('monthly_record_revisions', 0);
        $this->assertSame('draft', $record->fresh()->verification_status);
    }

    public function test_verified_corrections_preserve_values_reset_verification_and_prevent_editor_self_verification(): void
    {
        $record = $this->record();
        $reviewer = User::factory()->admin()->create();
        $this->actingAs($reviewer)->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => true])->assertSessionHasNoErrors();
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 2, 'kwh' => '125.5', 'notes' => 'Corrected from bill', 'reason' => 'Transposed energy digits'])
            ->assertSessionHasNoErrors();
        $current = $record->fresh();
        $this->assertSame('125.500', $current->kwh);
        $this->assertSame('draft', $current->verification_status);
        $this->assertNull($current->verified_by);
        $this->assertNull($current->verified_at);
        $this->assertSame(3, $current->version);
        $revision = MonthlyRecordRevision::firstOrFail();
        $this->assertSame('100.000', $revision->before['kwh']);
        $this->assertSame('verified', $revision->before['verification_status']);
        $this->assertSame('125.500', $revision->after['kwh']);
        $this->assertSame('draft', $revision->after['verification_status']);
        $this->assertSame($reviewer->id, $revision->actor_id);
        $this->assertSame('Transposed energy digits', $revision->reason);
        $this->assertDatabaseHas('audit_logs', ['event' => 'monthly_record.corrected', 'monthly_record_id' => $record->id]);
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 3, 'confirmed_against_bill' => true])->assertForbidden();
        $this->actingAs(User::factory()->role('energy_manager')->create())
            ->post("/monthly-records/{$record->id}/verify", ['version' => 3, 'confirmed_against_bill' => true])->assertSessionHasNoErrors();
    }

    public function test_correction_requires_reason_valid_values_and_rejects_stale_form_versions(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->role('energy_manager')->create());
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 1, 'kwh' => -1])->assertSessionHasErrors(['reason', 'kwh']);
        $this->assertDatabaseCount('monthly_record_revisions', 0);
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 1, 'kwh' => '105', 'reason' => 'Bill review'])->assertSessionHasNoErrors();
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 1, 'kwh' => '999', 'reason' => 'Stale copy'])->assertSessionHasErrors('record');
        $this->assertSame('105.000', $record->fresh()->kwh);
        $this->assertDatabaseCount('monthly_record_revisions', 1);
    }

    public function test_correction_cannot_change_meter_source_or_force_verified_status(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->admin()->create())->patch("/monthly-records/{$record->id}/correct", [
            'version' => 1, 'kwh' => '105', 'reason' => 'Bill review', 'meter_id' => 999,
            'source' => 'synthetic', 'verification_status' => 'verified', 'verified_by' => 999,
        ])->assertSessionHasNoErrors();
        $this->assertDatabaseHas('monthly_records', ['id' => $record->id, 'meter_id' => $record->meter_id, 'month' => '2026-10-01', 'source' => 'manual', 'verification_status' => 'draft', 'verified_by' => null]);
    }

    public function test_history_is_paginated_preserves_every_revision_and_does_not_expose_account_reference(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->admin()->create());
        for ($version = 1; $version <= 11; $version++) {
            $this->patch("/monthly-records/{$record->id}/correct", ['version' => $version, 'kwh' => (string) $version, 'reason' => "Revision $version"])->assertSessionHasNoErrors();
        }
        $response = $this->getJson("/monthly-records/{$record->id}/history");
        $response->assertOk()->assertJsonCount(10, 'data')->assertJsonPath('total', 11);
        $this->assertStringNotContainsString($record->meter->meralco_account_ref, $response->getContent());
        $this->getJson("/monthly-records/{$record->id}/history?page=2")->assertJsonCount(1, 'data');
    }

    public function test_queue_metrics_and_records_filter_to_selected_building(): void
    {
        $meter = Meter::factory()->create(['building_id' => Building::factory()->create(['code' => 'HIGHRISE'])->id]);
        $record = $this->record(meter: $meter);
        $other = $this->record();
        $other->update(['verification_status' => 'verified']);
        $this->actingAs(User::factory()->admin()->create())->get('/verification-queue?building=HIGHRISE')
            ->assertInertia(fn ($page) => $page->where('metrics.draft', 1)->where('metrics.verified', 0)
                ->where('metrics.corrections', 0)->has('records.data', 1)->where('records.data.0.id', $record->id)->where('records.data.0.canVerify', true));
        $this->get('/verification-queue?building=UNKNOWN')->assertNotFound();
    }

    public function test_summary_counts_use_only_verified_periods_and_reflect_corrections(): void
    {
        $meter = Meter::factory()->create(['building_id' => Building::factory()->create(['code' => 'HIGHRISE'])->id]);
        $record = $this->record(meter: $meter);
        $this->actingAs(User::factory()->admin()->create());
        $this->get('/dashboard?building=HIGHRISE')->assertInertia(fn ($page) => $page->where('kpis.pendingVerification', 1)->where('kpis.verifiedMonths', 0)->where('latestVerifiedPeriod', null));
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => true])->assertSessionHasNoErrors();
        $this->get('/dashboard?building=HIGHRISE')->assertInertia(fn ($page) => $page->where('kpis.pendingVerification', 0)->where('kpis.verifiedMonths', 1)->where('latestVerifiedPeriod', '2026-10-01')->where('readiness.0.forecastReady', false));
        $this->get('/buildings-meters')->assertInertia(fn ($page) => $page->where('buildings.0.verifiedMonths', 1)->where('latestVerifiedPeriod', '2026-10-01'));
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 2, 'kwh' => '90', 'reason' => 'Bill review'])->assertSessionHasNoErrors();
        $this->get('/dashboard?building=HIGHRISE')->assertInertia(fn ($page) => $page->where('kpis.pendingVerification', 1)->where('kpis.verifiedMonths', 0)->where('latestVerifiedPeriod', null));
    }

    public function test_demo_request_changes_no_official_records_audits_or_counts(): void
    {
        $this->record();
        $this->actingAs(User::factory()->admin()->create())->get('/data-management?demo=1')
            ->assertInertia(fn ($page) => $page->where('demoRequested', true)->has('records.data', 1));
        $this->assertDatabaseCount('monthly_records', 1);
        $this->assertDatabaseCount('audit_logs', 0);
        $this->assertDatabaseCount('monthly_record_revisions', 0);
    }

    public function test_facilities_verified_counts_and_latest_period_exclude_other_buildings(): void
    {
        $record = $this->record();
        $record->update(['verification_status' => 'verified', 'month' => '2026-09-01']);
        $other = $this->record();
        $other->update(['verification_status' => 'verified', 'month' => '2026-10-01']);
        $user = User::factory()->role('facilities_personnel')->create();
        $user->buildings()->attach($record->meter->building_id);
        $this->actingAs($user)->get('/dashboard')->assertInertia(fn ($page) => $page
            ->has('buildings', 1)->where('kpis.verifiedMonths', 1)
            ->where('latestVerifiedPeriod', '2026-09-01')->has('readiness', 1));
        $this->get('/buildings-meters')->assertInertia(fn ($page) => $page
            ->has('buildings', 1)->where('buildings.0.verifiedMonths', 1)->where('latestVerifiedPeriod', '2026-09-01'));
    }

    public function test_billing_month_corrections_preserve_old_period_and_reject_collisions(): void
    {
        $record = $this->record();
        MonthlyRecord::create(['meter_id' => $record->meter_id, 'month' => '2026-08-01', 'kwh' => '50', 'source' => 'manual']);
        $this->actingAs(User::factory()->admin()->create());
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 1, 'month' => '2026-08-01', 'kwh' => '100', 'reason' => 'Period correction'])
            ->assertSessionHasErrors('month');
        $this->assertDatabaseCount('monthly_record_revisions', 0);
        $this->patch("/monthly-records/{$record->id}/correct", ['version' => 1, 'month' => '2026-09-01', 'kwh' => '100', 'reason' => 'Period correction'])
            ->assertSessionHasNoErrors();
        $this->assertSame('2026-09-01', $record->fresh()->month->toDateString());
        $this->assertStringStartsWith('2026-10-01', MonthlyRecordRevision::firstOrFail()->before['month']);
        $this->assertStringStartsWith('2026-09-01', MonthlyRecordRevision::firstOrFail()->after['month']);
    }

    public function test_rejection_requires_independent_reviewer_reason_and_current_version(): void
    {
        $author = User::factory()->admin()->create();
        $record = $this->record($author);
        $this->actingAs($author)->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => 'Wrong bill'])->assertForbidden();
        $this->actingAs(User::factory()->role('energy_manager')->create());
        $this->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => '  '])->assertSessionHasErrors('reason');
        $this->post("/monthly-records/{$record->id}/reject", ['version' => 9, 'reason' => 'Wrong bill'])->assertSessionHasErrors('record');
        $this->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => 'Wrong bill'])->assertSessionHasNoErrors();
        $this->assertSame('rejected', $record->fresh()->verification_status);
        $this->assertSame(2, $record->fresh()->version);
        $this->assertDatabaseHas('audit_logs', ['event' => 'monthly_record.rejected', 'reason' => 'Wrong bill']);
        $this->getJson("/monthly-records/{$record->id}/history")->assertJsonPath('data.0.after.verification_status', 'rejected')->assertJsonPath('data.0.reason', 'Wrong bill');
        $this->get('/verification-queue?building='.$record->meter->building->code)->assertInertia(fn ($page) => $page
            ->where('metrics.draft', 0)->has('records.data', 1)->where('records.data.0.canRemove', true));
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 2, 'confirmed_against_bill' => true])->assertSessionHasErrors('record');
    }

    public function test_only_rejected_records_can_be_removed_and_replacement_preserves_archived_history(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->admin()->create());
        $this->delete("/monthly-records/{$record->id}", ['version' => 1])->assertForbidden();
        $this->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => 'Duplicate source'])->assertSessionHasNoErrors();
        $this->delete("/monthly-records/{$record->id}", ['version' => 1])->assertSessionHasErrors('record');
        $this->delete("/monthly-records/{$record->id}", ['version' => 2])->assertSessionHasNoErrors();
        $this->assertSoftDeleted('monthly_records', ['id' => $record->id]);
        $this->assertDatabaseHas('monthly_record_revisions', ['monthly_record_id' => $record->id, 'reason' => 'Duplicate source']);
        $this->assertDatabaseHas('audit_logs', ['monthly_record_id' => $record->id, 'event' => 'monthly_record.removed']);
        $this->get('/verification-queue?building='.$record->meter->building->code)->assertInertia(fn ($page) => $page->has('records.data', 0));
        $this->get('/data-management?building='.$record->meter->building->code)->assertInertia(fn ($page) => $page->has('records.data', 0));
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 3, 'confirmed_against_bill' => true])->assertNotFound();
        $this->post('/monthly-records', ['meter_id' => $record->meter_id, 'month' => '2026-10-01', 'kwh' => '200'])->assertSessionHasNoErrors();
        $this->assertSame(1, MonthlyRecord::where('meter_id', $record->meter_id)->count());
        $this->assertSame(2, MonthlyRecord::withTrashed()->where('meter_id', $record->meter_id)->count());
        $this->assertDatabaseHas('monthly_records', ['id' => $record->id, 'kwh' => '100.000', 'verification_status' => 'rejected']);
    }

    public function test_verified_records_cannot_be_rejected_or_removed_and_rejected_edits_return_to_draft(): void
    {
        $record = $this->record();
        $this->actingAs(User::factory()->admin()->create());
        $this->post("/monthly-records/{$record->id}/verify", ['version' => 1, 'confirmed_against_bill' => true])->assertSessionHasNoErrors();
        $this->post("/monthly-records/{$record->id}/reject", ['version' => 2, 'reason' => 'No'])->assertForbidden();
        $this->delete("/monthly-records/{$record->id}", ['version' => 2])->assertForbidden();
        $draft = $this->record();
        $this->post("/monthly-records/{$draft->id}/reject", ['version' => 1, 'reason' => 'Wrong energy'])->assertSessionHasNoErrors();
        $this->patch("/monthly-records/{$draft->id}/correct", ['version' => 2, 'kwh' => '250', 'reason' => 'Corrected energy from bill'])->assertSessionHasNoErrors();
        $this->assertSame('draft', $draft->fresh()->verification_status);
        $this->assertNull($draft->fresh()->verified_at);
        $this->post("/monthly-records/{$draft->id}/verify", ['version' => 3, 'confirmed_against_bill' => true])->assertForbidden();
    }

    public function test_rejection_and_removal_enforce_roles_and_module_restrictions(): void
    {
        $record = $this->record();
        foreach (['facilities_personnel', 'budget_officer', 'viewer'] as $role) {
            $this->actingAs(User::factory()->role($role)->create());
            $this->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => 'Wrong'])->assertForbidden();
            $this->delete("/monthly-records/{$record->id}", ['version' => 1])->assertForbidden();
        }
        $admin = User::factory()->admin()->create();
        $admin->moduleRestrictions()->create(['module_key' => 'verification_queue']);
        $this->actingAs($admin)->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => 'Wrong'])->assertForbidden();
        $this->delete("/monthly-records/{$record->id}", ['version' => 1])->assertForbidden();
        $this->assertSame('draft', $record->fresh()->verification_status);
        $this->assertDatabaseCount('monthly_record_revisions', 0);
    }

    public function test_failed_rejection_audit_rolls_back_state_and_history(): void
    {
        $record = $this->record();
        AuditLog::creating(function (AuditLog $audit) {
            if ($audit->event === 'monthly_record.rejected') {
                throw new \RuntimeException('Synthetic audit failure');
            }
        });
        try {
            $this->actingAs(User::factory()->admin()->create())->post("/monthly-records/{$record->id}/reject", ['version' => 1, 'reason' => 'Wrong'])->assertStatus(500);
            $this->assertSame('draft', $record->fresh()->verification_status);
            $this->assertSame(1, $record->fresh()->version);
            $this->assertDatabaseCount('monthly_record_revisions', 0);
        } finally {
            AuditLog::flushEventListeners();
        }
    }

    public function test_verified_records_remain_available_to_edit_and_view_in_queue(): void
    {
        $record = $this->record();
        $record->update(['verification_status' => 'verified']);
        $this->actingAs(User::factory()->admin()->create())->get('/verification-queue?building='.$record->meter->building->code)
            ->assertInertia(fn ($page) => $page->has('records.data', 1)
                ->where('records.data.0.id', $record->id)->where('records.data.0.verificationStatus', 'verified')
                ->where('records.data.0.canCorrect', true)->where('records.data.0.canReject', false)->where('records.data.0.canRemove', false));
    }

    public function test_queue_metrics_use_selected_building_corrections_only_and_ignore_table_filters(): void
    {
        $meter = Meter::factory()->create(['building_id' => Building::factory()->create(['code' => 'QUEUE_STATS'])->id]);
        $draft = $this->record(meter: $meter);
        $verified = MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2026-09-01', 'kwh' => 200, 'source' => 'manual', 'verification_status' => 'verified']);
        $rejected = MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2026-08-01', 'kwh' => 300, 'source' => 'manual']);
        MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2025-12-01', 'kwh' => 400, 'source' => 'manual', 'verification_status' => 'verified']);
        MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2024-12-01', 'kwh' => 500, 'source' => 'manual', 'verification_status' => 'rejected'])->delete();
        $other = $this->record();
        $this->actingAs(User::factory()->admin()->create());
        $this->patch("/monthly-records/{$draft->id}/correct", ['version' => 1, 'kwh' => 105, 'reason' => 'Synthetic corrected reading'])->assertSessionHasNoErrors();
        $this->patch("/monthly-records/{$other->id}/correct", ['version' => 1, 'kwh' => 205, 'reason' => 'Other building correction'])->assertSessionHasNoErrors();
        $this->post("/monthly-records/{$rejected->id}/reject", ['version' => 1, 'reason' => 'Synthetic rejected source'])->assertSessionHasNoErrors();
        AuditLog::create(['event' => 'synthetic.unrelated', 'monthly_record_id' => $draft->id]);
        AuditLog::create(['event' => 'monthly_record.corrected', 'monthly_record_id' => $draft->id]);
        $this->get('/verification-queue?building=QUEUE_STATS&search=August&year=2026&status=rejected')
            ->assertInertia(fn ($page) => $page->where('metrics.total', 4)->where('metrics.draft', 1)->where('metrics.verified', 2)
                ->where('metrics.corrections', 1)->where('latestVerifiedPeriod', '2026-09-01')->where('years', ['2026', '2025'])
                ->has('records.data', 1)->where('records.data.0.id', $rejected->id)->where('records.data.0.canRemove', true));
        $this->get('/verification-queue?building=QUEUE_STATS&status=draft')->assertInertia(fn ($page) => $page
            ->has('records.data', 1)->where('records.data.0.id', $draft->id)->where('records.data.0.canVerify', false)->where('metrics.corrections', 1));
        $this->assertSame('verified', $verified->fresh()->verification_status);
    }

    public function test_queue_period_search_year_status_and_pagination_preserve_scope_and_query(): void
    {
        $building = Building::factory()->create(['code' => 'QUEUE_PAGE']);
        for ($i = 0; $i < 26; $i++) {
            $meter = Meter::factory()->create(['building_id' => $building->id]);
            MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2026-10-01', 'kwh' => '123456.789', 'billed_demand_kw' => '0', 'source' => 'manual']);
        }
        MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2025-05-01', 'kwh' => 100, 'source' => 'manual', 'verification_status' => 'verified']);
        $this->record();
        $this->actingAs(User::factory()->role('energy_manager')->create());
        $response = $this->get('/verification-queue?building=QUEUE_PAGE&search=October%202026&year=2026&status=draft');
        $response->assertInertia(fn ($page) => $page->has('records.data', 25)->where('records.total', 26)->where('metrics.total', 27)
            ->where('metrics.draft', 26)->where('metrics.verified', 1)->where('records.data.0.kwh', '123456.789')->where('records.data.0.billedDemandKw', '0.000'));
        $next = $response->inertiaProps('records.next_page_url');
        foreach (['building=QUEUE_PAGE', 'year=2026', 'status=draft', 'search=October'] as $parameter) {
            $this->assertStringContainsString($parameter, $next);
        }
        $this->get($next)->assertInertia(fn ($page) => $page->has('records.data', 1)->where('records.from', 26)->where('records.to', 26)->where('records.next_page_url', null));
        foreach (['2026-10', 'Oct%202026'] as $search) {
            $this->get('/verification-queue?building=QUEUE_PAGE&search='.$search)->assertInertia(fn ($page) => $page->where('records.total', 26));
        }
        $this->get('/verification-queue?building=QUEUE_PAGE&year=2025&status=verified')->assertInertia(fn ($page) => $page->has('records.data', 1)->where('records.data.0.month', '2025-05-01'));
        $this->get('/verification-queue?building=QUEUE_PAGE&search=no-match')->assertInertia(fn ($page) => $page->has('records.data', 0)->where('metrics.total', 27));
        $this->get('/verification-queue?building=QUEUE_PAGE')->assertInertia(fn ($page) => $page->where('filters.search', '')->where('filters.year', '')->where('filters.status', 'all')->where('records.total', 27));
    }

    public function test_queue_empty_state_and_filters_do_not_add_statuses_or_mutate_records(): void
    {
        Building::factory()->create(['code' => 'QUEUE_EMPTY']);
        $this->actingAs(User::factory()->admin()->create())->get('/verification-queue?building=QUEUE_EMPTY')->assertInertia(fn ($page) => $page
            ->where('metrics.total', 0)->where('metrics.draft', 0)->where('metrics.verified', 0)->where('metrics.corrections', 0)
            ->where('latestVerifiedPeriod', null)->has('years', 0)->has('records.data', 0));
        $this->get('/verification-queue?building=QUEUE_EMPTY&status=pending')->assertSessionHasErrors('status');
        $this->get('/verification-queue?building=QUEUE_EMPTY&year=invalid')->assertSessionHasErrors('year');
        $this->get('/verification-queue?building=QUEUE_EMPTY&search[]=invalid')->assertSessionHasErrors('search');
        $this->assertDatabaseCount('monthly_records', 0);
        $this->assertDatabaseCount('monthly_record_revisions', 0);
        $this->assertDatabaseCount('audit_logs', 0);
    }
}
