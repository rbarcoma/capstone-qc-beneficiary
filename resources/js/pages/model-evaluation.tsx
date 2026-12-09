import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { CalendarCheck, Gauge, Sigma, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import ForecastController from '@/actions/App/Http/Controllers/ForecastController';
import {
    EnergyFilters,
    EnergyFooter,
    EnergyNotice,
    formatEnergy,
} from '@/components/energy-workspace';
import { ForecastMetrics, forecastState } from '@/components/forecast-evidence';
import InputError from '@/components/input-error';
import {
    InfoDialog,
    MetricCard,
    TablePager,
    formatMonth,
} from '@/components/analytics-workspace';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableHeader,
    TableHead,
    TableRow,
    TableBody,
    TableCell,
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { ForecastEvidence, ForecastPageData } from '@/types';

export default function ModelEvaluation() {
    const { buildings, selectedBuildingCode, data, operationResult } = usePage()
        .props as unknown as ForecastPageData;
    const [search, setSearch] = useState('');
    const [year, setYear] = useState('all');
    const [applied, setApplied] = useState({ search: '', year: 'all' });
    const [page, setPage] = useState(1);
    const reconcile = useForm({ building_id: '' });
    const selected = buildings.find(
        (building) => building.code === selectedBuildingCode,
    );
    const run = data?.evaluation;
    const metric = run?.sourceCurrent ? run.metrics?.linear_regression : null;
    const evidence = run?.sourceCurrent ? run.evidence : [];
    const years = [...new Set(evidence.map((row) => row.month.slice(0, 4)))]
        .sort()
        .reverse();
    const filtered = evidence.filter(
        (row) =>
            (applied.year === 'all' || row.month.startsWith(applied.year)) &&
            `${formatMonth(row.month)} ${row.month.slice(0, 7)}`
                .toLowerCase()
                .includes(applied.search),
    );
    const currentPage = Math.min(
        page,
        Math.max(1, Math.ceil(filtered.length / 10)),
    );
    const pageRows = filtered.slice((currentPage - 1) * 10, currentPage * 10);
    const reset = () => {
        setSearch('');
        setYear('all');
        setApplied({ search: '', year: 'all' });
        setPage(1);
    };
    return (
        <>
            <Head title="Model Evaluation" />
            <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-7">
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.06em] text-primary uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold">
                                Model Evaluation
                            </h1>
                            <InfoDialog
                                label="About this module"
                                title="About Model Evaluation"
                                description="Review stored evaluation evidence for a recorded forecast run, compare historical predictions with verified actuals and inspect reconciled target errors."
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        {' '}
                        <Button asChild variant="outline">
                            <Link
                                href={ForecastController.index({
                                    query: {
                                        building: selectedBuildingCode,
                                    },
                                })}
                            >
                                Forecasting
                            </Link>
                        </Button>
                        {data?.canRun && (
                            <Button
                                variant="outline"
                                disabled={
                                    !selected ||
                                    !data.history.length ||
                                    reconcile.processing
                                }
                                onClick={() => {
                                    reconcile.transform(() => ({
                                        building_id: selected?.id,
                                    }));
                                    reconcile.post(
                                        ForecastController.reconcile.url(),
                                        { preserveScroll: true },
                                    );
                                }}
                            >
                                Reconcile actuals
                            </Button>
                        )}
                    </div>
                </header>
                <EnergyFilters
                    buildings={buildings}
                    selected={selectedBuildingCode}
                    latest={
                        data?.latestVerifiedPeriod
                            ? formatMonth(data.latestVerifiedPeriod)
                            : null
                    }
                    onChange={(building) =>
                        router.get(ForecastController.evaluation.url(), {
                            building,
                        })
                    }
                />
                {operationResult && (
                    <p
                        role="status"
                        className="rounded-lg bg-secondary p-4 text-sm"
                    >
                        {operationResult.message}
                    </p>
                )}
                {Object.entries(reconcile.errors).map(([key, message]) => (
                    <InputError key={key} role="alert" message={message} />
                ))}
                {!!data?.history.length && (
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="evaluation-run"
                            className="text-xs text-muted-foreground uppercase"
                        >
                            Recorded run
                        </Label>
                        <Select
                            value={run ? String(run.id) : undefined}
                            onValueChange={(id) =>
                                router.get(
                                    ForecastController.evaluation.url(),
                                    { building: selectedBuildingCode, run: id },
                                )
                            }
                        >
                            <SelectTrigger
                                id="evaluation-run"
                                className="w-full max-w-lg bg-card"
                            >
                                <SelectValue placeholder="Select a recorded run" />
                            </SelectTrigger>
                            <SelectContent>
                                {data.history.map((item) => (
                                    <SelectItem
                                        key={item.id}
                                        value={String(item.id)}
                                    >
                                        #{item.id} ·{' '}
                                        {item.targetMonth.slice(0, 7)} ·{' '}
                                        {forecastState(item.state)}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        title="Evaluated Periods"
                        value={metric?.test_months ?? 'Unavailable'}
                        description="Stored Linear Regression held-out periods."
                        icon={CalendarCheck}
                    />
                    <MetricCard
                        title="MAE"
                        value={
                            metric
                                ? `${formatEnergy(metric.mae)} kWh`
                                : 'Unavailable'
                        }
                        description="Mean absolute error across evaluated periods."
                        icon={Gauge}
                    />
                    <MetricCard
                        title="RMSE"
                        value={
                            metric
                                ? `${formatEnergy(metric.rmse)} kWh`
                                : 'Unavailable'
                        }
                        description="Root mean squared error across evaluated periods."
                        icon={Sigma}
                    />
                    <MetricCard
                        title="R² Score"
                        value={
                            !metric
                                ? 'Unavailable'
                                : metric.r2 === null
                                  ? 'Undefined'
                                  : formatEnergy(metric.r2, 6)
                        }
                        description="Stored held-out fit, including negative scores."
                        icon={TrendingUp}
                    />
                </div>
                <EnergyNotice
                    title={
                        run
                            ? forecastState(run.state)
                            : 'Evaluation unavailable'
                    }
                    warning
                >
                    {run?.validationLabel ??
                        'Select a recorded run with valid stored evaluation evidence.'}
                </EnergyNotice>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Model Performance Comparison
                            </CardTitle>
                            <InfoDialog
                                label="Evaluation methodology"
                                title="Evaluation methodology"
                                description="Stored walk-forward evaluation on identical historical periods for both methods."
                            >
                                <p>
                                    The technical guard requires 16 contiguous
                                    complete observations, with 3 warm-up
                                    observations, at least 10 training rows and
                                    3 held-out months. The 8 predictors use past
                                    calendar data only. Scaling fits each past
                                    training window.
                                </p>
                                <p>
                                    Linear Regression remains primary. The
                                    previous-three-month mean is the reference
                                    baseline. Model selection is not automatic.
                                    No additional model or calibrated confidence
                                    claim is inferred from evaluation evidence.
                                </p>
                                <p>
                                    MAE and RMSE use kWh. Negative R² is
                                    possible. Constant-target R² is undefined.
                                    Undefined R² is not zero or a perfect score.
                                </p>
                            </InfoDialog>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <ForecastMetrics run={run} showGuidance={false} />
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <CardTitle className="text-[17px]">
                            Actual vs Predicted Consumption
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <EvaluationChart evidence={evidence} />
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <CardTitle className="text-[17px]">
                            Actual vs predicted historical evidence
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="mb-6 flex flex-wrap items-end gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                setApplied({
                                    search: search.trim().toLowerCase(),
                                    year,
                                });
                                setPage(1);
                            }}
                        >
                            <div className="min-w-0 flex-[2_1_240px] space-y-1">
                                <Label htmlFor="evaluation-search">
                                    Search period
                                </Label>
                                <Input
                                    id="evaluation-search"
                                    value={search}
                                    placeholder="e.g. October 2026"
                                    maxLength={64}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                            </div>
                            <div className="min-w-0 flex-[1_1_140px] space-y-1">
                                <Label htmlFor="evaluation-year">Year</Label>
                                <Select value={year} onValueChange={setYear}>
                                    <SelectTrigger
                                        id="evaluation-year"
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
                        <Table aria-label="Walk-forward forecast evidence">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Month',
                                        'Verified actual kWh',
                                        'Linear predicted kWh',
                                        'Baseline kWh',
                                        'Training ends',
                                        'Training rows',
                                    ].map((title) => (
                                        <TableHead
                                            key={title}
                                            className="bg-secondary text-xs text-primary"
                                        >
                                            {title}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pageRows.length ? (
                                    pageRows.map((row) => (
                                        <TableRow key={row.month}>
                                            <TableCell>
                                                {formatMonth(row.month)}
                                            </TableCell>
                                            <TableCell>
                                                {formatEnergy(row.actual_kwh)}
                                            </TableCell>
                                            <TableCell>
                                                {formatEnergy(row.linear_kwh)}
                                            </TableCell>
                                            <TableCell>
                                                {formatEnergy(row.baseline_kwh)}
                                            </TableCell>
                                            <TableCell>
                                                {formatMonth(
                                                    row.train_end_month,
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                {row.training_rows}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                ) : (
                                    <TableRow>
                                        <TableCell
                                            colSpan={6}
                                            className="py-5 whitespace-normal text-muted-foreground"
                                        >
                                            {evidence.length
                                                ? 'No periods match these filters. Reset the filters to see all evidence.'
                                                : 'No valid stored evaluation evidence is available for this run.'}
                                        </TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                        <TablePager
                            label="Historical evidence pagination"
                            noun="periods"
                            total={filtered.length}
                            page={currentPage}
                            onPageChange={setPage}
                        />
                    </CardContent>
                </Card>
                <Card className="rounded-[13px] shadow-none">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px]">
                                Realized Target Error
                            </CardTitle>
                            <InfoDialog
                                label="About realized target error"
                                title="Realized target error"
                                description="These realized errors are separate from training/backtest metrics. Partial, corrected or source-superseded actuals are excluded until reconciled/reverified; prior values remain in audit history."
                            />
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        {run?.actual.valid ? (
                            <>
                                <p>
                                    Target {run.targetMonth.slice(0, 7)} actual:{' '}
                                    {formatEnergy(run.actual.kwh)} kWh.
                                </p>
                                <p>
                                    Absolute error:{' '}
                                    {formatEnergy(run.actual.absoluteError)}{' '}
                                    kWh. Percentage error:{' '}
                                    {run.actual.percentageError === null
                                        ? 'Undefined for zero actual'
                                        : `${formatEnergy(run.actual.percentageError)}%`}
                                    .
                                </p>
                            </>
                        ) : (
                            <p className="text-muted-foreground">
                                {run
                                    ? run.actual.reason.replaceAll('_', ' ')
                                    : 'No recorded run/verified target actual available.'}
                                .
                            </p>
                        )}
                    </CardContent>
                </Card>
                <EnergyFooter />
            </div>
        </>
    );
}

function EvaluationChart({ evidence }: { evidence: ForecastEvidence[] }) {
    if (!evidence.length)
        return (
            <p className="text-sm text-muted-foreground">
                No valid stored historical predictions are available to chart.
            </p>
        );
    const maximum = Math.max(
        1,
        ...evidence.flatMap((row) => [
            row.actual_kwh,
            row.linear_kwh,
            row.baseline_kwh,
        ]),
    );
    const minimum = Math.min(
        0,
        ...evidence.flatMap((row) => [
            row.actual_kwh,
            row.linear_kwh,
            row.baseline_kwh,
        ]),
    );
    const x = (index: number) =>
        70 + (index * 660) / Math.max(1, evidence.length - 1);
    const y = (value: number) =>
        240 - ((value - minimum) * 205) / (maximum - minimum);
    const series = [
        {
            key: 'actual_kwh',
            label: 'Verified actual',
            color: 'var(--primary)',
        },
        {
            key: 'linear_kwh',
            label: 'Linear Regression',
            color: 'var(--chart-2)',
        },
        {
            key: 'baseline_kwh',
            label: 'Previous-three-month mean',
            color: 'var(--chart-3)',
        },
    ] as const;
    return (
        <figure className="min-w-0">
            <figcaption className="mb-3 flex flex-wrap gap-4 text-xs">
                {series.map((item) => (
                    <span key={item.key} className="flex items-center gap-2">
                        <span
                            className="h-0.5 w-5"
                            style={{ backgroundColor: item.color }}
                        />
                        {item.label}
                    </span>
                ))}
            </figcaption>
            <svg
                viewBox="0 0 780 290"
                className="h-auto w-full"
                role="img"
                aria-label={`Stored held-out consumption in kWh. ${evidence.map((row) => `${formatMonth(row.month)}, actual ${row.actual_kwh}, Linear ${row.linear_kwh}, baseline ${row.baseline_kwh}`).join('. ')}`}
            >
                <text x="10" y="18" fontSize="12" fill="currentColor">
                    kWh
                </text>
                {[0, 0.5, 1].map((t) => (
                    <g key={t}>
                        <line
                            x1="70"
                            x2="730"
                            y1={35 + 205 * t}
                            y2={35 + 205 * t}
                            stroke="var(--border)"
                        />
                        <text
                            x="64"
                            y={39 + 205 * t}
                            textAnchor="end"
                            fontSize="11"
                            fill="currentColor"
                        >
                            {formatEnergy(maximum - t * (maximum - minimum))}
                        </text>
                    </g>
                ))}
                {series.map((item) => (
                    <g key={item.key}>
                        <polyline
                            fill="none"
                            stroke={item.color}
                            strokeWidth="2"
                            strokeDasharray={
                                item.key === 'baseline_kwh' ? '6 4' : undefined
                            }
                            points={evidence
                                .map(
                                    (row, index) =>
                                        `${x(index)},${y(row[item.key])}`,
                                )
                                .join(' ')}
                        />
                        {evidence.map((row, index) => (
                            <circle
                                key={row.month}
                                cx={x(index)}
                                cy={y(row[item.key])}
                                r="3"
                                fill={item.color}
                            >
                                <title>
                                    {formatMonth(row.month)} {item.label}{' '}
                                    {formatEnergy(row[item.key])} kWh
                                </title>
                            </circle>
                        ))}
                    </g>
                ))}
                {evidence.map((row, index) =>
                    index === 0 || index === evidence.length - 1 ? (
                        <text
                            key={row.month}
                            x={x(index)}
                            y="268"
                            textAnchor={index === 0 ? 'start' : 'end'}
                            fontSize="11"
                            fill="currentColor"
                        >
                            {formatMonth(row.month)}
                        </text>
                    ) : null,
                )}
            </svg>
        </figure>
    );
}
