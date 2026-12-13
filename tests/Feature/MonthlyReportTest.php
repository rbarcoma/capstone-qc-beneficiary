<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Building;
use App\Models\Meter;
use App\Models\MonthlyRecord;
use App\Models\Recommendation;
use App\Models\User;
use App\Services\BuildingDataset;
use App\Services\ForecastIssuance;
use App\Services\MonthlyReportDownload;
use App\Services\MonthlyReportRenderer;
use App\Services\MonthlyReportSnapshot;
use App\Services\ReportSnapshot;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Event;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use RuntimeException;
use Tests\Support\ActionData;
use Tests\TestCase;

class MonthlyReportTest extends TestCase
{
    use ActionData, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo(Carbon::parse('2026-11-15 12:00:00', 'UTC'));
    }

    public function test_month_list_uses_verified_periods_in_descending_order_and_actual_years(): void
    {
        $f = $this->forecastFixture();
        $this->actingAs($f['user'])->get('/reports?building='.$f['building']->code.'&year=2025')->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertInertia(fn ($page) => $page->has('months', 8)->where('years', ['2026', '2025'])->where('selectedYear', '2025')
                ->where('months.0.month', '2025-12-01')->where('months.7.month', '2025-05-01')->where('months.0.state', 'Ready'));
        $this->get('/reports?year=1999')->assertRedirect()->assertSessionHasErrors('year');
        MonthlyRecord::where('month', '2025-05-01')->update(['verification_status' => 'draft']);
        $this->get('/reports?year=2025')->assertInertia(fn ($page) => $page->has('months', 7)->where('months.0.state', 'Outdated'));
        $this->assertDatabaseMissing('audit_logs', ['event' => 'report.downloaded']);
    }

    public function test_partial_stale_and_unprocessed_months_cannot_export_or_supply_building_totals(): void
    {
        $f = $this->forecastFixture(2, true);
        MonthlyRecord::where('meter_id', $f['meters'][0]->id)->where('month', '2025-06-01')->update(['verification_status' => 'draft', 'version' => 2]);
        $reader = app(MonthlyReportSnapshot::class);
        $periods = $reader->periods($f['building'], $f['user']);
        $this->assertSame(['Incomplete', 'Outdated'], array_column($periods, 'state'));
        $this->assertStringContainsString('1/2', $periods[0]['reason']);
        $report = $reader->read($f['building'], $f['user'], '2025-06-01');
        $this->assertNull($report['analytics']);
        $this->assertSame([], $report['billing']);
        $this->actingAs($f['user'])->postJson($this->url($f['building'], '2025-06-01'), ['fingerprint' => app(ReportSnapshot::class)->fingerprint($report)])
            ->assertUnprocessable()->assertJsonValidationErrors('report');
        $new = Building::factory()->create();
        $meter = Meter::factory()->create(['building_id' => $new->id]);
        MonthlyRecord::create(['meter_id' => $meter->id, 'month' => '2025-05-01', 'kwh' => 10, 'verification_status' => 'verified', 'source' => 'manual']);
        $this->assertSame('Not processed', $reader->periods($new, $f['user'])[0]['state']);
        $this->assertDatabaseMissing('audit_logs', ['event' => 'report.downloaded']);
    }

    public function test_month_detail_exposes_only_selected_billing_and_existing_analytics_with_real_limitations(): void
    {
        $f = $this->forecastFixture(3, true);
        MonthlyRecord::query()->update(['billed_demand_kw' => 10, 'cost_php' => 1234.50]);
        app(BuildingDataset::class)->build($f['building'], $f['user']);
        $report = app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2025-06-01');
        $this->assertSame(240.0, $report['analytics']['kwh']);
        $this->assertSame(20.0, $report['analytics']['momPercent']);
        $this->assertNull($report['analytics']['billedDemandKw']);
        $this->assertNull($report['analytics']['loadFactor']);
        $this->assertSame(2469.0, $report['analytics']['costPhp']);
        $this->assertCount(2, $report['billing']);
        $this->assertNull($report['matchedRunId']);
        $this->assertStringContainsString('No stored forecast', $report['forecastReason']);
        $this->assertStringContainsString('No saved', $report['budgetReason']);
        $this->assertStringContainsString('No saved', $report['renewableReason']);
        $this->actingAs($f['user'])->get('/reports/'.$f['building']->id.'/months/2025-06-01')->assertOk()
            ->assertHeader('Cache-Control', 'no-store, private')->assertInertia(fn ($page) => $page->component('reports/monthly')->has('monthlyReport.sections', 11)
            ->where('monthlyReport.month', '2025-06-01')->where('monthlyReport.billing.0.kwh', 120));
        foreach (['2025-04-01', '2025-06-02', '2025-13-01'] as $month) {
            $this->get('/reports/'.$f['building']->id.'/months/'.$month)->assertNotFound();
        }
    }

    public function test_later_actuals_and_current_run_never_replace_the_matched_historical_run(): void
    {
        $f = $this->forecastFixture();
        $historical = app(ForecastIssuance::class)->issue($f['building'], $f['user'])['forecast'];
        MonthlyRecord::create(['meter_id' => $f['meters'][0]->id, 'month' => '2026-09-01', 'kwh' => 900, 'verification_status' => 'verified', 'source' => 'manual']);
        app(BuildingDataset::class)->build($f['building'], $f['user']);
        $report = app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2026-08-01');
        $this->assertSame($historical->id, $report['forecast']['id']);
        $this->assertTrue($report['forecast']['sourceCurrent']);
        $this->assertSame('2026-09-01', $report['forecast']['targetMonth']);
        $this->assertSame('2026-08-01', $report['forecast']['trainingEndMonth']);
        $this->assertSame(400.0, $report['analytics']['kwh']);
        $earlier = app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2026-07-01');
        $this->assertNull($earlier['forecast']);
        $this->assertNull($earlier['matchedRunId']);
        $this->assertSame([], $earlier['recommendations']);
    }

    public function test_latest_matching_issuance_wins_and_changed_training_sources_do_not_fall_back(): void
    {
        $f = $this->forecastFixture();
        $original = app(ForecastIssuance::class)->issue($f['building'], $f['user'])['forecast'];
        $newer = $original->replicate();
        $newer->fill(['issuance_key' => hash('sha256', 'synthetic later run'), 'issued_at' => now()->addSecond(), 'predicted_kwh' => 777])->save();
        $reader = app(MonthlyReportSnapshot::class);
        $report = $reader->read($f['building'], $f['user'], '2026-08-01');
        $this->assertSame($newer->id, $report['matchedRunId']);
        $this->assertSame(777.0, $report['forecast']['predictionKwh']);
        $this->assertSame($newer->issued_at->toIso8601String(), $report['forecast']['issuedAt']->toIso8601String());
        MonthlyRecord::firstOrFail()->update(['kwh' => 105, 'version' => 2]);
        app(BuildingDataset::class)->build($f['building'], $f['user']);
        $changed = $reader->read($f['building'], $f['user'], '2026-08-01');
        $this->assertSame($newer->id, $changed['matchedRunId']);
        $this->assertFalse($changed['forecast']['sourceCurrent']);
        $this->assertNull($changed['forecast']['predictionKwh']);
        $this->assertSame([], $changed['forecast']['evidence']);
        $this->assertSame([], $changed['recommendations']);
        $this->assertStringContainsString('training sources changed', $changed['forecastReason']);
    }

    public function test_recorded_advice_and_completed_actions_are_run_linked_and_not_reactivated(): void
    {
        $f = $this->actionFixture();
        $f['action']->update(['status' => 'completed', 'version' => 2, 'completed_at' => now()]);
        $reader = app(MonthlyReportSnapshot::class);
        $report = $reader->read($f['building'], $f['user'], '2026-08-01');
        $this->assertSame($f['recommendation']->id, $report['recommendations'][0]['id']);
        $this->assertSame('accepted', $report['recommendations'][0]['decisions'][0]['state']);
        $this->assertSame('completed', $report['actions'][0]['status']);
        $this->assertSame($f['forecast']->id, $report['actions'][0]['sourceForecastId']);
        $this->assertStringContainsString('Current follow-up', $report['actionReason']);
        $this->assertSame([], $reader->read($f['building'], $f['user'], '2026-07-01')['actions']);
        $this->assertNull(config('recommendations.policy_fingerprint'));
    }

    public function test_all_roles_respect_building_cost_privacy_module_and_guest_boundaries(): void
    {
        $f = $this->forecastFixture(2);
        MonthlyRecord::query()->update(['cost_php' => 987654.32, 'notes' => 'private note']);
        app(BuildingDataset::class)->build($f['building'], $f['user']);
        $url = '/reports/'.$f['building']->id.'/months/2025-05-01';
        $this->get($url)->assertRedirect('/login');
        foreach (['admin', 'energy_manager', 'budget_officer', 'viewer', 'facilities_personnel'] as $role) {
            $actor = User::factory()->role($role)->create();
            if ($role === 'facilities_personnel') {
                $this->actingAs($actor)->get($url)->assertForbidden();
                $actor->buildings()->attach($f['building']);
            }
            $response = $this->actingAs($actor)->get($url)->assertOk();
            if ($role === 'facilities_personnel') {
                $response->assertInertia(fn ($page) => $page->missing('monthlyReport.analytics.costPhp')->missing('monthlyReport.billing.0.costPhp')->where('monthlyReport.canViewCost', false));
                $report = app(MonthlyReportSnapshot::class)->read($f['building'], $actor, '2025-05-01');
                $text = json_encode($report, JSON_THROW_ON_ERROR);
                foreach (['987654.32', 'private note', $f['meters'][0]->meralco_account_ref, 'verified_by', 'uploaded_by'] as $private) {
                    $this->assertStringNotContainsString($private, $text);
                }
            }
            $actor->moduleRestrictions()->create(['module_key' => 'reports']);
            $this->get($url)->assertForbidden();
            $this->postJson($this->url($f['building'], '2025-05-01'), ['fingerprint' => str_repeat('0', 64)])->assertForbidden();
        }
    }

    public function test_actual_monthly_pdf_and_excel_contain_the_reviewed_sections_and_audited_period(): void
    {
        $f = $this->forecastFixture(3);
        $f['building']->update(['name' => '=Synthetic formula-safe building']);
        app(BuildingDataset::class)->build($f['building'], $f['user']);
        $report = app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2025-06-01');
        $fingerprint = app(ReportSnapshot::class)->fingerprint($report);
        $this->actingAs($f['user']);
        $pdf = $this->postJson($this->url($f['building'], '2025-06-01'), compact('fingerprint'))->assertOk()->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('Cache-Control', 'no-store, private')->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringStartsWith('%PDF-', $pdf->getContent());
        $xlsx = $this->postJson($this->url($f['building'], '2025-06-01', 'xlsx'), compact('fingerprint'))->assertOk();
        $path = tempnam(sys_get_temp_dir(), 'monthly-report-');
        file_put_contents($path, $xlsx->getContent());
        try {
            $book = IOFactory::load($path);
            $this->assertCount(count($report['sections']), $book->getAllSheets());
            foreach ($report['sections'] as $section) {
                $sheet = $book->getSheetByName(ucfirst($section['id']));
                $this->assertSame($report['month'], $sheet->getCell('B3')->getValue());
                $this->assertSame($section['description'], $sheet->getCell('B5')->getValue());
                $this->assertSame(DataType::TYPE_STRING, $sheet->getCell('B2')->getDataType());
                foreach ($section['rows'] as $rowIndex => $row) {
                    foreach ($row as $column => $cell) {
                        $this->assertEquals($cell ?? 'Unavailable', $sheet->getCell([$column + 1, $rowIndex + 7])->getValue());
                    }
                }
            }
            $this->assertEquals(120, $book->getSheetByName('Verification')->getCell('E7')->getValue());
            $book->disconnectWorksheets();
        } finally {
            unlink($path);
        }
        $audit = AuditLog::where('event', 'report.downloaded')->latest('id')->firstOrFail();
        $this->assertSame('monthly', $audit->after['type']);
        $this->assertSame('2025-06-01', $audit->after['period']);
        $this->assertSame(hash('sha256', $xlsx->getContent()), $audit->after['sha256']);
        $this->assertSame(strlen($xlsx->getContent()), $audit->after['bytes']);
        $this->assertSame($fingerprint, $audit->after['snapshot_fingerprint']);
        $this->postJson($this->url($f['building'], '2025-06-01', 'csv'), compact('fingerprint'))->assertNotFound();
    }

    public function test_render_time_source_and_access_changes_block_release_and_success_audits(): void
    {
        $f = $this->forecastFixture(2);
        $actor = User::factory()->role('facilities_personnel')->create();
        $actor->buildings()->attach($f['building']);
        $report = app(MonthlyReportSnapshot::class)->read($f['building'], $actor, '2025-05-01');
        $fingerprint = app(ReportSnapshot::class)->fingerprint($report);
        $this->mock(MonthlyReportRenderer::class)->shouldReceive('render')->once()->andReturnUsing(function () {
            MonthlyRecord::firstOrFail()->update(['kwh' => 999, 'version' => 2]);

            return 'must not be released';
        });
        $this->actingAs($actor)->postJson($this->url($f['building'], '2025-05-01'), compact('fingerprint'))->assertUnprocessable();
        app(BuildingDataset::class)->build($f['building'], $f['user']);
        $fingerprint = app(ReportSnapshot::class)->fingerprint(app(MonthlyReportSnapshot::class)->read($f['building'], $actor, '2025-05-01'));
        $this->mock(MonthlyReportRenderer::class)->shouldReceive('render')->once()->andReturnUsing(function () use ($actor) {
            $actor->buildings()->detach();

            return 'must not be released';
        });
        $this->postJson($this->url($f['building'], '2025-05-01'), compact('fingerprint'))->assertForbidden();
        $this->assertDatabaseMissing('audit_logs', ['event' => 'report.downloaded']);
    }

    public function test_model_advice_actions_and_cost_scope_match_the_reviewed_monthly_workbook(): void
    {
        $f = $this->actionFixture();
        Recommendation::create(['forecast_id' => $f['forecast']->id, 'rule_code' => 'R1', 'policy_fingerprint' => hash('sha256', 'synthetic cost policy'),
            'source_fingerprint' => $f['forecast']->dataset_fingerprint, 'title' => 'Synthetic private cost advice', 'message' => 'Private cost example 654321.12',
            'evidence' => ['cost_php' => 654321.12], 'priority' => 'high', 'contains_cost_data' => true, 'evaluation_status' => 'evaluated']);
        $facilities = User::factory()->role('facilities_personnel')->create();
        $facilities->buildings()->attach($f['building']);
        $actorReport = app(MonthlyReportSnapshot::class)->read($f['building'], $facilities, '2026-08-01');
        $this->assertCount(1, $actorReport['recommendations']);
        $text = json_encode($actorReport, JSON_THROW_ON_ERROR);
        $this->assertStringNotContainsString('654321.12', $text);
        $this->assertCount(1, $actorReport['actions']);
        $report = app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2026-08-01');
        $this->assertCount(2, $report['recommendations']);
        $this->travel(5)->seconds();
        $later = app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2026-08-01');
        $this->assertNotSame($report['generatedAt'], $later['generatedAt']);
        $this->assertSame(app(ReportSnapshot::class)->fingerprint($report), app(ReportSnapshot::class)->fingerprint($later));
        foreach ([$report, $actorReport] as $snapshot) {
            $bytes = app(MonthlyReportRenderer::class)->render($snapshot, 'xlsx');
            $path = tempnam(sys_get_temp_dir(), 'monthly-model-');
            file_put_contents($path, $bytes);
            try {
                $book = IOFactory::load($path);
                $this->assertSame(count($snapshot['forecast']['evidence']) + 6, $book->getSheetByName('Evidence')->getHighestRow());
                $this->assertEqualsWithDelta($snapshot['forecast']['evidence'][0]['linear_kwh'], $book->getSheetByName('Evidence')->getCell('C7')->getValue(), 1e-9);
                $this->assertSame('accepted', $book->getSheetByName('Recommendations')->getCell('C7')->getValue());
                $this->assertSame('open', $book->getSheetByName('Actions')->getCell('D7')->getValue());
                $this->assertSame(count($snapshot['recommendations']) + 6, $book->getSheetByName('Recommendations')->getHighestRow());
                $book->disconnectWorksheets();
            } finally {
                unlink($path);
            }
        }
    }

    public function test_new_matching_run_during_render_requires_a_fresh_review(): void
    {
        $f = $this->forecastFixture();
        $run = app(ForecastIssuance::class)->issue($f['building'], $f['user'])['forecast'];
        $fingerprint = app(ReportSnapshot::class)->fingerprint(app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2026-08-01'));
        $this->mock(MonthlyReportRenderer::class)->shouldReceive('render')->once()->andReturnUsing(function () use ($run) {
            $newer = $run->replicate();
            $newer->fill(['issuance_key' => hash('sha256', 'synthetic concurrent issuance'), 'issued_at' => now()->addSecond()])->save();

            return 'old reviewed bytes';
        });
        $this->actingAs($f['user'])->postJson($this->url($f['building'], '2026-08-01'), compact('fingerprint'))->assertUnprocessable();
        $this->assertDatabaseMissing('audit_logs', ['event' => 'report.downloaded']);
    }

    public function test_audit_failure_or_renderer_failure_never_releases_monthly_bytes(): void
    {
        $f = $this->forecastFixture(2);
        $fingerprint = app(ReportSnapshot::class)->fingerprint(app(MonthlyReportSnapshot::class)->read($f['building'], $f['user'], '2025-05-01'));
        $this->mock(MonthlyReportRenderer::class)->shouldReceive('render')->once()->andThrow(new RuntimeException('synthetic render failure'));
        try {
            app(MonthlyReportDownload::class)->generate($f['building'], $f['user'], '2025-05-01', 'pdf', $fingerprint);
            $this->fail('Renderer failure must stop export.');
        } catch (RuntimeException $exception) {
            $this->assertSame('synthetic render failure', $exception->getMessage());
        }
        $this->mock(MonthlyReportRenderer::class)->shouldReceive('render')->once()->andReturn('prepared bytes');
        Event::listen('eloquent.creating: '.AuditLog::class, function (AuditLog $audit) {
            if ($audit->event === 'report.downloaded') {
                throw new RuntimeException('synthetic audit failure');
            }
        });
        try {
            app(MonthlyReportDownload::class)->generate($f['building'], $f['user'], '2025-05-01', 'pdf', $fingerprint);
            $this->fail('Audit failure must stop export.');
        } catch (RuntimeException $exception) {
            $this->assertSame('synthetic audit failure', $exception->getMessage());
        }
        $this->assertDatabaseMissing('audit_logs', ['event' => 'report.downloaded']);
    }

    private function url(Building $building, string $month, string $format = 'pdf'): string
    {
        return '/reports/'.$building->id.'/months/'.$month.'/'.$format;
    }
}
