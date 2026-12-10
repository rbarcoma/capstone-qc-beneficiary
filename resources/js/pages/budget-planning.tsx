import { Head, router, usePage } from '@inertiajs/react';
import {
    Banknote,
    ChartNoAxesCombined,
    PhilippinePeso,
    Zap,
} from 'lucide-react';
import BudgetPlanningController from '@/actions/App/Http/Controllers/BudgetPlanningController';
import {
    formatMonth,
    InfoDialog,
    MetricCard,
} from '@/components/analytics-workspace';
import { EnergyFooter } from '@/components/energy-workspace';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { EnergyBuilding } from '@/types';

type Budget = {
    state: string;
    reason: string;
    latestVerifiedPeriod: string | null;
    rangeReason: string | null;
    forecast: {
        id: number;
        targetMonth: string;
        kwh: string;
        lowerKwh: string | null;
        upperKwh: string | null;
        issuedAt: string | null;
        trainingEndMonth: string;
        model: string;
        modelVersion: string;
        datasetVersion: number;
        datasetFingerprint: string;
    } | null;
    tariff: {
        id: number;
        version: number;
        rate: string;
        basis: 'energy_only' | 'blended_planning';
        source: string;
        includedCharges: string;
        excludedCharges: string;
        validFrom: string;
        validTo: string;
        authorizationReference: string;
        authorizedFrom: string;
        authorizedTo: string;
    } | null;
    estimatedCost: string | null;
    lowerCost: string | null;
    upperCost: string | null;
};

// Group original decimal strings without converting large monetary values to floats.
function decimal(value: string | null | undefined, unit = '') {
    if (value == null) return 'Unavailable';
    const [whole, fraction] = value.split('.');
    return `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${fraction ? `.${fraction}` : ''}${unit ? ` ${unit}` : ''}`;
}
function money(value: string | null | undefined) {
    return value == null ? 'Unavailable' : `₱${decimal(value)}`;
}

