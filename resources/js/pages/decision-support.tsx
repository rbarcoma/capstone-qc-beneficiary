import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Zap, Gauge, TrendingUp, ShieldCheck, Receipt } from 'lucide-react';
import {
    InfoDialog,
    MetricCard,
    TablePager,
    formatMonth,
} from '@/components/analytics-workspace';
import { toast } from 'sonner';
import ActionTrackerController from '@/actions/App/Http/Controllers/ActionTrackerController';
import DecisionSupportController from '@/actions/App/Http/Controllers/DecisionSupportController';
import SolarScenarioController from '@/actions/App/Http/Controllers/SolarScenarioController';
import BillingEvidenceController from '@/actions/App/Http/Controllers/BillingEvidenceController';
import DssConfigurationController from '@/actions/App/Http/Controllers/DssConfigurationController';
import ConservationCatalogue from '@/components/conservation-catalogue';
import DecisionSupportHistory from '@/components/decision-support-history';
import DecisionSupportInformation from '@/components/decision-support-information';
import HistoricalEffectiveRates from '@/components/historical-effective-rates';
import {
    EnergyFilters,
    formatEnergy,
    EnergyFooter,
    EnergyHeader,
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
import type {
    ConservationCatalogueData,
    DecisionReadiness,
    ExploratoryHistory,
    EnergyBuilding,
    ForecastComparison,
    HistoricalRates,
} from '@/types';

type Recommendation = {
    id: number;
    version: number;
    ruleCode: string;
    subjectKey: string;
    subjectSnapshot: Record<string, unknown> | null;
    storedEvidence: Record<string, unknown> | null;
    storedMessage: string | null;
    recordedPriority: string | null;
    title: string;
    targetMonth: string;
    forecastId: number;
    priority: string | null;
    message: string | null;
    evidence: Record<string, unknown> | null;
    sourceCurrent: boolean;
    policyCurrent: boolean;
    decision: string;
    evaluationStatus: string;
    canDecide: boolean;
    blockedReason: string | null;
    history: {
        id: number;
        actor_id: number | null;
        from_state: string;
        to_state: string;
        note: string;
        recommendation_version: number;
        created_at: string;
        source_snapshot: Record<string, unknown>;
    }[];
    action: {
        id: number;
        ownerName: string;
        dueDate: string;
        status: string;
    } | null;
};
type Owner = { id: number; name: string; role: string };

// Evidence varies by rule. Preserve the supplied values and units, including zero.
function EvidenceValues({ value }: { value: unknown }) {
    if (value === null || value === undefined) return <>Unavailable</>;
    if (typeof value === 'boolean') return <>{value ? 'Yes' : 'No'}</>;
    if (Array.isArray(value))
        return (
            <ul className="list-disc pl-4">
                {value.map((part, i) => (
                    <li key={i}>
                        <EvidenceValues value={part} />
                    </li>
                ))}
            </ul>
        );
    if (typeof value === 'string' || typeof value === 'number')
        return <>{value}</>;
    if (typeof value !== 'object') return <>Unavailable</>;
    return (
        <dl className="space-y-1">
            {Object.entries(value).map(([key, part]) => (
                <div key={key} className="break-words">
                    <dt className="font-semibold first-letter:uppercase">
                        {key
                            .replace(/([a-z])([A-Z])/g, '$1 $2')
                            .replaceAll('_', ' ')
                            .replace(/\bkwh\b/gi, 'kWh')
                            .replace(/\bkw\b/gi, 'kW')
                            .replace(/\bphp\b/gi, 'PHP')}
                    </dt>
                    <dd>
                        <EvidenceValues value={part} />
                    </dd>
                </div>
            ))}
        </dl>
    );
}

function RecommendationReview({
    item,
    owners,
    today,
}: {
    item: Recommendation;
    owners: Owner[];
    today: string;
}) {
    const [open, setOpen] = useState(false);
    const form = useForm({
        version: item.version,
        decision: 'deferred',
        note: '',
        owner_id: '',
        due_date: '',
    });
    return (
        <>
            <p className="capitalize">{item.decision}</p>
            {item.blockedReason && (
                <p className="mt-1 max-w-60 text-[11px] text-muted-foreground">
                    {item.blockedReason}
                </p>
            )}
            {item.canDecide && (
                <Button
                    size="sm"
                    variant="outline"
                    className="mt-2"
                    onClick={() => {
                        form.setData('version', item.version);
                        form.clearErrors();
                        setOpen(true);
                    }}
                >
                    Review decision
                </Button>
            )}
            {item.action && (
                <p className="mt-2 text-xs">
                    Action #{item.action.id} · {item.action.ownerName}
                    <br />
                    Due {item.action.dueDate} · {item.action.status}
                </p>
            )}
            {item.history.length === 0 && (
                <p className="mt-3 text-sm text-muted-foreground">
                    No recorded decisions.
                </p>
            )}
            {item.history.length > 0 && (
                <details className="mt-3 max-w-64">
                    <summary className="cursor-pointer text-primary">
                        Decision history ({item.history.length})
                    </summary>
                    <ol className="mt-2 space-y-3">
                        {item.history.map((entry) => (
                            <li key={entry.id} className="break-words">
                                <p className="font-semibold">
                                    {entry.from_state} → {entry.to_state}
                                </p>
                                <p>{entry.note}</p>
                                <p className="text-[11px] text-muted-foreground">
                                    Actor #{entry.actor_id ?? 'former user'} ·
                                    version {entry.recommendation_version}
                                    <br />
                                    {new Date(
                                        entry.created_at,
                                    ).toLocaleString()}
                                </p>
                            </li>
                        ))}
                    </ol>
                </details>
            )}
            <Dialog
                open={open}
                onOpenChange={(value) => {
                    if (!form.processing) setOpen(value);
                }}
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>
                            Review {item.ruleCode}: {item.title}
                        </DialogTitle>
                        <DialogDescription>
                            Review the supporting evidence before deciding.
                            Acceptance requires an owner and due date. Accepted
                            and rejected decisions are final.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        className="space-y-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            form.post(
                                DecisionSupportController.decide.url(item.id),
                                {
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setOpen(false);
                                        form.reset();
                                        toast.success(
                                            'Decision recorded and audited.',
                                        );
                                    },
                                },
                            );
                        }}
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor={`decision-${item.id}`}>
                                Decision
                            </Label>
                            <select
                                id={`decision-${item.id}`}
                                className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                                value={form.data.decision}
                                onChange={(event) =>
                                    form.setData('decision', event.target.value)
                                }
                            >
                                <option value="deferred">Defer</option>
                                <option value="accepted">Accept</option>
                                <option value="rejected">Reject</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor={`note-${item.id}`}>
                                Decision reason
                            </Label>
                            <textarea
                                id={`note-${item.id}`}
                                required
                                maxLength={2000}
                                className="min-h-24 w-full rounded-md border bg-background p-3 text-sm"
                                value={form.data.note}
                                onChange={(event) =>
                                    form.setData('note', event.target.value)
                                }
                            />
                        </div>
                        {form.data.decision === 'accepted' && (
                            <>
                                <div className="space-y-1.5">
                                    <Label htmlFor={`owner-${item.id}`}>
                                        Action owner
                                    </Label>
                                    <select
                                        id={`owner-${item.id}`}
                                        required
                                        className="h-10 w-full rounded-md border bg-background px-3 text-sm"
                                        value={form.data.owner_id}
                                        onChange={(event) =>
                                            form.setData(
                                                'owner_id',
                                                event.target.value,
                                            )
                                        }
                                    >
                                        <option value="">
                                            Choose an owner
                                        </option>
                                        {owners
                                            .filter(
                                                (owner) =>
                                                    !(
                                                        owner.role ===
                                                            'facilities_personnel' &&
                                                        item.ruleCode === 'R1'
                                                    ),
                                            )
                                            .map((owner) => (
                                                <option
                                                    key={owner.id}
                                                    value={owner.id}
                                                >
                                                    {owner.name}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor={`due-${item.id}`}>
                                        Due date (Asia/Manila)
                                    </Label>
                                    <Input
                                        id={`due-${item.id}`}
                                        type="date"
                                        required
                                        min={today}
                                        value={form.data.due_date}
                                        onChange={(event) =>
                                            form.setData(
                                                'due_date',
                                                event.target.value,
                                            )
                                        }
                                    />
                                </div>
                            </>
                        )}
                        {Object.entries(form.errors).map(([key, message]) => (
                            <InputError
                                key={key}
                                role="alert"
                                message={message}
                            />
                        ))}
                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                                onClick={() => setOpen(false)}
                            >
                                Cancel
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing
                                    ? 'Recording…'
                                    : 'Record decision'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

function RecommendationTable({
    items,
    history = false,
    onView,
}: {
    items: Recommendation[];
    history?: boolean;
    onView: (item: Recommendation) => void;
}) {
    return (
        <div
            role="region"
            aria-label={
                history
                    ? 'Monthly recommendation history'
                    : 'Current recommendations'
            }
            tabIndex={0}
            className="overflow-x-auto focus-visible:ring-2 focus-visible:ring-ring"
        >
            <table className="w-full min-w-[850px] text-left text-xs">
                <thead className="bg-secondary text-primary">
                    <tr>
                        {(history
                            ? [
                                  'Month / rule',
                                  'Recommendation',
                                  'Recorded priority',
                                  'Decision status',
                                  'Action status',
                                  'Details',
                              ]
                            : [
                                  'Rule',
                                  'Recommendation',
                                  'Numerical evidence',
                                  'Priority',
                                  'Decision status',
                                  'Details',
                              ]
                        ).map((label) => (
                            <th key={label} className="px-3 py-3 font-semibold">
                                {label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {items.map((item) => (
                        <tr key={item.id} className="border-b align-top">
                            <td className="px-3 py-4">
                                {history && (
                                    <p className="mb-2">
                                        {formatMonth(item.targetMonth)}
                                    </p>
                                )}
                                <Badge variant="secondary">
                                    {item.ruleCode}
                                </Badge>
                            </td>
                            <td className="max-w-xs px-3 py-4">
                                <p className="font-semibold">{item.title}</p>
                                <p className="mt-1 text-muted-foreground">
                                    {item.subjectKey}
                                </p>
                                {history &&
                                    (!item.sourceCurrent ||
                                        !item.policyCurrent) && (
                                        <p className="mt-1 text-muted-foreground">
                                            Historical ·{' '}
                                            {item.sourceCurrent
                                                ? 'policy inactive'
                                                : 'source not current'}
                                        </p>
                                    )}
                            </td>
                            {!history && (
                                <td className="max-w-xs px-3 py-4">
                                    <p>
                                        {item.message ?? 'No recorded summary'}
                                    </p>
                                    <div className="mt-2">
                                        <EvidenceValues
                                            value={
                                                item.evidence &&
                                                ('value' in item.evidence
                                                    ? Object.fromEntries(
                                                          [
                                                              'measure',
                                                              'value',
                                                              'operator',
                                                              'threshold',
                                                          ]
                                                              .filter(
                                                                  (key) =>
                                                                      key in
                                                                      item.evidence!,
                                                              )
                                                              .map((key) => [
                                                                  key,
                                                                  item
                                                                      .evidence![
                                                                      key
                                                                  ],
                                                              ]),
                                                      )
                                                    : Object.fromEntries(
                                                          Object.entries(
                                                              item.evidence,
                                                          )
                                                              .filter(
                                                                  ([
                                                                      key,
                                                                      value,
                                                                  ]) =>
                                                                      typeof value ===
                                                                          'number' &&
                                                                      !/id|version/i.test(
                                                                          key,
                                                                      ),
                                                              )
                                                              .slice(0, 4),
                                                      ))
                                            }
                                        />
                                    </div>
                                </td>
                            )}
                            <td className="px-3 py-4 capitalize">
                                {(history
                                    ? item.recordedPriority
                                    : item.priority) ?? 'Not recorded'}
                            </td>
                            <td className="px-3 py-4 capitalize">
                                {item.decision}
                            </td>
                            {history && (
                                <td className="px-3 py-4 capitalize">
                                    {item.action?.status ?? 'No action'}
                                </td>
                            )}
                            <td className="px-3 py-4">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    aria-label={`View details for ${item.ruleCode}: ${item.title}`}
                                    onClick={() => onView(item)}
                                >
                                    View Details
                                </Button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export default function DecisionSupport() {
    const page = usePage();
    const {
        buildings,
        selectedBuildingCode,
        latestVerifiedPeriod,
        comparison,
        readiness,
        exploratoryHistory,
        conservationCatalogue,
        historicalRates,
        recommendations,
        buildingId,
        evaluation,
        errors,
        owners,
        today,
        operationResult,
        dssAccess,
        forecastMonths,
        selectedForecastMonth,
        historyFilters,
        currentRecommendations,
    } = page.props as unknown as {
        forecastMonths: string[];
        selectedForecastMonth: string | null;
        historyFilters: { month: string | null; search: string };
        currentRecommendations: Recommendation[];
        buildings: EnergyBuilding[];
        selectedBuildingCode: string | null;
        latestVerifiedPeriod: string | null;
        comparison: ForecastComparison | null;
        readiness: DecisionReadiness | null;
        exploratoryHistory: ExploratoryHistory | null;
        conservationCatalogue: ConservationCatalogueData | null;
        historicalRates: HistoricalRates | null;
        buildingId: number | null;
        evaluation: {
            available: boolean;
            canEvaluate: boolean;
            tariffActive: boolean;
            reason: string;
        };
        errors?: { evaluation?: string };
        recommendations: {
            data: Recommendation[];
            prev_page_url: string | null;
            next_page_url: string | null;
            total: number;
            current_page: number;
        };
        owners: Owner[];
        today: string;
        operationResult: string | null;
        dssAccess: { configuration: boolean; billingEvidence: boolean };
    };
    const [selectedItem, setSelected] = useState<Recommendation | null>(null);
    const selected = selectedItem
        ? (currentRecommendations.find((item) => item.id === selectedItem.id) ??
          recommendations.data.find((item) => item.id === selectedItem.id) ??
          selectedItem)
        : null;
    const [historySearch, setHistorySearch] = useState(historyFilters.search);
    const [historyMonth, setHistoryMonth] = useState(
        historyFilters.month ?? '',
    );
    const [evaluating, setEvaluating] = useState(false);
    const runEvaluation = () => {
        if (
            !buildingId ||
            evaluating ||
            !evaluation.canEvaluate ||
            !evaluation.available
        )
            return;
        setEvaluating(true);
        router.post(
            DecisionSupportController.evaluate.url(buildingId),
            {},
            {
                preserveScroll: true,
                onFinish: () => setEvaluating(false),
            },
        );
    };
    const query = { building: selectedBuildingCode };
    const activeComparison =
        comparison?.state === 'available' &&
        comparison.targetMonth === selectedForecastMonth
            ? comparison
            : null;
    const latestActual = exploratoryHistory?.consumption?.actual;
    const applyHistory = (search: string, month: string) =>
        router.get(
            DecisionSupportController.index.url(),
            {
                ...query,
                month: selectedForecastMonth,
                history_month: month || undefined,
                search: search || undefined,
            },
            { preserveScroll: true },
        );
    const requested = new URL(
        page.url,
        'http://inertia.local',
    ).searchParams.get('view');
    const view =
        requested === 'usage' && exploratoryHistory
            ? 'usage'
            : requested === 'catalogue' && conservationCatalogue
              ? 'catalogue'
              : requested === 'rates' && historicalRates
                ? 'rates'
                : null;
    const modules = page.props.auth.user?.accessibleModules ?? [];
    const filters = (
        <EnergyFilters
            buildings={buildings}
            selected={selectedBuildingCode}
            latest={
                latestVerifiedPeriod ? formatMonth(latestVerifiedPeriod) : null
            }
            onChange={(building) =>
                router.get(
                    DecisionSupportController.index.url({
                        query: { building, view },
                    }),
                )
            }
        />
    );
    const detailLink = (target: string) =>
        DecisionSupportController.index({ query: { ...query, view: target } });

    if (view) {
        const titles = {
            usage: 'Explore Usage',
            catalogue: 'Conservation catalogue',
            rates: 'Historical billing rates',
        };
        const descriptions = {
            usage: 'Explore verified consumption and billed demand.',
            catalogue: 'Proposed conservation topics for manual review.',
            rates: 'Read-only rates from verified bills.',
        };
        return (
            <>
                <Head title={titles[view]} />
                <div className="flex min-w-0 flex-col gap-5 px-4 py-6 sm:px-7">
                    <Link
                        className="self-start text-sm font-semibold text-primary underline"
                        href={DecisionSupportController.index({ query })}
                    >
                        Back to Decision Support
                    </Link>
                    <EnergyHeader
                        title={titles[view]}
                        description={descriptions[view]}
                    />
                    {filters}
                    {view === 'usage' && (
                        <DecisionSupportHistory history={exploratoryHistory} />
                    )}
                    {view === 'catalogue' && (
                        <ConservationCatalogue
                            catalogue={conservationCatalogue}
                            comparison={comparison}
                            history={exploratoryHistory}
                        />
                    )}
                    {view === 'rates' && (
                        <HistoricalEffectiveRates history={historicalRates} />
                    )}
                    <EnergyFooter />
                </div>
            </>
        );
    }
    return (
        <>
            <Head title="Decision Support" />
            <div className="flex min-w-0 flex-1 flex-col gap-5 px-4 pt-6 pb-10 sm:px-7">
                <div>
                    <p className="text-[11px] font-bold tracking-wide text-primary uppercase">
                        QC Energy Intelligence • Workspace
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                        <h1 className="text-[29px] leading-9 font-semibold">
                            Decision Support
                        </h1>
                        <InfoDialog
                            label="About Decision Support"
                            title="About Decision Support"
                            description="Review recorded recommendations and their supporting monthly evidence."
                        >
                            <p>
                                Forecasts estimate consumption; approved rules
                                explain recommendations. Only the Energy Manager
                                can accept, reject or defer a recommendation.
                                Acceptance creates an assigned action.
                            </p>
                            <p>
                                Historical records retain their original
                                evidence. Superseded sources and inactive
                                policies cannot authorize new decisions. No
                                recommendation is automatically a procurement
                                decision.
                            </p>
                        </InfoDialog>
                    </div>
                </div>
                <div className="flex flex-wrap items-end gap-4">
                    {filters}
                    <div className="space-y-1.5">
                        <Label className="block" htmlFor="forecast-month">
                            Forecast month
                        </Label>
                        <select
                            id="forecast-month"
                            className="h-10 max-w-full rounded-md border bg-card px-3 text-sm"
                            value={selectedForecastMonth ?? ''}
                            disabled={!forecastMonths.length}
                            onChange={(event) =>
                                router.get(
                                    DecisionSupportController.index.url(),
                                    {
                                        building: selectedBuildingCode,
                                        month: event.target.value,
                                    },
                                )
                            }
                        >
                            {!forecastMonths.length && (
                                <option value="">No recorded forecasts</option>
                            )}
                            {forecastMonths.map((month) => (
                                <option key={month} value={month}>
                                    {formatMonth(month)}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
                {operationResult && (
                    <p role="status" className="text-sm text-primary">
                        {operationResult}
                    </p>
                )}
                <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5 [&>:last-child]:col-span-2 md:[&>:last-child]:col-span-1 [&>[data-slot=card]]:py-0">
                    <MetricCard
                        compact
                        title="Forecast consumption"
                        icon={Zap}
                        value={
                            activeComparison
                                ? `${formatEnergy(activeComparison.forecastKwh)} kWh`
                                : 'Unavailable'
                        }
                        description={
                            selectedForecastMonth
                                ? formatMonth(selectedForecastMonth)
                                : 'No current issued forecast'
                        }
                    />
                    <MetricCard
                        compact
                        title="Latest verified consumption"
                        icon={Gauge}
                        value={
                            latestActual?.state === 'verified'
                                ? `${formatEnergy(latestActual.value)} kWh`
                                : 'Unavailable'
                        }
                        description={
                            latestActual
                                ? formatMonth(latestActual.month)
                                : 'Complete building coverage required'
                        }
                    />
                    <MetricCard
                        compact
                        title="Percentage difference"
                        icon={TrendingUp}
                        value={
                            activeComparison?.differencePercent != null
                                ? `${activeComparison.differencePercent > 0 ? '+' : ''}${formatEnergy(activeComparison.differencePercent)}%`
                                : activeComparison?.referenceKwh === 0
                                  ? 'Undefined'
                                  : 'Unavailable'
                        }
                        description={
                            activeComparison?.referenceKwh === 0
                                ? 'Latest verified consumption is zero'
                                : 'Current forecast vs latest verified month'
                        }
                    />
                    <MetricCard
                        compact
                        title="Readiness"
                        icon={ShieldCheck}
                        value={
                            readiness?.state === 'current_forecast'
                                ? 'Forecast ready'
                                : readiness?.eligible
                                  ? 'Ready to issue'
                                  : 'Not ready'
                        }
                        description={
                            readiness
                                ? `${readiness.observations} periods · ${readiness.requiredObservations} minimum`
                                : 'Select an authorized building'
                        }
                    />
                    <MetricCard
                        compact
                        title="Cost availability"
                        icon={Receipt}
                        value={
                            !historicalRates
                                ? 'Restricted'
                                : activeComparison && evaluation.tariffActive
                                  ? 'Available'
                                  : 'Unavailable'
                        }
                        description={
                            !historicalRates
                                ? 'Cost access is role restricted'
                                : 'Requires an applicable activated tariff'
                        }
                    />
                </div>
                {readiness?.eligibilityReason && (
                    <p className="rounded-lg bg-secondary p-4 text-sm">
                        {readiness.eligibilityReason}
                    </p>
                )}
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                        <CardTitle>
                            <h2 className="text-[17px]">
                                Current Recommendations
                            </h2>
                        </CardTitle>
                        {evaluation.canEvaluate && (
                            <Button
                                size="sm"
                                onClick={runEvaluation}
                                disabled={
                                    evaluating ||
                                    !evaluation.available ||
                                    !activeComparison
                                }
                            >
                                {evaluating ? 'Evaluating…' : 'Run evaluation'}
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent>
                        {errors?.evaluation && (
                            <p
                                role="alert"
                                className="mb-3 text-sm text-destructive"
                            >
                                {errors.evaluation}
                            </p>
                        )}
                        {currentRecommendations.length ? (
                            <RecommendationTable
                                items={currentRecommendations}
                                onView={setSelected}
                            />
                        ) : (
                            <p className="text-sm text-muted-foreground">
                                {!evaluation.available
                                    ? evaluation.reason
                                    : 'No current recommendations for this building and forecast month.'}{' '}
                                Historical records remain available below.
                            </p>
                        )}
                    </CardContent>
                </Card>
                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <CardTitle>
                            <h2 className="text-[17px]">
                                Monthly Recommendation History
                            </h2>
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <p className="mb-4 text-sm text-muted-foreground">
                            Recorded recommendations for{' '}
                            {buildings.find(
                                (item) => item.code === selectedBuildingCode,
                            )?.name ?? 'the selected building'}
                            , including original decisions and action status.
                        </p>
                        <form
                            key={`${selectedBuildingCode}-${historyFilters.month}-${historyFilters.search}`}
                            className="mb-5 flex flex-wrap items-end gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                applyHistory(historySearch, historyMonth);
                            }}
                        >
                            <div className="min-w-0 flex-1 basis-full space-y-1.5 sm:basis-64">
                                <Label htmlFor="history-search">
                                    Search rule, recommendation or decision
                                </Label>
                                <Input
                                    id="history-search"
                                    maxLength={120}
                                    value={historySearch}
                                    onChange={(event) =>
                                        setHistorySearch(event.target.value)
                                    }
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label
                                    className="block"
                                    htmlFor="history-month"
                                >
                                    Forecast month
                                </Label>
                                <select
                                    id="history-month"
                                    className="h-9 rounded-md border bg-card px-3 text-sm"
                                    value={historyMonth}
                                    onChange={(event) =>
                                        setHistoryMonth(event.target.value)
                                    }
                                >
                                    <option value="">All months</option>
                                    {forecastMonths.map((month) => (
                                        <option key={month} value={month}>
                                            {formatMonth(month)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <Button type="submit">Apply</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setHistorySearch('');
                                    setHistoryMonth('');
                                    applyHistory('', '');
                                }}
                            >
                                Reset
                            </Button>
                        </form>
                        {recommendations.data.length ? (
                            <RecommendationTable
                                items={recommendations.data}
                                history
                                onView={setSelected}
                            />
                        ) : (
                            <p className="py-5 text-sm text-muted-foreground">
                                No recorded recommendations match these filters.
                            </p>
                        )}
                        <TablePager
                            label="Recommendation history pages"
                            noun="records"
                            total={recommendations.total}
                            page={recommendations.current_page}
                            onPageChange={(page) =>
                                router.get(
                                    DecisionSupportController.index.url(),
                                    {
                                        ...query,
                                        month: selectedForecastMonth,
                                        history_month: historyFilters.month,
                                        search: historyFilters.search,
                                        page,
                                    },
                                    { preserveScroll: true },
                                )
                            }
                        />
                    </CardContent>
                </Card>
                <Dialog
                    open={selected !== null}
                    onOpenChange={(open) => {
                        if (!open) setSelected(null);
                    }}
                >
                    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl">
                        <DialogHeader>
                            <DialogTitle>
                                {selected?.ruleCode}: {selected?.title}
                            </DialogTitle>
                            <DialogDescription>
                                {selected
                                    ? `${formatMonth(selected.targetMonth)} · ${selected.subjectKey} · recorded run #${selected.forecastId}`
                                    : 'Recorded evidence'}
                            </DialogDescription>
                        </DialogHeader>
                        {selected && (
                            <div className="space-y-4 text-sm">
                                {(!selected.sourceCurrent ||
                                    !selected.policyCurrent) && (
                                    <p className="rounded-lg bg-secondary p-3">
                                        Historical evidence — not current
                                        advice.{' '}
                                        {selected.sourceCurrent
                                            ? 'Policy is no longer current.'
                                            : 'Source is superseded or historical.'}
                                    </p>
                                )}
                                <p>{selected.storedMessage}</p>
                                <p>
                                    Recorded priority:{' '}
                                    <span className="capitalize">
                                        {selected.recordedPriority ??
                                            'Not recorded'}
                                    </span>
                                </p>
                                <section aria-label="Original numerical evidence">
                                    <h3 className="mb-2 font-semibold">
                                        Original evidence
                                    </h3>
                                    <EvidenceValues
                                        value={selected.storedEvidence}
                                    />
                                </section>
                                {selected.subjectSnapshot && (
                                    <details>
                                        <summary className="cursor-pointer font-semibold">
                                            Original subject
                                        </summary>
                                        <EvidenceValues
                                            value={selected.subjectSnapshot}
                                        />
                                    </details>
                                )}
                                <RecommendationReview
                                    key={`${selected.id}-${selected.version}`}
                                    item={selected}
                                    owners={owners}
                                    today={today}
                                />
                                {selected.history.map((entry) => (
                                    <details key={entry.id}>
                                        <summary className="cursor-pointer">
                                            Decision #{entry.id} · original
                                            evidence snapshot
                                        </summary>
                                        <EvidenceValues
                                            value={entry.source_snapshot}
                                        />
                                    </details>
                                ))}
                            </div>
                        )}
                        <DialogFooter>
                            <Button
                                variant="outline"
                                onClick={() => setSelected(null)}
                            >
                                Close
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
                <nav
                    aria-label="Follow-up and tools"
                    className="flex flex-wrap items-center gap-3"
                >
                    {modules.includes('action_tracker') && (
                        <Button asChild>
                            <Link
                                href={ActionTrackerController.index({ query })}
                            >
                                Review actions
                            </Link>
                        </Button>
                    )}
                    {modules.includes('solar_scenarios') && (
                        <Button asChild variant="outline">
                            <Link
                                href={SolarScenarioController.index({ query })}
                            >
                                Solar &amp; Scenarios
                            </Link>
                        </Button>
                    )}
                </nav>
                {
                    <details className="text-sm">
                        <summary className="cursor-pointer font-semibold text-primary">
                            Advanced workflows
                        </summary>
                        <nav
                            aria-label="Advanced workflows"
                            className="mt-3 flex flex-wrap gap-4 text-primary underline"
                        >
                            {exploratoryHistory && (
                                <Button asChild variant="outline">
                                    <Link href={detailLink('usage')}>
                                        Explore Usage
                                    </Link>
                                </Button>
                            )}
                            {conservationCatalogue && (
                                <Button asChild variant="outline">
                                    <Link href={detailLink('catalogue')}>
                                        Conservation catalogue
                                    </Link>
                                </Button>
                            )}
                            {historicalRates && (
                                <Button asChild variant="outline">
                                    <Link href={detailLink('rates')}>
                                        Historical billing rates
                                    </Link>
                                </Button>
                            )}
                            {dssAccess.billingEvidence && (
                                <Link
                                    href={BillingEvidenceController.index({
                                        query,
                                    })}
                                >
                                    Billing evidence
                                </Link>
                            )}
                            {dssAccess.configuration && (
                                <Link
                                    href={DssConfigurationController.index({
                                        query,
                                    })}
                                >
                                    Configuration review
                                </Link>
                            )}
                        </nav>
                        <div className="mt-4">
                            <DecisionSupportInformation
                                comparison={comparison}
                                readiness={readiness}
                            />
                        </div>
                    </details>
                }
                <EnergyFooter />
            </div>
        </>
    );
}
