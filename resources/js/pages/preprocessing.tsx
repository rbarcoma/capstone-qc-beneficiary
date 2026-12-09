import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    CircleCheck,
    CloudSun,
    Database,
    Info,
    TriangleAlert,
} from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import PreprocessingController from '@/actions/App/Http/Controllers/PreprocessingController';
import {
    EnergyFilters,
    EnergyFooter,
    formatEnergy,
} from '@/components/energy-workspace';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { PreprocessingData } from '@/types';

function formatPeriod(period: string) {
    return new Intl.DateTimeFormat('en-PH', {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    }).format(new Date(`${period.slice(0, 7)}-01T00:00:00Z`));
}

export default function Preprocessing() {
    const data = usePage().props as unknown as PreprocessingData;
    const selected = data.buildings.find(
        (building) => building.code === data.selectedBuildingCode,
    );
    const [info, setInfo] = useState<
        'about' | 'quality' | 'lineage' | 'weather' | null
    >(null);
    const [search, setSearch] = useState(data.weatherFilters.search);
    const [year, setYear] = useState(data.weatherFilters.year);
    const [coverage, setCoverage] = useState(data.weatherFilters.coverage);
    const [weatherOpen, setWeatherOpen] = useState(false);
    const build = useForm({ building_id: selected?.id ?? '' });
    const weather = useForm({
        start: data.lastCompletedMonth,
        end: data.lastCompletedMonth,
    });
    const weatherQuery = {
        ...(data.selectedBuildingCode
            ? { building: data.selectedBuildingCode }
            : {}),
        ...(data.versions.current_page > 1
            ? { versions_page: data.versions.current_page }
            : {}),
    };
    const applyWeatherFilters = () =>
        router.get(
            PreprocessingController.index.url(),
            {
                ...weatherQuery,
                ...(search.trim() ? { weather_search: search.trim() } : {}),
                ...(year ? { weather_year: year } : {}),
                ...(coverage !== 'all' ? { weather_coverage: coverage } : {}),
            },
            { preserveScroll: true },
        );
    const resetWeatherFilters = () => {
        setSearch('');
        setYear('');
        setCoverage('all');
        router.get(PreprocessingController.index.url(), weatherQuery, {
            preserveScroll: true,
        });
    };
    const summaries = [
        {
            title: 'Verified Periods',
            value: data.metrics.verified.toLocaleString(),
            icon: CircleCheck,
            description:
                'Complete verified months across all registered meters.',
        },
        {
            title: 'Processed Periods',
            value: data.metrics.processed.toLocaleString(),
            icon: Database,
            description:
                !data.currentDataset && data.versions.total > 0
                    ? 'Inputs changed. Reprocess verified data.'
                    : 'Periods in the current processed dataset.',
        },
        {
            title: 'Data Gaps',
            value: data.metrics.gaps.toLocaleString(),
            icon: TriangleAlert,
            description: 'Billing periods requiring data-quality review.',
        },
        {
            title: 'Weather Coverage',
            value:
                data.metrics.verified > 0
                    ? `${data.metrics.weatherComplete.toLocaleString()} / ${data.metrics.verified.toLocaleString()}`
                    : 'Not assessed',
            icon: CloudSun,
            description: 'Verified periods with complete source weather.',
        },
    ];
    return (
        <>
            <Head title="Preprocessing" />
            <div className="flex flex-1 flex-col gap-6 px-7 pt-6 pb-10">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.06em] text-[#2e61a1] uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold">
                                Preprocessing
                            </h1>
                            <ModuleInfoButton
                                label="About this module"
                                onClick={() => setInfo('about')}
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Button
                            variant="outline"
                            onClick={() => setWeatherOpen(true)}
                        >
                            Sync NASA POWER
                        </Button>
                        <Button
                            disabled={
                                !selected ||
                                data.metrics.verified === 0 ||
                                build.processing
                            }
                            onClick={() =>
                                build.post(
                                    PreprocessingController.build.url(),
                                    {
                                        preserveScroll: true,
                                        onSuccess: () =>
                                            toast.success(
                                                'Dataset inputs processed.',
                                            ),
                                    },
                                )
                            }
                        >
                            {build.processing
                                ? 'Processing…'
                                : 'Process verified data'}
                        </Button>
                    </div>
                </div>
                <EnergyFilters
                    buildings={data.buildings}
                    selected={data.selectedBuildingCode}
                    latest={
                        data.latestVerifiedPeriod
                            ? formatPeriod(data.latestVerifiedPeriod)
                            : null
                    }
                    onChange={(building) =>
                        router.get(PreprocessingController.index.url(), {
                            building,
                        })
                    }
                />
                {data.operationResult && (
                    <p
                        role="status"
                        className="rounded-lg bg-secondary p-4 text-sm"
                    >
                        {data.operationResult.message}
                    </p>
                )}
                {Object.entries(build.errors).map(([key, message]) => (
                    <InputError key={key} role="alert" message={message} />
                ))}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {summaries.map((summary) => (
                        <Card
                            key={summary.title}
                            className="rounded-[12px] border-border bg-card shadow-none"
                        >
                            <CardContent className="flex flex-col gap-2 px-5 py-4">
                                <div className="flex items-center justify-between gap-3">
                                    <h2 className="text-[12px] font-semibold text-muted-foreground">
                                        {summary.title}
                                    </h2>
                                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                                        <summary.icon
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </span>
                                </div>
                                <p className="text-[23px] leading-8 font-bold text-foreground">
                                    {summary.value}
                                </p>
                                <p className="text-[11px] text-muted-foreground">
                                    {summary.description}
                                </p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Monthly preprocessing
                            </CardTitle>
                            <ModuleInfoButton
                                label="Data-quality guidance"
                                onClick={() => setInfo('quality')}
                            />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <Table aria-label="Monthly preprocessing steps">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Step',
                                        'How the system handles it',
                                        'Status',
                                    ].map((title) => (
                                        <TableHead
                                            key={title}
                                            className="bg-secondary text-[11px] font-semibold text-primary"
                                        >
                                            {title}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {[
                                    [
                                        'Validate CSV schema',
                                        'Required fields, numeric limits and units at intake',
                                        'Available',
                                    ],
                                    [
                                        'Sort and deduplicate',
                                        'Unique meter/month; exact calendar order',
                                        'Available',
                                    ],
                                    [
                                        'Feature engineering',
                                        'Past-only Lag 1 / Lag 2 / prior trend / seasonality',
                                        data.currentDataset
                                            ? 'Processed'
                                            : 'Defined',
                                    ],
                                    [
                                        'Weather joining',
                                        'Raw values, units, missing-day flags and source snapshots',
                                        data.currentDataset
                                            ? `${data.currentDataset.weather_complete_count}/${data.currentDataset.rows_count} complete`
                                            : 'Awaiting dataset',
                                    ],
                                ].map(([step, description, status]) => (
                                    <TableRow key={step}>
                                        <TableCell className="text-xs">
                                            {step}
                                        </TableCell>
                                        <TableCell className="text-xs whitespace-normal">
                                            {description}
                                        </TableCell>
                                        <TableCell>
                                            <Badge className="bg-[#e9f6f1] text-[10px] text-[#1b6b59]">
                                                {status}
                                            </Badge>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <CardTitle className="text-[17px]">
                            Data Quality Issues
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <Table aria-label="Data quality issues">
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="bg-secondary text-xs text-primary">
                                        Period
                                    </TableHead>
                                    <TableHead className="bg-secondary text-xs text-primary">
                                        Issue
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.issues.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={2}
                                            className="py-5 text-xs text-muted-foreground"
                                        >
                                            {data.metrics.uploaded === 0
                                                ? 'No records available. Upload and verify data to populate this view.'
                                                : 'No current data-quality issues detected.'}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data.issues.map((issue, index) => (
                                        <TableRow
                                            key={`${issue.month}-${index}`}
                                        >
                                            <TableCell className="text-xs">
                                                {formatPeriod(issue.month)}
                                            </TableCell>
                                            <TableCell className="text-xs whitespace-normal">
                                                {issue.message}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Dataset versions
                            </CardTitle>
                            <ModuleInfoButton
                                label="Data lineage"
                                onClick={() => setInfo('lineage')}
                            />
                        </div>
                    </CardHeader>
                    <CardContent>
                        {data.versions.data.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                No dataset versions yet.
                            </p>
                        ) : (
                            <Table aria-label="Dataset versions">
                                <TableHeader>
                                    <TableRow>
                                        {[
                                            'Version',
                                            'Cutoff',
                                            'Periods',
                                            'Lineage',
                                        ].map((title) => (
                                            <TableHead key={title}>
                                                {title}
                                            </TableHead>
                                        ))}
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.versions.data.map((version) => (
                                        <TableRow key={version.id}>
                                            <TableCell>
                                                v{version.version}{' '}
                                                {version.current && (
                                                    <Badge variant="secondary">
                                                        Current
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {formatPeriod(version.cutoff)}
                                            </TableCell>
                                            <TableCell>
                                                {version.rows}
                                            </TableCell>
                                            <TableCell>
                                                <a
                                                    className="text-primary underline"
                                                    href={PreprocessingController.lineage.url(
                                                        version.id,
                                                    )}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    View lineage JSON
                                                </a>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                        <TablePagination
                            label="Dataset versions pagination"
                            records={data.versions}
                            noun="versions"
                        />
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                NASA POWER monthly weather
                            </CardTitle>
                            <ModuleInfoButton
                                label="About monthly weather"
                                onClick={() => setInfo('weather')}
                            />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="mb-6 flex flex-wrap items-end gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                applyWeatherFilters();
                            }}
                        >
                            <div className="min-w-0 flex-[2_1_240px] space-y-1">
                                <Label htmlFor="weather-search">
                                    Search weather period
                                </Label>
                                <Input
                                    id="weather-search"
                                    className="h-10"
                                    maxLength={64}
                                    placeholder="e.g. October 2026 or 2026-10"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                            </div>
                            <div className="min-w-0 flex-[1_1_140px] space-y-1">
                                <Label htmlFor="weather-year">Year</Label>
                                <Select
                                    value={year || 'all'}
                                    onValueChange={(value) =>
                                        setYear(value === 'all' ? '' : value)
                                    }
                                >
                                    <SelectTrigger
                                        id="weather-year"
                                        className="h-10 w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All years
                                        </SelectItem>
                                        {data.weatherYears.map((item) => (
                                            <SelectItem key={item} value={item}>
                                                {item}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="min-w-0 flex-[1_1_200px] space-y-1">
                                <Label htmlFor="weather-coverage">
                                    Coverage
                                </Label>
                                <Select
                                    value={coverage}
                                    onValueChange={setCoverage}
                                >
                                    <SelectTrigger
                                        id="weather-coverage"
                                        className="h-10 w-full"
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
                                <Button className="h-10" type="submit">
                                    Apply
                                </Button>
                                <Button
                                    className="h-10"
                                    type="button"
                                    variant="outline"
                                    onClick={resetWeatherFilters}
                                >
                                    Reset
                                </Button>
                            </div>
                        </form>
                        <Table aria-label="NASA POWER monthly weather">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Period',
                                        'Mean temperature (°C)',
                                        'Mean relative humidity (%)',
                                        'Mean daily rainfall (mm/day)',
                                        'Monthly rainfall total (mm)',
                                        'Mean daily solar energy (kWh/m²/day)',
                                        'Coverage / provenance',
                                    ].map((title) => (
                                        <TableHead
                                            key={title}
                                            className="bg-secondary text-[11px] whitespace-normal text-primary"
                                        >
                                            {title}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {data.weather.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={7}
                                            className="py-4 text-sm text-muted-foreground"
                                        >
                                            No weather records match the
                                            selected filters. Adjust or reset
                                            the filters, or sync NASA POWER if
                                            no records are available.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data.weather.data.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell className="text-xs">
                                                {formatPeriod(row.month)}
                                            </TableCell>
                                            {[
                                                'T2M',
                                                'RH2M',
                                                'PRECTOTCORR',
                                                'rainfall_total_mm',
                                                'ALLSKY_SFC_SW_DWN',
                                            ].map((parameter) => (
                                                <TableCell
                                                    key={parameter}
                                                    className="text-right text-xs tabular-nums"
                                                >
                                                    {formatEnergy(
                                                        row.values[parameter],
                                                        6,
                                                    )}
                                                </TableCell>
                                            ))}
                                            <TableCell className="text-xs">
                                                <Badge variant="secondary">
                                                    {row.complete
                                                        ? 'Complete'
                                                        : 'Incomplete'}
                                                </Badge>
                                                <details className="mt-1">
                                                    <summary className="cursor-pointer text-primary">
                                                        Source details
                                                    </summary>
                                                    <p className="max-w-sm whitespace-normal">
                                                        {
                                                            row.source.header
                                                                ?.api?.version
                                                        }{' '}
                                                        ·{' '}
                                                        {
                                                            row.source
                                                                .time_standard
                                                        }{' '}
                                                        ·{' '}
                                                        {
                                                            row.quality
                                                                .expected_days
                                                        }{' '}
                                                        expected days. Sources:{' '}
                                                        {row.source.header?.sources?.join(
                                                            ', ',
                                                        ) ?? 'See lineage'}
                                                        . Fetched{' '}
                                                        {new Date(
                                                            row.fetchedAt,
                                                        ).toLocaleString()}
                                                        .
                                                    </p>
                                                    {Object.entries(
                                                        row.quality
                                                            .missing_days ?? {},
                                                    )
                                                        .filter(
                                                            ([, days]) =>
                                                                days.length > 0,
                                                        )
                                                        .map(
                                                            ([
                                                                parameter,
                                                                days,
                                                            ]) => (
                                                                <p
                                                                    key={
                                                                        parameter
                                                                    }
                                                                >
                                                                    {parameter}:{' '}
                                                                    {
                                                                        days.length
                                                                    }{' '}
                                                                    missing/invalid
                                                                    days
                                                                </p>
                                                            ),
                                                        )}
                                                </details>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                        <TablePagination
                            label="Weather pagination"
                            records={data.weather}
                            noun="records"
                        />
                    </CardContent>
                </Card>
                <EnergyFooter />
            </div>
            <Dialog
                open={info !== null}
                onOpenChange={(open) => {
                    if (!open) setInfo(null);
                }}
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            {info === 'about'
                                ? 'About Preprocessing'
                                : info === 'quality'
                                  ? 'Data-quality guidance'
                                  : info === 'lineage'
                                    ? 'Data lineage'
                                    : 'NASA POWER monthly weather'}
                        </DialogTitle>
                        <DialogDescription>
                            {info === 'about'
                                ? 'Prepare verified monthly billing data and source weather for reproducible analytics and forecasting.'
                                : info === 'quality'
                                  ? 'Review the safeguards used by monthly preprocessing.'
                                  : info === 'lineage'
                                    ? 'Only complete verified building months enter a dataset. Every version keeps source record IDs/versions, observed and lagged NASA weather snapshots, units and hashes. A correction or source change invalidates current analytics until reprocessed. Source LST days are not relabeled as civil time.'
                                    : 'Means use every daily value; monthly totals are separately named. Missing parameters stay null. Shared coarse-grid City Hall reference, not on-site measurements.'}
                        </DialogDescription>
                    </DialogHeader>
                    {info === 'about' && (
                        <ul className="list-disc space-y-3 pl-5 text-sm text-foreground">
                            <li>
                                Select a building to review complete verified
                                periods, current processed periods, billing gaps
                                and source weather coverage.
                            </li>
                            <li>
                                Sync NASA POWER for completed months, then use
                                Process verified data to create or reuse a
                                versioned dataset. Processing requires verified
                                bills for every registered meter.
                            </li>
                            <li>
                                Features use past calendar months only. Bills
                                and weather are never silently filled. Changed
                                inputs require reprocessing before a dataset is
                                current.
                            </li>
                            <li>
                                Review Data Quality Issues, browse every dataset
                                version and open its retained lineage. Weather
                                is the shared City Hall reference; table filters
                                do not change datasets or summary values.
                            </li>
                        </ul>
                    )}
                    {info === 'quality' && (
                        <ul className="space-y-5 text-[12.5px]">
                            {[
                                'No future months in predictor lags',
                                'Never silently impute bills or weather',
                                'Keep outliers when verified bills confirm them',
                                'Require all registered meters; no invented operating windows',
                                'Do not sum non-coincident meter peaks',
                            ].map((text) => (
                                <li key={text} className="flex gap-2.5">
                                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#2e61a1]" />
                                    {text}
                                </li>
                            ))}
                        </ul>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setInfo(null)}>
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog open={weatherOpen} onOpenChange={setWeatherOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Sync NASA POWER</DialogTitle>
                        <DialogDescription>
                            Fetch the four approved parameters for completed
                            months. Raw daily values and missing-day flags are
                            retained; existing location/month rows are updated
                            without duplicates.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        id="weather-sync"
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            weather.post(
                                PreprocessingController.syncWeather.url(),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setWeatherOpen(false);
                                        toast.success(
                                            'NASA POWER weather synchronized.',
                                        );
                                    },
                                },
                            );
                        }}
                    >
                        <Label htmlFor="weather-start">First month</Label>
                        <Input
                            id="weather-start"
                            type="month"
                            min="1984-01"
                            max={data.lastCompletedMonth}
                            required
                            value={weather.data.start}
                            onChange={(event) =>
                                weather.setData('start', event.target.value)
                            }
                        />
                        <Label htmlFor="weather-end">Last month</Label>
                        <Input
                            id="weather-end"
                            type="month"
                            min="1984-01"
                            max={data.lastCompletedMonth}
                            required
                            value={weather.data.end}
                            onChange={(event) =>
                                weather.setData('end', event.target.value)
                            }
                        />
                        {Object.entries(weather.errors).map(
                            ([key, message]) => (
                                <InputError
                                    key={key}
                                    role="alert"
                                    message={message}
                                />
                            ),
                        )}
                    </form>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            disabled={weather.processing}
                            onClick={() => setWeatherOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="weather-sync"
                            disabled={weather.processing}
                        >
                            {weather.processing
                                ? 'Fetching source data…'
                                : 'Sync weather'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function ModuleInfoButton({
    label,
    onClick,
}: {
    label: string;
    onClick: () => void;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 shrink-0 rounded-full text-muted-foreground hover:text-primary"
                    aria-label={label}
                    onClick={onClick}
                >
                    <Info aria-hidden="true" className="size-4" />
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

function TablePagination({
    label,
    records,
    noun,
}: {
    label: string;
    records: {
        from: number | null;
        to: number | null;
        total: number;
        current_page: number;
        last_page: number;
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    noun: string;
}) {
    return (
        <nav
            aria-label={label}
            className="mt-5 flex flex-wrap items-center justify-between gap-3"
        >
            <p className="text-sm text-muted-foreground">
                Showing {records.from ?? 0}–{records.to ?? 0} of {records.total}{' '}
                {noun} · Page {records.current_page} of {records.last_page}
            </p>
            <div className="flex gap-2">
                {records.prev_page_url ? (
                    <Button asChild variant="outline">
                        <Link href={records.prev_page_url} preserveScroll>
                            Previous
                        </Link>
                    </Button>
                ) : (
                    <Button variant="outline" disabled>
                        Previous
                    </Button>
                )}
                {records.next_page_url ? (
                    <Button asChild variant="outline">
                        <Link href={records.next_page_url} preserveScroll>
                            Next
                        </Link>
                    </Button>
                ) : (
                    <Button variant="outline" disabled>
                        Next
                    </Button>
                )}
            </div>
        </nav>
    );
}
