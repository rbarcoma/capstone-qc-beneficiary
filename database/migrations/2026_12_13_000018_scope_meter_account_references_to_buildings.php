<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('meters', function (Blueprint $table) {
            $table->unique(['building_id', 'meralco_account_ref'], 'meters_building_account_unique');
        });
        Schema::table('meters', function (Blueprint $table) {
            $table->dropUnique('meters_meralco_account_ref_unique');
        });
    }

    public function down(): void
    {
        // Refuse a lossy rollback rather than changing or deleting meters.
        if (DB::table('meters')->select('meralco_account_ref')->groupBy('meralco_account_ref')->havingRaw('COUNT(*) > 1')->first() !== null) {
            throw new RuntimeException('Shared account references exist. Global uniqueness cannot be restored without changing retained data; rollback refused.');
        }
        // MySQL may replace the implicit FK index with the composite index in up().
        if (! Schema::hasIndex('meters', 'meters_building_id_foreign')) {
            Schema::table('meters', function (Blueprint $table) {
                $table->index('building_id', 'meters_building_id_foreign');
            });
        }
        Schema::table('meters', function (Blueprint $table) {
            $table->unique('meralco_account_ref');
        });
        Schema::table('meters', function (Blueprint $table) {
            $table->dropUnique('meters_building_account_unique');
        });
    }
};
