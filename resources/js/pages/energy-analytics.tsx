import { Head, router, usePage } from '@inertiajs/react';
import { Activity, Gauge, TrendingUp, Zap } from 'lucide-react';
import { useState } from 'react';
import AnalyticsController from '@/actions/App/Http/Controllers/AnalyticsController';
import {
    EnergyFilters,
    EnergyFooter,
    EnergyNotice,
    formatEnergy,
} from '@/components/energy-workspace';
import {
    InfoDialog,
    MetricCard,
    TablePager,
    formatMonth,
} from '@/components/analytics-workspace';
import {
    EnergyConsumptionChart,
    type IssuedEnergyForecast,
} from '@/components/energy-consumption-chart';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { AnalyticsData, EnergyBuilding } from '@/types';

export default function EnergyAnalytics() {
    const {
        buildings,
        selectedBuildingCode,
        analytics: data,
        forecast,
    } = usePage().props as unknown as {
        buildings: EnergyBuilding[];
        selectedBuildingCode: string | null;
        analytics: AnalyticsData | null;
        forecast: IssuedEnergyForecast | null;
    };
    const [search, setSearch] = useState('');
    const [year, setYear] = useState('all');
    const [coverage, setCoverage] = useState('all');
    const [applied, setApplied] = useState({
        search: '',
        year: 'all',
        coverage: 'all',
    });
    const [page, setPage] = useState(1);
    const rows = data?.rows ?? [];
    const total =
        rows.length > 0 ? rows.reduce((sum, row) => sum + row.kwh, 0) : null;
    const demands = rows
        .map((row) => row.billedDemandKw)
        .filter((value): value is number => value !== null);
    const years = [...new Set(rows.map((row) => row.month.slice(0, 4)))]
        .sort()
        .reverse();
    const filtered = [...rows]
        .reverse()
        .filter(
            (row) =>
                `${formatMonth(row.month)} ${formatMonth(row.month)}`
                    .toLowerCase()
                    .includes(applied.search) &&
                (applied.year === 'all' ||
                    row.month.startsWith(applied.year)) &&
                (applied.coverage === 'all' ||
                    row.weatherComplete === (applied.coverage === 'complete')),
        );
    const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(filtered.length / 10)),
    );
    const pageRows = filtered.slice((currentPage - 1) * 10, currentPage * 10);
    const reset = () => {
        setSearch('');
        setYear('all');
        setCoverage('all');
        setApplied({ search: '', year: 'all', coverage: 'all' });
        setPage(1);
    };
    return (
        <>
            <Head title="Energy Analytics" />
            <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-7">
                <header>
                    <p className="text-[11px] font-bold tracking-[0.06em] text-primary uppercase">
                        QC Energy Intelligence • Workspace
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                        <h1 className="text-[29px] leading-9 font-semibold">
                            Energy Analytics
                        </h1>
                        <InfoDialog
                            label="About this module"
                            title="About Energy Analytics"
                            description="Explore current verified building consumption, monthly changes, billed demand and available issued next-month forecasts. Select a building to review its source evidence and coverage."
                        />
                    </div>
                </header>
                <EnergyFilters
                    buildings={buildings}
                    selected={selectedBuildingCode}
                    latest={
                        data?.summary?.month
                            ? formatMonth(data.summary.month)
                            : null
                    }
                    onChange={(building) =>
                        router.get(AnalyticsController.index.url(), {
                            building,
                        })
                    }
                />
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        title="Total Energy Consumption"
                        value={
                            total === null
                                ? 'Unavailable'
                                : `${formatEnergy(total)} kWh`
                        }
                        description={
                            data?.dataset
                                ? `Dataset v${data.dataset.version} · ${rows.length} complete verified periods`
                                : 'Current processed dataset required.'
                        }
                        icon={Zap}
                    />
                    <MetricCard
                        title="Average Monthly Consumption"
                        value={
                            total === null
                                ? 'Unavailable'
                                : `${formatEnergy(total / rows.length)} kWh`
                        }
                        description="Mean consumption across complete verified periods."
                        icon={Activity}
                    />
                    <MetricCard
                        title="Month-over-Month Change"
                        value={
                            data?.summary?.momPercent == null
                                ? 'Unavailable'
                                : `${data.summary.momPercent > 0 ? '+' : ''}${formatEnergy(data.summary.momPercent)}%`
                        }
                        description="Latest versus exact previous calendar month."
                        icon={TrendingUp}
                    />
                    <MetricCard
                        title="Peak Billed Demand"
                        value={
                            demands.length
                                ? `${formatEnergy(Math.max(...demands))} kW`
                                : 'Unavailable'
                        }
                        description="Highest supplied single-meter billed demand."
                        icon={Gauge}
                    />
                </div>
                {rows.length === 0 && (
                    <EnergyNotice
                        title={
                            data?.stale
                                ? 'Dataset is out of date'
                                : 'No current verified building dataset'
                        }
                        warning
                    >
                        Upload and independently verify all required meter
                        records, then ask an Energy Manager to process the
                        building. Superseded data is not shown.
                    </EnergyNotice>
                )}
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Electricity Consumption &amp; Next-Month
                                Forecast
                            </CardTitle>
                            <InfoDialog
                                label="Chart and insight details"
                                title="Consumption chart and Insight Details"
                                description="Only complete verified building periods are actual values. Choose the last 6, 12 or 24 calendar months. Missing periods remain gaps."
                            >
                                <p>
                                    Last 6/12/24 Months selects a calendar
                                    window ending at the latest verified period.
                                    A valid issued next-month Linear Regression
                                    forecast appears as one dashed segment after
                                    the historical actuals.
                                </p>
                                <ul className="space-y-5 text-[12.5px]">
                                    <li>
                                        Year-over-year:{' '}
                                        {data?.summary?.yoyPercent == null
                                            ? 'Unavailable without a comparable prior-year period'
                                            : `${formatEnergy(data.summary.yoyPercent)}%`}
                                    </li>
                                    <li>
                                        Latest kWh/m²:{' '}
                                        {formatEnergy(data?.summary?.kwhPerM2)}{' '}
                                        (requires known positive floor area)
                                    </li>
                                    <li>
                                        Latest load factor:{' '}
                                        {formatEnergy(
                                            data?.summary?.loadFactor,
                                            6,
                                        )}{' '}
                                        (single meter, calendar-month basis)
                                    </li>
                                    {data?.canViewCost && (
                                        <li>
                                            Latest actual bill cost:{' '}
                                            {data.summary?.costPhp == null
                                                ? 'Not supplied for all meters'
                                                : `PHP ${formatEnergy(data.summary.costPhp, 2)}`}
                                        </li>
                                    )}
                                    <li>
                                        Complete weather:{' '}
                                        {data?.dataset
                                            ? `${data.dataset.weather_complete_count}/${rows.length} periods`
                                            : 'Unavailable'}
                                    </li>
                                </ul>
                            </InfoDialog>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <EnergyConsumptionChart
                            rows={rows}
                            forecast={forecast}
                        />
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Verified Monthly Evidence
                            </CardTitle>
                            <InfoDialog
                                label="About verified monthly evidence"
                                title="Verified actuals and predicted history are different"
                                description="This view shows verified actuals. Historical backtests belong to model evaluation and must remain distinct from the single next-month operational forecast. Missing costs, floor areas, weather and comparable periods remain unavailable rather than zero."
                            />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="mb-6 flex flex-wrap items-end gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setApplied({
                                    search: search.trim().toLowerCase(),
                                    year,
                                    coverage,
                                });
                                setPage(1);
                            }}
                        >
                            <div className="min-w-0 flex-[2_1_240px] space-y-1">
                                <Label htmlFor="energy-search">
                                    Search period
                                </Label>
                                <Input
                                    id="energy-search"
                                    value={search}
                                    maxLength={64}
                                    placeholder="e.g. October 2026"
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                            </div>
                            <div className="min-w-0 flex-[1_1_140px] space-y-1">
                                <Label htmlFor="energy-year">Year</Label>
                                <Select value={year} onValueChange={setYear}>
                                    <SelectTrigger
                                        id="energy-year"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All years
                                        </SelectItem>
                                        {years.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="min-w-0 flex-[1_1_180px] space-y-1">
                                <Label htmlFor="energy-weather">
                                    Weather coverage
                                </Label>
                                <Select
                                    value={coverage}
                                    onValueChange={setCoverage}
                                >
                                    <SelectTrigger
                                        id="energy-weather"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All coverage
                                        </SelectItem>
                                        <SelectItem value="complete">
                                            Complete
                                        </SelectItem>
                                        <SelectItem value="incomplete">
                                            Incomplete
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex gap-2">
                                <Button type="submit">Apply</Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={reset}
                                >
                                    Reset
                                </Button>
                            </div>
                        </form>
                        <Table aria-label="Verified monthly energy evidence">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Month',
                                        'Actual kWh',
                                        'MoM %',
                                        'YoY %',
                                        ...(data?.canViewCost
                                            ? ['Actual bill PHP']
                                            : []),
                                        'kWh/m²',
                                        'Load factor',
                                        'Weather',
                                    ].map((title) => (
                                        <TableHead
                                            key={title}
                                            className="bg-secondary text-[11px] text-primary"
                                        >
                                            {title}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pageRows.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={data?.canViewCost ? 8 : 7}
                                            className="py-5 text-xs text-muted-foreground"
                                        >
                                            {rows.length
                                                ? 'No verified periods match these filters. Adjust or reset the filters.'
                                                : 'No current verified dataset is available. Upload, verify and process the required meter records.'}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    pageRows.map((row) => (
                                        <TableRow key={row.month}>
                                            <TableCell className="text-xs">
                                                {formatMonth(row.month)}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {formatEnergy(row.kwh)}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {formatEnergy(row.momPercent)}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {formatEnergy(row.yoyPercent)}
                                            </TableCell>
                                            {data?.canViewCost && (
                                                <TableCell className="text-xs">
                                                    {formatEnergy(
                                                        row.costPhp,
                                                        2,
                                                    )}
                                                </TableCell>
                                            )}
                                            <TableCell className="text-xs">
                                                {formatEnergy(row.kwhPerM2)}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {formatEnergy(
                                                    row.loadFactor,
                                                    6,
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {row.weatherComplete
                                                    ? 'Complete'
                                                    : 'Missing values'}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                        <TablePager
                            label="Verified evidence pagination"
                            noun="periods"
                            total={filtered.length}
                            page={currentPage}
                            onPageChange={setPage}
                        />
                    </CardContent>
                </Card>
                <EnergyFooter />
            </div>
        </>
    );
}