export default function BudgetPlanning() {
    const { buildings, selectedBuildingCode, budget } = usePage()
        .props as unknown as {
        buildings: EnergyBuilding[];
        selectedBuildingCode: string | null;
        budget: Budget | null;
    };
    const forecast = budget?.forecast;
    const tariff = budget?.tariff;
    return (
        <>
            <Head title="Budget Planning" />
            <div className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-7">
                <header>
                    <p className="text-[11px] font-bold tracking-[0.06em] text-primary uppercase">
                        QC Energy Intelligence • Workspace
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                        <h1 className="text-[29px] leading-9 font-semibold">
                            Budget Planning
                        </h1>
                        <InfoDialog
                            label="About this module"
                            title="About Budget Planning"
                            description="A read-only electricity cost estimate for the next eligible forecast month."
                        >
                            <p>
                                Uses the current issued Linear Regression
                                forecast and an explicitly authorized planning
                                tariff for the selected building.
                            </p>
                            <p>
                                The lower and upper estimates apply that same
                                tariff to the stored empirical kWh bounds. They
                                are not a calibrated confidence interval or a
                                guaranteed bill.
                            </p>
                            <p>
                                This view does not issue forecasts, approve
                                spending, or activate recommendations. Missing
                                or outdated inputs remain unavailable.
                            </p>
                        </InfoDialog>
                    </div>
                </header>
                <div className="flex flex-wrap items-end gap-4">
                    <div className="w-full space-y-1.5 sm:w-64">
                        <Label htmlFor="budget-building">Building</Label>
                        <Select
                            value={selectedBuildingCode ?? undefined}
                            disabled={buildings.length === 0}
                            onValueChange={(building) =>
                                router.get(
                                    BudgetPlanningController.index.url(),
                                    { building },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <SelectTrigger
                                id="budget-building"
                                className="w-full bg-card"
                            >
                                <SelectValue placeholder="No available buildings" />
                            </SelectTrigger>
                            <SelectContent>
                                {buildings.map((building) => (
                                    <SelectItem
                                        key={building.id}
                                        value={building.code}
                                    >
                                        {building.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-1.5">
                        <p className="text-sm font-medium">Forecast month</p>
                        <p className="text-sm text-muted-foreground">
                            {forecast
                                ? formatMonth(forecast.targetMonth)
                                : 'Unavailable'}
                        </p>
                    </div>
                    <div className="space-y-1.5">
                        <p className="text-sm font-medium">
                            Latest verified period
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {budget?.latestVerifiedPeriod
                                ? formatMonth(budget.latestVerifiedPeriod)
                                : 'No verified record'}
                        </p>
                    </div>
                </div>
                <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <MetricCard
                        title="Forecast Consumption"
                        value={decimal(forecast?.kwh, 'kWh')}
                        description="Current issued next-month forecast"
                        icon={Zap}
                    />
                    <MetricCard
                        title="Planning Tariff"
                        value={decimal(tariff?.rate, 'PHP/kWh')}
                        description={
                            tariff
                                ? tariff.basis === 'energy_only'
                                    ? 'Authorized energy-only rate'
                                    : 'Authorized blended planning rate'
                                : 'Requires explicit planning authorization'
                        }
                        icon={PhilippinePeso}
                    />
                    <MetricCard
                        title="Estimated Cost"
                        value={money(budget?.estimatedCost)}
                        description="Forecast kWh × authorized tariff"
                        icon={Banknote}
                    />
                    <Card className="min-w-0 rounded-xl shadow-none">
                        <CardContent className="flex flex-col gap-2 px-5 py-4">
                            <div className="flex items-center justify-between gap-3">
                                <h2 className="text-xs font-semibold text-muted-foreground">
                                    Estimated Cost Range
                                </h2>
                                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                                    <ChartNoAxesCombined
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                </span>
                            </div>
                            <dl className="space-y-1 text-sm">
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Lower estimate
                                    </dt>
                                    <dd className="font-semibold break-words">
                                        {money(budget?.lowerCost)}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs text-muted-foreground">
                                        Upper estimate
                                    </dt>
                                    <dd className="font-semibold break-words">
                                        {money(budget?.upperCost)}
                                    </dd>
                                </div>
                            </dl>
                            <p className="text-[11px] text-muted-foreground">
                                Stored empirical bounds × authorized tariff
                            </p>
                        </CardContent>
                    </Card>
                </div>
                {(!budget ||
                    budget.state !== 'available' ||
                    budget.rangeReason) && (
                    <div
                        role="status"
                        className="rounded-lg border border-border bg-secondary p-4 text-sm"
                    >
                        {!budget
                            ? 'No buildings are available for budget planning.'
                            : budget.state !== 'available'
                              ? budget.reason
                              : budget.rangeReason}
                    </div>
                )}
                <Card className="rounded-xl shadow-none">
                    <CardContent className="flex flex-wrap items-center justify-between gap-4 p-5">
                        <div className="min-w-0 flex-1 space-y-1">
                            <h2 className="text-[17px] font-semibold">
                                Estimate basis
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                Planning estimate only. Charge inclusions and
                                exclusions follow the authorized tariff; the
                                empirical range is not a confidence interval.
                            </p>
                        </div>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="outline" disabled={!budget}>
                                    View Details
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
                                <DialogHeader>
                                    <DialogTitle>
                                        Budget estimate details
                                    </DialogTitle>
                                    <DialogDescription>
                                        Sources for{' '}
                                        {buildings.find(
                                            (b) =>
                                                b.code === selectedBuildingCode,
                                        )?.name ?? 'the selected building'}
                                        {forecast
                                            ? ` · ${formatMonth(forecast.targetMonth)}`
                                            : ''}
                                        .
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="min-w-0 space-y-5 text-sm break-words">
                                    <section
                                        className="space-y-2"
                                        aria-labelledby="budget-tariff-title"
                                    >
                                        <h3
                                            id="budget-tariff-title"
                                            className="font-semibold text-primary"
                                        >
                                            Planning tariff
                                        </h3>
                                        {tariff ? (
                                            <dl className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                                                <dt>Version</dt>
                                                <dd>
                                                    #{tariff.id} · Version{' '}
                                                    {tariff.version}
                                                </dd>
                                                <dt>Source</dt>
                                                <dd>{tariff.source}</dd>
                                                <dt>Rate and basis</dt>
                                                <dd>
                                                    {decimal(
                                                        tariff.rate,
                                                        'PHP/kWh',
                                                    )}{' '}
                                                    ·{' '}
                                                    {tariff.basis ===
                                                    'energy_only'
                                                        ? 'Energy only'
                                                        : 'Blended planning'}
                                                </dd>
                                                <dt>Effective months</dt>
                                                <dd>
                                                    {formatMonth(
                                                        tariff.validFrom,
                                                    )}{' '}
                                                    –{' '}
                                                    {formatMonth(
                                                        tariff.validTo,
                                                    )}
                                                </dd>
                                                <dt>Included charges</dt>
                                                <dd>
                                                    {tariff.includedCharges}
                                                </dd>
                                                <dt>Excluded charges</dt>
                                                <dd>
                                                    {tariff.excludedCharges}
                                                </dd>
                                                <dt>Authorization</dt>
                                                <dd>
                                                    {
                                                        tariff.authorizationReference
                                                    }
                                                </dd>
                                                <dt>Authorized months</dt>
                                                <dd>
                                                    {formatMonth(
                                                        tariff.authorizedFrom,
                                                    )}{' '}
                                                    –{' '}
                                                    {formatMonth(
                                                        tariff.authorizedTo,
                                                    )}
                                                </dd>
                                            </dl>
                                        ) : (
                                            <p className="text-muted-foreground">
                                                {budget?.reason ??
                                                    'Unavailable'}
                                            </p>
                                        )}
                                    </section>
                                    <section
                                        className="space-y-2"
                                        aria-labelledby="budget-forecast-title"
                                    >
                                        <h3
                                            id="budget-forecast-title"
                                            className="font-semibold text-primary"
                                        >
                                            Forecast provenance
                                        </h3>
                                        {forecast ? (
                                            <dl className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-[140px_minmax(0,1fr)]">
                                                <dt>Recorded run</dt>
                                                <dd>
                                                    #{forecast.id} · Linear
                                                    Regression
                                                </dd>
                                                <dt>Model version</dt>
                                                <dd className="min-w-0 break-all">
                                                    {forecast.modelVersion}
                                                </dd>
                                                <dt>Issued at</dt>
                                                <dd>
                                                    {forecast.issuedAt ??
                                                        'Unavailable'}
                                                </dd>
                                                <dt>Training through</dt>
                                                <dd>
                                                    {formatMonth(
                                                        forecast.trainingEndMonth,
                                                    )}
                                                </dd>
                                                <dt>Dataset</dt>
                                                <dd>
                                                    Version{' '}
                                                    {forecast.datasetVersion}
                                                </dd>
                                                <dt>Source fingerprint</dt>
                                                <dd className="break-all">
                                                    {
                                                        forecast.datasetFingerprint
                                                    }
                                                </dd>
                                                <dt>Stored kWh bounds</dt>
                                                <dd>
                                                    {decimal(
                                                        forecast.lowerKwh,
                                                        'kWh',
                                                    )}{' '}
                                                    –{' '}
                                                    {decimal(
                                                        forecast.upperKwh,
                                                        'kWh',
                                                    )}
                                                </dd>
                                            </dl>
                                        ) : (
                                            <p className="text-muted-foreground">
                                                No current eligible issued
                                                forecast.
                                            </p>
                                        )}
                                    </section>
                                    <p className="text-muted-foreground">
                                        Each PHP estimate multiplies the
                                        original stored kWh value by the same
                                        authorized tariff and rounds half-up to
                                        centavos. No separate demand charges or
                                        other unapproved amounts are added.
                                    </p>
                                    {budget?.rangeReason && (
                                        <p>{budget.rangeReason}</p>
                                    )}
                                </div>
                                <DialogFooter>
                                    <DialogClose asChild>
                                        <Button variant="outline">Close</Button>
                                    </DialogClose>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </CardContent>
                </Card>
                <EnergyFooter />
            </div>
        </>
    );
}
