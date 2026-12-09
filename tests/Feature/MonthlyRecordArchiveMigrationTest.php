<?php

namespace Tests\Feature;

use App\Models\Meter;
use App\Models\MonthlyRecord;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class MonthlyRecordArchiveMigrationTest extends TestCase
{
    public function test_archival_migration_reverses_without_changing_existing_rows(): void
    {
        $this->assertSame('testing', DB::connection()->getDatabaseName());
        $migration = require database_path('migrations/2026_11_21_000017_add_monthly_record_archival.php');
        $columns = array_values(array_diff(Schema::getColumnListing('monthly_records'), ['deleted_at', 'active_slot']));
        $before = DB::table('monthly_records')->select($columns)->orderBy('id')->get()->toJson();
        $migration->down();
        $this->assertFalse(Schema::hasColumn('monthly_records', 'deleted_at'));
        try {
            $this->assertSame($before, DB::table('monthly_records')->select($columns)->orderBy('id')->get()->toJson());
        } finally {
            $migration->up();
        }
        $this->assertTrue(Schema::hasColumn('monthly_records', 'active_slot'));
        $this->assertSame($before, DB::table('monthly_records')->select($columns)->orderBy('id')->get()->toJson());
    }

    public function test_rollback_refuses_to_discard_rejected_or_removed_history(): void
    {
        $this->assertSame('testing', DB::connection()->getDatabaseName());
        DB::beginTransaction();
        try {
            $meter = Meter::factory()->create();
            $record = MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2026-10-01', 'kwh' => '100', 'source' => 'manual', 'verification_status' => 'rejected']);
            $migration = require database_path('migrations/2026_11_21_000017_add_monthly_record_archival.php');
            foreach ([false, true] as $removed) {
                if ($removed) {
                    $record->delete();
                }
                try {
                    $migration->down();
                    $this->fail('Rollback should retain rejection history.');
                } catch (\RuntimeException $exception) {
                    $this->assertStringContainsString('Retain rejected/removed billing history', $exception->getMessage());
                    $this->assertTrue(Schema::hasColumn('monthly_records', 'deleted_at'));
                }
            }
        } finally {
            DB::rollBack();
        }
    }
}
