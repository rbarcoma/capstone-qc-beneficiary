import { Head, router, usePage } from '@inertiajs/react';
import { Building2, Receipt, TrendingUp, Zap } from 'lucide-react';
import { useState } from 'react';
import AnalyticsController from '@/actions/App/Http/Controllers/AnalyticsController';
import {
    InfoDialog,
    MetricCard,
    TablePager,
    formatMonth,
} from '@/components/analytics-workspace';
import {
    EnergyFooter,
    EnergyNotice,
    formatEnergy,
} from '@/components/energy-workspace';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';

type ComparisonRow = {
    id: number;
    name: string;
    kwh: number | null;
    costPhp: number | null;
    kwhPerM2: number | null;
    loadFactor: number | null;
    latestMonth: string | null;
    stale: boolean;
    datasetVersion: number | null;
    kwhRank: number | null;
    costPhpRank: number | null;
    kwhPerM2Rank: number | null;
};

type ComparisonData = {
    rows: ComparisonRow[];
    periods: string[];
    selectedPeriod: string | null;
    portfolioKwh: number | null;
    portfolioCostPhp: number | null;
    floorAreaCount: number;
    canViewCost: boolean;
};

const currency = new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
});
const defaultFilters = { name: '', dataset: 'all', intensity: 'all' };

function ranked(value: number | null, rank: number | null, money = false) {
    if (value === null) return 'Unavailable';
    return (
        <>
            {money ? currency.format(value) : formatEnergy(value)}
            {rank !== null && (
                <span className="block text-[10px] text-muted-foreground">
                    Rank {rank} (high → low)
                </span>
            )}
        </>
    );
}

