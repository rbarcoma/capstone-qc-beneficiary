<?php

namespace App\Services;

use Dompdf\Dompdf;
use Dompdf\Options;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class MonthlyReportRenderer
{
    /** @param array<string, mixed> $report */
    public function render(array $report, string $format): string
    {
        if ($format === 'pdf') {
            $pdf = new Dompdf(new Options(['isRemoteEnabled' => false, 'isPhpEnabled' => false, 'isJavascriptEnabled' => false,
                'chroot' => resource_path('views/reports'), 'defaultFont' => 'DejaVu Sans']));
            $pdf->loadHtml(view('reports.monthly', compact('report'))->render());
            $pdf->setPaper('A4');
            $pdf->render();

            return $pdf->output();
        }
        if ($format !== 'xlsx') {
            throw new \InvalidArgumentException('Unknown monthly report format.');
        }
        $book = new Spreadsheet;
        $book->getProperties()->setTitle('INTERNAL - Monthly Energy Report')->setSubject($report['building']['name'].' '.$report['month']);
        foreach ($report['sections'] as $index => $section) {
            $sheet = $index === 0 ? $book->getActiveSheet() : $book->createSheet();
            $sheet->setTitle(ucfirst($section['id']));
            $rows = [[$section['title']], ['Building', $report['building']['name']], ['Reporting period', $report['month']],
                ['Prepared at (UTC)', $report['generatedAt']], ['Availability / scope', $section['description']], $section['columns'], ...$section['rows']];
            foreach ($rows as $row => $cells) {
                foreach ($cells as $column => $value) {
                    $sheet->setCellValueExplicit([$column + 1, $row + 1], $value ?? 'Unavailable', is_int($value) || is_float($value) ? DataType::TYPE_NUMERIC : DataType::TYPE_STRING);
                }
            }
            $sheet->getStyle('1:1')->getFont()->setBold(true);
            $sheet->getStyle('6:6')->getFont()->setBold(true);
            $sheet->freezePane('A7');
            foreach (range(1, count($section['columns'])) as $column) {
                $sheet->getColumnDimensionByColumn($column)->setWidth($column === 1 ? 32 : 26);
            }
            $sheet->getStyle($sheet->calculateWorksheetDimension())->getAlignment()->setWrapText(true)->setVertical('top');
            $sheet->getHeaderFooter()->setOddHeader('&CINTERNAL - QC Energy DSS');
        }
        $stream = fopen('php://memory', 'w+b');
        if ($stream === false) {
            throw new \RuntimeException('Cannot allocate report buffer.');
        }
        try {
            (new Xlsx($book))->save($stream);
            rewind($stream);
            $bytes = stream_get_contents($stream);
            if ($bytes === false) {
                throw new \RuntimeException('Cannot read report buffer.');
            }

            return $bytes;
        } finally {
            fclose($stream);
            $book->disconnectWorksheets();
        }
    }
}
