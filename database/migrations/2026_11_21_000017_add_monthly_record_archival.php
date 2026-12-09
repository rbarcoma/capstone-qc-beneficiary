<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('monthly_records', function (Blueprint $table) {
            $table->softDeletes();
            // NULL allows retained archived copies; only one active meter/month.
            $table->unsignedTinyInteger('active_slot')->nullable()->storedAs('CASE WHEN deleted_at IS NULL THEN 1 ELSE NULL END');
            $table->unique(['meter_id', 'month', 'active_slot'], 'monthly_records_active_period_unique');
        });
        Schema::table('monthly_records', fn (Blueprint $table) => $table->dropUnique('monthly_records_meter_id_month_unique'));
    }

    public function down(): void
    {
        if (DB::table('monthly_records')->whereNotNull('deleted_at')->exists()
            || DB::table('monthly_records')->where('verification_status', 'rejected')->exists()) {
            throw new RuntimeException('Retain rejected/removed billing history; rollback requires explicit reconciliation.');
        }
        Schema::table('monthly_records', fn (Blueprint $table) => $table->unique(['meter_id', 'month']));
        Schema::table('monthly_records', function (Blueprint $table) {
            $table->dropUnique('monthly_records_active_period_unique');
            $table->dropColumn('active_slot');
            $table->dropSoftDeletes();
        });
    }
};
