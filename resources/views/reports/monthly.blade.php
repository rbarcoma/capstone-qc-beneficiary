<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Monthly energy report — INTERNAL</title>
<style>
@page { margin: 32px; }
body { font-family: "DejaVu Sans", sans-serif; font-size: 9px; line-height: 1.45; color: #1c2b40; }
h1 { font-size: 20px; color: #173a7a; margin-bottom: 5px; }
h2 { font-size: 13px; color: #173a7a; margin-top: 20px; page-break-after: avoid; }
p { margin: 5px 0 9px; } .muted { color: #526580; } .internal { color: #173a7a; font-weight: bold; }
table { width: 100%; border-collapse: collapse; table-layout: fixed; }
th, td { text-align: left; vertical-align: top; border-bottom: 1px solid #dfe6f0; padding: 5px; overflow-wrap: break-word; word-wrap: break-word; }
td { white-space: pre-wrap; }
th { background: #eff4fb; font-size: 8px; } thead { display: table-header-group; }
.notice { padding: 8px; background: #eff4fb; }
</style></head>
<body>
<p class="internal">INTERNAL · QUEZON CITY HALL ENERGY DSS</p>
<h1>{{ \Illuminate\Support\Carbon::parse($report['month'])->format('F Y') }} energy report</h1>
<p><strong>{{ $report['building']['name'] }}</strong> · {{ $report['building']['code'] }}<br>Prepared at (UTC): {{ $report['generatedAt'] }}</p>
<p class="notice">Prepared from currently verified records. This report is not an immutable month-end archive. Historical evidence retains its original source run; missing information remains unavailable.</p>
@foreach($report['sections'] as $section)
<h2>{{ $section['title'] }}</h2>
<p class="muted">{{ $section['description'] }}</p>
@if(count($section['rows']))
@if($section['id'] === 'recommendations')
@foreach($section['rows'] as $row)
@foreach($row as $index => $cell)<p><strong>{{ $section['columns'][$index] }}:</strong> {{ \App\Services\MonthlyReportContent::display($cell) }}</p>@endforeach
@endforeach
@else
<table><thead><tr>@foreach($section['columns'] as $column)<th>{{ $column }}</th>@endforeach</tr></thead><tbody>
@foreach($section['rows'] as $row)<tr>@foreach($row as $cell)<td>{{ preg_replace('/(\S{32})(?=\S)/u', "$1\n", \App\Services\MonthlyReportContent::display($cell)) }}</td>@endforeach</tr>@endforeach
</tbody></table>
@endif
@endif
@endforeach
<p class="internal">INTERNAL · authorized institutional use only.</p>
</body></html>