export default function BuildingComparison() {
    const {
        rows,
        periods,
        selectedPeriod,
        portfolioKwh,
        portfolioCostPhp,
        floorAreaCount,
        canViewCost,
    } = usePage().props as unknown as ComparisonData;
    const [draft, setDraft] = useState(defaultFilters);
    const [applied, setApplied] = useState(defaultFilters);
    const [page, setPage] = useState(1);
    const filtered = rows.filter((row) => {
        const dataset = row.stale
            ? 'stale'
            : row.datasetVersion === null
              ? 'missing'
              : 'current';
        return (
            row.name.toLocaleLowerCase().includes(applied.name) &&
            (applied.dataset === 'all' || applied.dataset === dataset) &&
            (applied.intensity === 'all' ||
                (applied.intensity === 'available') === (row.kwhPerM2 !== null))
        );
    });
    const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(filtered.length / 10)),
    );
    const pageRows = filtered.slice((currentPage - 1) * 10, currentPage * 10);
    const comparable =
        portfolioKwh === null
            ? []
            : rows
                  .filter(
                      (row): row is ComparisonRow & { kwh: number } =>
                          row.kwh !== null,
                  )
                  .sort(
                      (left, right) =>
                          right.kwh - left.kwh ||
                          left.name.localeCompare(right.name),
                  );
    const highest = comparable[0]?.kwh ?? null;
    const leaders = comparable.filter((row) => row.kwhRank === 1);
    const staleNames = rows.filter((row) => row.stale).map((row) => row.name);
    const missingNames = rows
        .filter((row) => !row.stale && row.datasetVersion === null)
        .map((row) => row.name);
    const emptyScope = rows.length === 0;
    const reset = () => {
        setDraft(defaultFilters);
        setApplied(defaultFilters);
        setPage(1);
    };
    let costValue = 'Unavailable';
    let costDescription = 'Actual bill costs across the selected period.';
    if (!canViewCost && !emptyScope) {
        costValue = 'Restricted';
        costDescription = 'Bill costs are restricted for your role.';
    } else if (portfolioCostPhp !== null) {
        costValue = currency.format(portfolioCostPhp);
    } else if (selectedPeriod) {
        costDescription = 'Bill costs are missing for one or more buildings.';
    }

    return (
        <>
            <Head title="Building Comparison" />
            <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-7">
                <header>
                    <p className="text-[11px] font-bold tracking-[0.06em] text-primary uppercase">
                        QC Energy Intelligence • Workspace
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                        <h1 className="text-[29px] leading-9 font-semibold">
                            Building Comparison
                        </h1>
                        <InfoDialog
                            label="About this module"
                            title="About Building Comparison"
                            description="Compare electricity consumption, actual bill costs and intensity across the buildings you can access. Choose a common verified period to see totals and rankings from current datasets."
                        />
                    </div>
                </header>
                <div className="space-y-1.5">
                    <Label
                        htmlFor="comparison-period"
                        className="text-xs text-muted-foreground uppercase"
                    >
                        Common verified period
                    </Label>
                    <Select
                        disabled={periods.length === 0}
                        value={selectedPeriod ?? undefined}
                        onValueChange={(period) =>
                            router.get(AnalyticsController.comparison.url(), {
                                period,
                            })
                        }
                    >
                        <SelectTrigger
                            id="comparison-period"
                            className="w-full max-w-[241px] bg-card"
                        >
                            <SelectValue placeholder="No comparable period" />
                        </SelectTrigger>
                        <SelectContent>
                            {periods.map((period) => (
                                <SelectItem key={period} value={period}>
                                    {formatMonth(period)}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        title="Total Buildings"
                        value={rows.length}
                        description="Registered buildings within your access."
                        icon={Building2}
                    />
                    <MetricCard
                        title="Combined Consumption"
                        value={
                            portfolioKwh === null
                                ? 'Unavailable'
                                : `${formatEnergy(portfolioKwh)} kWh`
                        }
                        description="Total electricity use for the common period."
                        icon={Zap}
                    />
                    <MetricCard
                        title="Highest Consumption"
                        value={
                            highest === null
                                ? 'Unavailable'
                                : `${formatEnergy(highest)} kWh`
                        }
                        description={
                            leaders.length
                                ? leaders.map((row) => row.name).join(' · ')
                                : 'Highest building use for the common period.'
                        }
                        icon={TrendingUp}
                    />
                    <MetricCard
                        title="Combined Bill Cost"
                        value={costValue}
                        description={costDescription}
                        icon={Receipt}
                    />
                </div>
                {(staleNames.length > 0 || missingNames.length > 0) && (
                    <EnergyNotice title="Dataset availability" warning>
                        {staleNames.length > 0 && (
                            <p>
                                Reprocessing required for{' '}
                                {staleNames.join(', ')}.
                            </p>
                        )}
                        {missingNames.length > 0 && (
                            <p>
                                No processed dataset for{' '}
                                {missingNames.join(', ')}.
                            </p>
                        )}
                    </EnergyNotice>
                )}
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <CardTitle className="text-[17px]">
                            Consumption by building
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        {comparable.length === 0 ? (
                            <p className="text-sm text-muted-foreground">
                                {emptyScope
                                    ? 'No buildings are available within your access.'
                                    : 'No common verified period is available across all buildings. Consumption comparisons require complete current data for the same month.'}
                            </p>
                        ) : (
                            <figure
                                aria-label={`Building consumption in kilowatt-hours for ${formatMonth(selectedPeriod!)}`}
                            >
                                <figcaption className="mb-4 text-sm text-muted-foreground">
                                    {formatMonth(selectedPeriod!)} · kWh
                                </figcaption>
                                <ul className="space-y-3">
                                    {comparable.map((row) => (
                                        <li
                                            key={row.id}
                                            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(8rem,1fr)_minmax(0,3fr)_auto]"
                                        >
                                            <span className="min-w-0 text-sm font-medium wrap-anywhere">
                                                {row.name}
                                            </span>
                                            <div
                                                aria-hidden="true"
                                                className="col-span-2 row-start-2 h-3 rounded-sm bg-secondary sm:col-span-1 sm:col-start-2 sm:row-start-1"
                                            >
                                                <div
                                                    className="h-full rounded-sm bg-primary"
                                                    style={{
                                                        width: `${highest ? (row.kwh / highest) * 100 : 0}%`,
                                                    }}
                                                />
                                            </div>
                                            <span className="text-right text-sm tabular-nums">
                                                {formatEnergy(row.kwh)} kWh
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </figure>
                        )}
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Building-level comparison
                            </CardTitle>
                            <InfoDialog
                                label="Comparison rules"
                                title="Building comparison rules"
                                description="Use buildings with comparable functions and operating schedules to interpret the rankings."
                            >
                                <ul className="list-disc space-y-3 pl-5 text-sm">
                                    <li>
                                        Every building needs a current processed
                                        dataset with verified bills for all
                                        registered meters in the selected month.
                                        Combined consumption requires complete
                                        coverage across your buildings.
                                    </li>
                                    <li>
                                        Ranks run from highest to lowest. Equal
                                        values share a rank. Usage ranks
                                        describe consumption and do not measure
                                        building efficiency. Unknown intensity
                                        and cost values have no rank.
                                    </li>
                                    <li>
                                        Intensity requires a positive floor
                                        area. {floorAreaCount} of {rows.length}{' '}
                                        authorized buildings have a recorded
                                        floor area.
                                    </li>
                                    <li>
                                        Combined bill cost requires actual bill
                                        costs for all compared buildings. There
                                        is no approved tariff for estimating
                                        missing costs.
                                    </li>
                                    <li>
                                        Load factor requires a known billed
                                        demand. The coincident peak for a
                                        building with multiple meters is
                                        unknown.
                                    </li>
                                </ul>
                            </InfoDialog>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="mb-6 flex flex-wrap items-end gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setApplied({
                                    ...draft,
                                    name: draft.name.trim().toLocaleLowerCase(),
                                });
                                setPage(1);
                            }}
                        >
                            <div className="min-w-0 flex-[2_1_230px] space-y-1">
                                <Label htmlFor="comparison-name">
                                    Search building name
                                </Label>
                                <Input
                                    id="comparison-name"
                                    type="search"
                                    value={draft.name}
                                    onChange={(event) =>
                                        setDraft({
                                            ...draft,
                                            name: event.target.value,
                                        })
                                    }
                                />
                            </div>
                            <div className="min-w-0 flex-[1_1_170px] space-y-1">
                                <Label htmlFor="comparison-dataset">
                                    Dataset status
                                </Label>
                                <Select
                                    value={draft.dataset}
                                    onValueChange={(dataset) =>
                                        setDraft({ ...draft, dataset })
                                    }
                                >
                                    <SelectTrigger
                                        id="comparison-dataset"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All statuses
                                        </SelectItem>
                                        <SelectItem value="current">
                                            Current
                                        </SelectItem>
                                        <SelectItem value="stale">
                                            Reprocessing required
                                        </SelectItem>
                                        <SelectItem value="missing">
                                            No dataset
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="min-w-0 flex-[1_1_140px] space-y-1">
                                <Label htmlFor="comparison-intensity">
                                    Intensity
                                </Label>
                                <Select
                                    value={draft.intensity}
                                    onValueChange={(intensity) =>
                                        setDraft({ ...draft, intensity })
                                    }
                                >
                                    <SelectTrigger
                                        id="comparison-intensity"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All buildings
                                        </SelectItem>
                                        <SelectItem value="available">
                                            Available
                                        </SelectItem>
                                        <SelectItem value="unavailable">
                                            Unavailable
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
                        <Table aria-label="Common-period building comparison">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Building',
                                        'Total kWh',
                                        ...(canViewCost
                                            ? ['Actual bill cost']
                                            : []),
                                        'kWh/m²',
                                        'Load factor',
                                        'Latest month',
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
                                            colSpan={canViewCost ? 6 : 5}
                                            className="py-5 text-sm whitespace-normal text-muted-foreground"
                                        >
                                            {emptyScope
                                                ? 'No assigned buildings available.'
                                                : 'No buildings match these filters. Reset the filters to see all buildings.'}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    pageRows.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell className="text-xs">
                                                {row.name}
                                                {row.stale && (
                                                    <span className="block text-muted-foreground">
                                                        Reprocessing required
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {ranked(row.kwh, row.kwhRank)}
                                            </TableCell>
                                            {canViewCost && (
                                                <TableCell className="text-xs">
                                                    {ranked(
                                                        row.costPhp,
                                                        row.costPhpRank,
                                                        true,
                                                    )}
                                                </TableCell>
                                            )}
                                            <TableCell className="text-xs">
                                                {ranked(
                                                    row.kwhPerM2,
                                                    row.kwhPerM2Rank,
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {formatEnergy(
                                                    row.loadFactor,
                                                    6,
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {row.latestMonth
                                                    ? formatMonth(
                                                          row.latestMonth,
                                                      )
                                                    : '—'}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                        <TablePager
                            label="Building comparison pagination"
                            noun="buildings"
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
