<?php

namespace Tests\Feature;

use App\Models\Building;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;
use Tests\TestCase;

class SharedMeterReferenceMigrationTest extends TestCase
{
    use DatabaseMigrations;

    protected function beforeRefreshingDatabase(): void
    {
        $this->assertTrue(app()->environment('testing'));
        $this->assertSame('testing', DB::scalar('SELECT DATABASE()'));
        $this->assertSame('mysql', DB::connection()->getDriverName());
    }

    public function test_actual_index_migration_preserves_rows_and_refuses_lossy_rollback(): void
    {
        $migration = require database_path('migrations/2026_12_13_000018_scope_meter_account_references_to_buildings.php');
        $migration->down();
        $first = Meter::factory()->create(['meralco_account_ref' => 'SYNTHETIC-SHARED-ACCOUNT']);
        $other = Building::factory()->create();
        MonthlyRecord::create(['meter_id' => $first->id, 'month' => '2026-01-01', 'kwh' => 100, 'verification_status' => 'verified', 'source' => 'manual']);
        $before = DB::table('meters')->orderBy('id')->get()->toJson();
        $bills = DB::table('monthly_records')->orderBy('id')->get()->toJson();
        $columns = Schema::getColumnListing('meters');
        $second = null;
        try {
            $migration->up();
            $this->assertSame($before, DB::table('meters')->orderBy('id')->get()->toJson());
            $this->assertSame($columns, Schema::getColumnListing('meters'));
            $this->assertTrue(Schema::hasIndex('meters', 'meters_building_account_unique'));
            $this->assertFalse(Schema::hasIndex('meters', 'meters_meralco_account_ref_unique'));
            $second = Meter::factory()->create(['building_id' => $other->id, 'meralco_account_ref' => $first->meralco_account_ref]);
            try {
                Meter::factory()->create(['building_id' => $first->building_id, 'meralco_account_ref' => $first->meralco_account_ref]);
                $this->fail('Same-building duplicates must be rejected by MySQL.');
            } catch (UniqueConstraintViolationException) {
                $this->assertSame(2, Meter::count());
            }
            $second->delete();
            $shared = DB::table('meters')->orderBy('id')->get()->toJson();
            try {
                $migration->down();
                $this->fail('Rollback must retain shared references, including archived meters.');
            } catch (RuntimeException $exception) {
                $this->assertStringContainsString('rollback refused', $exception->getMessage());
            }
            $this->assertSame($shared, DB::table('meters')->orderBy('id')->get()->toJson());
            $this->assertTrue(Schema::hasIndex('meters', 'meters_building_account_unique'));
            $second->forceDelete(); // Empty synthetic meter only; required to test the representable old schema.
            $second = null;
            $migration->down();
            $this->assertTrue(Schema::hasIndex('meters', 'meters_meralco_account_ref_unique'));
            $this->assertSame($before, DB::table('meters')->orderBy('id')->get()->toJson());
            $migration->up();
            $this->assertSame($bills, DB::table('monthly_records')->orderBy('id')->get()->toJson());
            $this->assertSame($before, DB::table('meters')->orderBy('id')->get()->toJson());
        } finally {
            $second?->forceDelete();
            if (! Schema::hasIndex('meters', 'meters_building_account_unique')) {
                $migration->up();
            }
        }
    }
}
