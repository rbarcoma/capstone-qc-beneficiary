<?php

namespace App\Services;

class MonthlyReportContent
{
    /** @param array<string, mixed> $report
     * @return list<array<string, mixed>>
     */
    public function sections(array $report): array
    {
        $row = $report['analytics'];
        $forecast = $report['forecast'];
        $valid = $forecast !== null && $forecast['sourceCurrent'];
        $sections = [];
        $add = function (string $id, string $title, string $description, array $columns, array $rows) use (&$sections): void {
            $sections[] = compact('id', 'title', 'description', 'columns', 'rows');
        };
        $analytics = [
            ['Electricity consumption', $row['kwh'] ?? null, 'kWh · complete verified building total'],
            ['Month-on-month change', $row['momPercent'] ?? null, '% · requires a complete, non-zero previous month'],
            ['Year-on-year change', $row['yoyPercent'] ?? null, '% · requires a complete, non-zero same month last year'],
            ['Consumption intensity', $row['kwhPerM2'] ?? null, 'kWh/m² · requires recorded positive floor area'],
            ['Billed demand', $row['billedDemandKw'] ?? null, 'kW · single-meter bills only; multi-meter coincident peak is unknown'],
            ['Load factor', $row['loadFactor'] ?? null, 'Ratio · requires positive single-meter billed demand; calendar hours'],
        ];
        if ($report['canViewCost']) {
            $analytics[] = ['Recorded electricity cost', $row['costPhp'] ?? null, 'PHP · requires recorded costs for every required meter'];
            $analytics[] = ['Cost month-on-month change', $row['costMomPercent'] ?? null, '% · requires complete non-zero previous-month cost'];
        }
        $add('analytics', 'Electricity consumption & demand', $row ? 'Verified values for the selected month. Missing measures are unavailable for the basis shown.' : $report['period']['reason'], ['Measure', 'Value', 'Unit / availability basis'], $analytics);
        $forecastRows = [['Matched stored run', $report['matchedRunId'] === null ? null : '#'.$report['matchedRunId']]];
        if ($forecast) {
            $forecastRows = [...$forecastRows, ['Training through', $forecast['trainingEndMonth']], ['Forecast target', $forecast['targetMonth']],
                ['Issued at (UTC)', (string) $forecast['issuedAt']], ['Model version', $forecast['modelVersion']], ['Source status', $forecast['sourceCurrent'] ? 'Original training sources unchanged' : 'Training sources superseded']];
        }
        if ($valid) {
            $forecastRows = [...$forecastRows, ['Linear Regression forecast (kWh)', $forecast['predictionKwh']], ['Reference baseline (kWh)', $forecast['baselineKwh']],
                ['Empirical lower bound (kWh)', $forecast['lowerKwh']], ['Empirical upper bound (kWh)', $forecast['upperKwh']], ['Validation note', $forecast['validationLabel']]];
        }
        $add('forecast', 'Next-month forecast', $report['forecastReason'], ['Measure', 'Stored value'], $forecastRows);
        $metrics = [];
        $evidence = [];
        if ($valid) {
            foreach ($forecast['metrics'] as $method => $values) {
                $metrics[] = [$method, $values['mae'], $values['rmse'], $values['r2'] ?? 'Undefined', $values['test_months']];
            }
            foreach ($forecast['evidence'] as $value) {
                $evidence[] = [$value['month'], $value['actual_kwh'], $value['linear_kwh'], $value['baseline_kwh'], $value['train_end_month'], $value['training_rows']];
            }
        }
        $add('metrics', 'Model evaluation', $valid ? 'Stored held-out metrics for the matched run; Linear Regression is the primary method. R² may be undefined.' : $report['forecastReason'], ['Method', 'MAE (kWh)', 'RMSE (kWh)', 'R²', 'Held-out months'], $metrics);
        $add('evidence', 'Evaluation evidence', $valid ? 'Original walk-forward evaluation periods. These are model evidence, not the selected month’s billing records.' : $report['forecastReason'], ['Held-out month', 'Actual (kWh)', 'Linear (kWh)', 'Baseline (kWh)', 'Training through', 'Training rows'], $evidence);
        $recommendations = [];
        $decisions = [];
        foreach ($report['recommendations'] as $item) {
            $recommendations[] = [$item['rule_code'].' · '.$item['title'], $item['priority'], $item['decision'], $item['message'], json_encode($item['evidence'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)];
            foreach ($item['decisions'] as $decision) {
                $decisions[] = [$item['rule_code'].' · '.$item['title'], $decision['state'], $decision['recordedAt']];
            }
        }
        $add('recommendations', 'Recorded decision support', $report['recommendationReason'], ['Rule & title', 'Recorded priority', 'Latest decision', 'Stored message', 'Stored evidence'], $recommendations);
        $add('decisions', 'Recorded decisions', 'Decision events linked only to the matched run. No month-end decision state is reconstructed.', ['Recommendation', 'Recorded decision', 'Recorded at (UTC)'], $decisions);
        $actions = array_map(fn ($action) => ['#'.$action['id'].' · '.$action['title'], $action['owner'], $action['dueDate'], $action['status'], '#'.$action['sourceForecastId']], $report['actions']);
        $add('actions', 'Accepted actions · current follow-up', $report['actionReason'], ['Action', 'Current owner', 'Current due date', 'Current status', 'Source run'], $actions);
        $add('renewable', 'Renewable energy assessment', $report['renewableReason'], ['Availability'], []);
        $add('budget', 'Budget information', $report['budgetReason'], ['Availability'], []);
        $columns = ['Record ID', 'Meter ID', 'Verified version', 'Verified at (UTC)', 'kWh', 'Billed demand (kW)', 'Power factor'];
        if ($report['canViewCost']) {
            $columns[] = 'Recorded cost (PHP)';
        }
        $bills = [];
        foreach ($report['billing'] as $bill) {
            $cells = [$bill['recordId'], $bill['meterId'], $bill['version'], $bill['verifiedAt'], $bill['kwh'], $bill['billedDemandKw'], $bill['powerFactor']];
            if ($report['canViewCost']) {
                $cells[] = $bill['costPhp'];
            }
            $bills[] = $cells;
        }
        $add('verification', 'Data verification', $row ? 'Verified source records for this reporting month. IDs identify internal records; private account references and notes are excluded. A missing verification timestamp was not recorded.' : $report['period']['reason'], $columns, $bills);
        $add('scope', 'Report provenance & limitations', 'INTERNAL · authorized institutional use. Download preparation is audited; receipt or distribution is not certified.', ['Item', 'Detail'], [
            ['Reporting period', $report['month']], ['Dataset version', $report['dataset']['version'] ?? null],
            ['Dataset fingerprint', $report['dataset']['fingerprint'] ?? null],
            ...array_map(fn ($note) => ['Scope', $note], $report['limitations']),
            ...array_map(fn ($issue) => ['Data notice', $issue['message']], $report['issues']),
        ]);

        return $sections;
    }

    public static function display(mixed $value): string
    {
        return $value === null ? 'Unavailable' : (is_float($value) ? rtrim(rtrim(number_format($value, 6, '.', ','), '0'), '.') : (string) $value);
    }
}
