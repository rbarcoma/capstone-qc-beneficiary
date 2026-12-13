import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CalendarDays,
    Eye,
    CheckCircle2,
    Download,
    FileCheck2,
    FileSpreadsheet,
    FileText,
    LoaderCircle,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react';
import { useState } from 'react';
import ReportController from '@/actions/App/Http/Controllers/ReportController';
import {
    InfoDialog,
    MetricCard,
    formatMonth,
} from '@/components/analytics-workspace';
import { EnergyFooter } from '@/components/energy-workspace';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { EnergyBuilding } from '@/types';
import type { MonthlyPeriod } from '@/types/monthly-report';

type Report = {
    buildingId: number;
    fingerprint: string;
    latestPeriod: string | null;
    datasetVersion: number | null;
    stale: boolean;
    billingRows: number;
    forecastId: number | null;
    recommendationState: string;
    budgetState: string;
    canViewCost: boolean;
};

type ExportType = 'summary' | 'billing' | 'evidence';
type ReportOption = {
    id: ExportType | 'budget';
    name: string;
    audience: string;
    sections: string;
    exportType: ExportType | null;
    format: 'PDF' | 'Excel' | null;
    available: boolean;
    reason: string;
};

function reportOptions(report: Report | null): ReportOption[] {
    const noBuilding = 'No accessible building is available.';
    return [
        {
            id: 'summary',
            name: 'Building executive summary',
            audience: 'For management and reviewers',
            sections:
                'Latest 12 available verified months, current forecast and model metrics, available recommendations and decisions, and open accepted actions.',
            exportType: 'summary',
            format: 'PDF',
            available: !!report,
            reason: report
                ? 'Missing sections are marked unavailable in the PDF.'
                : noBuilding,
        },
        {
            id: 'billing',
            name: 'Verified billing & analytics',
            audience: 'For energy and facilities teams',
            sections: `Verified meter records and monthly analytics${report?.canViewCost ? ', with recorded costs where available' : ''}. Includes summary, recommendations, open actions and any available model evidence.`,
            exportType: 'billing',
            format: 'Excel',
            available: !!report?.billingRows,
            reason: !report
                ? noBuilding
                : report.billingRows > 0
                  ? 'Current complete verified records are available.'
                  : report.stale
                    ? 'Report data is outdated. Reprocess verified records before exporting.'
                    : report.datasetVersion === null
                      ? 'No current processed dataset is available.'
                      : 'No complete verified billing records are available.',
        },
        {
            id: 'evidence',
            name: 'Forecast & model evidence',
            audience: 'For forecast reviewers',
            sections:
                'Current forecast, model metrics and held-out monthly comparisons, plus summary, recommendations and open accepted actions.',
            exportType: 'evidence',
            format: 'Excel',
            available: !!report?.forecastId,
            reason: !report
                ? noBuilding
                : report.forecastId
                  ? 'Current eligible issued forecast is available.'
                  : report.stale
                    ? 'Report data is outdated. A current eligible issued forecast is required.'
                    : 'No current eligible issued forecast is available.',
        },
        {
            id: 'budget',
            name: 'Budget planning',
            audience: 'For budget planning review',
            sections: 'Budget estimates remain unavailable in report exports.',
            exportType: null,
            format: null,
            available: false,
            reason: 'Budget report downloads are not supported in this module.',
        },
    ];
}

function ReportGuidance({ report }: { report: Report | null }) {
    return (
        <InfoDialog
            label="About this module"
            title="About Reports"
            description="Report contents, availability, and export safeguards for the selected building."
        >
            <h3 className="font-semibold">Monthly reports</h3>
            <ul className="list-disc space-y-2 pl-5 leading-6">
                <li>
                    Choose a building and year, then review a complete verified
                    month before preparing its PDF, print preview or Excel
                    workbook.
                </li>
                <li>
                    Reports use currently verified records. Stored forecasts
                    must match the building, reporting month as training end,
                    and following month as target. Changed sources are withheld
                    without fallback.
                </li>
                <li>
                    Historical advice is recorded evidence. Linked action status
                    is current follow-up. Saved monthly renewable assessments
                    and budget snapshots are unavailable.
                </li>
                <li>
                    Months with partial, unprocessed or outdated data show their
                    actual reason. No partial building total is used.
                </li>
            </ul>
            <h3 className="pt-2 font-semibold">
                Detailed exports · current building scope
            </h3>
            <ul className="list-disc space-y-2 pl-5 leading-6">
                <li>
                    The executive PDF covers the latest 12 available verified
                    months, current forecast and model metrics,
                    recommendations/decisions, open accepted actions, and budget
                    availability.
                </li>
                <li>
                    The billing workbook contains Summary, Verified billing and
                    Monthly analytics sheets. Both workbooks also include
                    Current recommendations and Open accepted actions sheets.
                </li>
                <li>
                    Model metrics and Walk-forward evidence sheets are included
                    when a current eligible issued forecast exists. The evidence
                    workbook contains these forecast details without the billing
                    or monthly analytics sheets.
                </li>
            </ul>
            <h3 className="pt-2 font-semibold">Data and access</h3>
            <ul className="list-disc space-y-2 pl-5 leading-6">
                <li>
                    Only complete verified building months from current
                    processed data are included. Draft, partial and outdated
                    values are excluded. The PDF can still be generated with
                    unavailable sections noted.
                </li>
                <li>
                    Forecasts cover one eligible month only. Empirical forecast
                    ranges are not calibrated confidence intervals.
                </li>
                <li>
                    {report?.canViewCost === false
                        ? 'Your role excludes cost fields and cost-related recommendations/actions.'
                        : 'Recorded costs are included only where available and allowed by your role.'}{' '}
                    Private account references and record notes are excluded.
                </li>
                <li>
                    Recommendation availability:{' '}
                    {report?.recommendationState.replace(
                        'C5 activation',
                        'recommendation policy',
                    ) ??
                        'Recommendations require eligible data and an authorized rule policy.'}
                </li>
                <li>
                    Budget availability:{' '}
                    {report?.budgetState ??
                        'Budget estimates remain unavailable in report exports.'}{' '}
                    Budget report downloads are not supported in this module.
                </li>
            </ul>
            <h3 className="pt-2 font-semibold">Scope and accountability</h3>
            <ul className="list-disc space-y-2 pl-5 leading-6">
                <li>
                    Reports are internal snapshots for authorized use. Source
                    versions and availability notes are included; later
                    corrections may supersede a downloaded file.
                </li>
                <li>
                    Successful download preparation is audited after sources and
                    access are rechecked. This is not proof that the browser
                    received or distributed the file.
                </li>
                <li>
                    Open accepted actions can refer to historical forecasts.
                    They show follow-through, not current advice or
                    automatically measured savings.
                </li>
            </ul>
        </InfoDialog>
    );
}

function ReportAvailability({ option }: { option: ReportOption }) {
    return (
        <div className="space-y-2">
            <Badge
                variant={option.available ? 'secondary' : 'outline'}
                className={option.available ? '' : 'text-muted-foreground'}
            >
                {option.available && <CheckCircle2 aria-hidden="true" />}
                {option.available ? 'Available' : 'Unavailable'}
            </Badge>
            <p className="text-xs leading-5 text-muted-foreground">
                {option.reason}
            </p>
        </div>
    );
}

function ExportAction({
    option,
    pending,
    onDownload,
}: {
    option: ReportOption;
    pending: ExportType | null;
    onDownload: (type: ExportType) => void;
}) {
    if (option.exportType === null)
        return (
            <span className="text-xs text-muted-foreground">Not available</span>
        );
    const type = option.exportType;
    const Icon = option.format === 'PDF' ? FileText : FileSpreadsheet;
    const preparing = pending === type;
    return (
        <Button
            variant="outline"
            size="sm"
            className="min-h-9 w-full gap-1.5 text-xs sm:w-auto"
            disabled={!option.available || pending !== null}
            onClick={() => onDownload(type)}
            aria-label={`Download ${option.name} (${option.format})`}
            aria-busy={preparing}
        >
            <Icon aria-hidden="true" className="size-3.5" />
            {preparing ? 'Preparing…' : `Download ${option.format}`}
            {preparing ? (
                <LoaderCircle
                    aria-hidden="true"
                    className="size-3.5 animate-spin"
                />
            ) : (
                <Download aria-hidden="true" className="size-3.5" />
            )}
        </Button>
    );
}

function ReportExports({
    report,
    options,
}: {
    report: Report | null;
    options: ReportOption[];
}) {
    const [pending, setPending] = useState<ExportType | null>(null);
    const [error, setError] = useState('');
    const [result, setResult] = useState('');
    async function download(type: ExportType) {
        if (!report || pending) return;
        setPending(type);
        setError('');
        setResult('');
        try {
            const token = document.cookie
                .split('; ')
                .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
                ?.slice(11);
            const response = await fetch(
                ReportController.download.url({
                    building: report.buildingId,
                    type,
                }),
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
                    },
                    body: JSON.stringify({ fingerprint: report.fingerprint }),
                },
            );
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(
                    body?.errors?.report?.[0] ??
                        body?.errors?.fingerprint?.[0] ??
                        (response.status === 403
                            ? 'Your access changed. Refresh this page.'
                            : 'Export failed. Refresh the page and try again.'),
                );
            }
            const extension = type === 'summary' ? 'pdf' : 'xlsx';
            if (
                !response.headers
                    .get('content-type')
                    ?.includes(
                        type === 'summary'
                            ? 'application/pdf'
                            : 'spreadsheetml',
                    )
            )
                throw new Error(
                    'Unexpected export response. Sign in again and retry.',
                );
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download =
                response.headers
                    .get('content-disposition')
                    ?.match(/filename="([^"]+)"/)?.[1] ??
                `qc-energy-internal-${type}.${extension}`;
            document.body.appendChild(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            setResult(
                'Report prepared. Your browser has been asked to save the file.',
            );
        } catch (error) {
            setError(
                error instanceof Error
                    ? error.message
                    : 'Export failed. Please retry.',
            );
        } finally {
            setPending(null);
        }
    }
    return (
        <Card className="min-w-0 gap-0 rounded-xl py-0 shadow-none">
            <CardHeader className="flex-row items-center justify-between gap-3 px-5 py-4">
                <CardTitle className="text-[17px]">Detailed exports</CardTitle>
                <Badge variant="secondary">Internal use</Badge>
            </CardHeader>
            <CardContent className="min-w-0 p-0">
                <Table
                    aria-label="Building report catalogue"
                    className="table-fixed"
                >
                    <TableHeader className="bg-secondary">
                        <TableRow className="hover:bg-transparent">
                            <TableHead
                                scope="col"
                                className="w-full px-4 text-xs text-primary xl:w-[22%]"
                            >
                                Report &amp; audience
                            </TableHead>
                            <TableHead
                                scope="col"
                                className="hidden px-3 text-xs text-primary xl:table-cell xl:w-[34%]"
                            >
                                Included content
                            </TableHead>
                            <TableHead
                                scope="col"
                                className="hidden px-3 text-xs text-primary xl:table-cell xl:w-[25%]"
                            >
                                Availability
                            </TableHead>
                            <TableHead
                                scope="col"
                                className="hidden px-3 text-right text-xs text-primary xl:table-cell xl:w-[19%]"
                            >
                                Export
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {options.map((option) => (
                            <TableRow key={option.id}>
                                <TableCell className="px-4 py-4 align-top whitespace-normal">
                                    <p className="text-sm font-semibold">
                                        {option.name}
                                    </p>
                                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                                        {option.audience}
                                    </p>
                                    <div className="mt-3 space-y-3 xl:hidden">
                                        <p className="text-xs leading-5">
                                            {option.sections}
                                        </p>
                                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                                            <ReportAvailability
                                                option={option}
                                            />
                                            <div className="shrink-0">
                                                <ExportAction
                                                    option={option}
                                                    pending={pending}
                                                    onDownload={download}
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </TableCell>
                                <TableCell className="hidden px-3 py-4 align-top text-xs leading-5 whitespace-normal xl:table-cell">
                                    {option.sections}
                                </TableCell>
                                <TableCell className="hidden px-3 py-4 align-top whitespace-normal xl:table-cell">
                                    <ReportAvailability option={option} />
                                </TableCell>
                                <TableCell className="hidden px-3 py-4 text-right align-top xl:table-cell">
                                    <ExportAction
                                        option={option}
                                        pending={pending}
                                        onDownload={download}
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
                {(error || result) && (
                    <div
                        className="space-y-3 border-t px-5 py-4 text-sm"
                        aria-live="polite"
                    >
                        <InputError message={error} role="alert" />
                        {error && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => router.reload()}
                            >
                                <RefreshCw
                                    aria-hidden="true"
                                    className="size-4"
                                />
                                Refresh report sources
                            </Button>
                        )}
                        {result && (
                            <p role="status" className="text-primary">
                                {result}
                            </p>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}

export default function Reports() {
    const {
        buildings,
        selectedBuilding,
        report,
        years,
        selectedYear,
        months,
        selectedTab,
    } = usePage().props as unknown as {
        buildings: EnergyBuilding[];
        selectedBuilding: string | null;
        report: Report | null;
        years: string[];
        selectedYear: string | null;
        months: MonthlyPeriod[];
        selectedTab: 'monthly' | 'detailed';
    };
    const ready = months.filter((period) => period.available);
    const options = reportOptions(report);
    const query = {
        ...(selectedBuilding ? { building: selectedBuilding } : {}),
        ...(selectedYear ? { year: selectedYear } : {}),
    };
    return (
        <>
            <Head title="Reports" />
            <div
                data-report-workspace
                className="flex min-w-0 flex-1 flex-col gap-5 px-4 pt-6 pb-10 sm:px-7"
            >
                <header>
                    <p className="text-[11px] font-bold tracking-[0.06em] text-primary uppercase">
                        QC Energy Intelligence • Workspace
                    </p>
                    <div className="mt-1.5 flex items-center gap-2">
                        <h1 className="text-[29px] leading-9 font-semibold">
                            Reports
                        </h1>
                        <ReportGuidance report={report} />
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                        Review verified monthly energy records and their
                        supporting evidence.
                    </p>
                </header>
                <nav
                    aria-label="Report views"
                    className="flex w-fit max-w-full gap-1 rounded-lg border bg-secondary p-1"
                >
                    {(['monthly', 'detailed'] as const).map((tab) => (
                        <Button
                            key={tab}
                            size="sm"
                            variant={selectedTab === tab ? 'default' : 'ghost'}
                            asChild
                            className="text-xs sm:text-sm"
                        >
                            <Link
                                href={ReportController.index.url({
                                    query: { ...query, tab },
                                })}
                                aria-current={
                                    selectedTab === tab ? 'page' : undefined
                                }
                                preserveScroll
                            >
                                {tab === 'monthly'
                                    ? 'Monthly Reports'
                                    : 'Detailed Exports'}
                            </Link>
                        </Button>
                    ))}
                </nav>
                <div className="flex flex-wrap items-end gap-4">
                    <div className="w-full space-y-1.5 sm:w-64">
                        <Label htmlFor="report-building">Building</Label>
                        <Select
                            value={selectedBuilding ?? undefined}
                            disabled={buildings.length === 0}
                            onValueChange={(building) =>
                                router.get(
                                    ReportController.index.url(),
                                    { building, tab: selectedTab },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <SelectTrigger
                                id="report-building"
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
                    {selectedTab === 'monthly' && (
                        <div className="w-full space-y-1.5 sm:w-36">
                            <Label htmlFor="report-year">Reporting year</Label>
                            <Select
                                value={selectedYear ?? undefined}
                                disabled={years.length === 0}
                                onValueChange={(year) =>
                                    router.get(
                                        ReportController.index.url(),
                                        { building: selectedBuilding, year },
                                        { preserveScroll: true },
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="report-year"
                                    className="w-full bg-card"
                                >
                                    <SelectValue placeholder="No periods" />
                                </SelectTrigger>
                                <SelectContent>
                                    {years.map((year) => (
                                        <SelectItem key={year} value={year}>
                                            {year}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    )}
                </div>
                {report && !report.canViewCost && (
                    <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                        <ShieldCheck
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0"
                        />
                        Your reports exclude cost fields and cost-related
                        recommendations/actions.
                    </p>
                )}
                {selectedTab === 'monthly' ? (
                    <>
                        <div className="grid min-w-0 auto-rows-fr grid-cols-2 gap-3 xl:grid-cols-4 [&>[data-slot=card]]:py-0">
                            <MetricCard
                                compact
                                title="Reporting months"
                                value={months.length}
                                description={
                                    selectedYear
                                        ? `Months with verified records in ${selectedYear}`
                                        : 'No verified reporting periods'
                                }
                                icon={CalendarDays}
                            />
                            <MetricCard
                                compact
                                title="Ready to review"
                                value={ready.length}
                                description="Complete months in the current dataset"
                                icon={CheckCircle2}
                            />
                            <MetricCard
                                compact
                                title="Verified records"
                                value={months.reduce(
                                    (total, period) =>
                                        total + period.verifiedRecords,
                                    0,
                                )}
                                description="Meter records in the selected year"
                                icon={FileCheck2}
                            />
                            <MetricCard
                                compact
                                title="Latest ready month"
                                value={
                                    ready[0]
                                        ? formatMonth(ready[0].month)
                                        : 'Unavailable'
                                }
                                description="Most recent reviewable period in this year"
                                icon={CalendarDays}
                            />
                        </div>
                        <Card className="min-w-0 gap-0 rounded-xl py-0 shadow-none">
                            <CardHeader className="flex-row items-center justify-between gap-3 px-4 py-4">
                                <CardTitle className="text-[17px]">
                                    Monthly Reports
                                </CardTitle>
                                <Badge variant="secondary">Internal use</Badge>
                            </CardHeader>
                            <CardContent className="min-w-0 p-0">
                                <Table
                                    aria-label="Monthly energy reports"
                                    className="table-fixed"
                                >
                                    <TableHeader className="bg-secondary">
                                        <TableRow>
                                            <TableHead className="px-4 text-xs text-primary md:w-[28%]">
                                                Reporting period
                                            </TableHead>
                                            <TableHead className="hidden px-4 text-xs text-primary md:table-cell">
                                                Data status
                                            </TableHead>
                                            <TableHead className="hidden w-40 px-4 text-right text-xs text-primary md:table-cell">
                                                Review
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {months.length ? (
                                            months.map((period) => (
                                                <TableRow key={period.month}>
                                                    <TableCell className="px-4 py-4 align-top whitespace-normal">
                                                        <p className="font-semibold">
                                                            {formatMonth(
                                                                period.month,
                                                            )}
                                                        </p>
                                                        <p className="mt-1 text-xs text-muted-foreground">
                                                            {
                                                                period.verifiedRecords
                                                            }{' '}
                                                            verified meter{' '}
                                                            {period.verifiedRecords ===
                                                            1
                                                                ? 'record'
                                                                : 'records'}
                                                        </p>
                                                        <div className="mt-3 space-y-3 md:hidden">
                                                            <PeriodStatus
                                                                period={period}
                                                            />
                                                            <ViewReport
                                                                period={period}
                                                                buildingId={
                                                                    report?.buildingId
                                                                }
                                                            />
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="hidden px-4 py-4 align-top whitespace-normal md:table-cell">
                                                        <PeriodStatus
                                                            period={period}
                                                        />
                                                    </TableCell>
                                                    <TableCell className="hidden px-4 py-4 text-right align-top md:table-cell">
                                                        <ViewReport
                                                            period={period}
                                                            buildingId={
                                                                report?.buildingId
                                                            }
                                                        />
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        ) : (
                                            <TableRow>
                                                <TableCell
                                                    colSpan={3}
                                                    className="px-4 py-8 whitespace-normal text-muted-foreground"
                                                >
                                                    {buildings.length
                                                        ? 'No verified reporting months are available for this building.'
                                                        : 'No accessible building is available. Contact your administrator about building access.'}
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                        <p className="text-xs leading-5 text-muted-foreground">
                            Prepared from currently verified records. Incomplete
                            or outdated months remain unavailable until
                            verification and processing are complete.
                        </p>
                    </>
                ) : (
                    <>
                        <p className="text-sm leading-6 text-muted-foreground">
                            Current building-wide exports. These use the latest
                            available dataset and current forecast,
                            independently of the monthly reporting year.
                        </p>
                        <ReportExports
                            key={`${selectedBuilding}-${report?.fingerprint}`}
                            report={report}
                            options={options}
                        />
                    </>
                )}
                <EnergyFooter />
            </div>
        </>
    );
}

function PeriodStatus({ period }: { period: MonthlyPeriod }) {
    return (
        <div className="space-y-1.5">
            <Badge variant={period.available ? 'secondary' : 'outline'}>
                {period.state}
            </Badge>
            <p className="text-xs leading-5 text-muted-foreground">
                {period.reason}
            </p>
        </div>
    );
}
function ViewReport({
    period,
    buildingId,
}: {
    period: MonthlyPeriod;
    buildingId?: number;
}) {
    return period.available && buildingId ? (
        <Button
            variant="outline"
            size="sm"
            asChild
            className="w-full gap-1.5 text-xs sm:w-auto"
        >
            <Link
                href={ReportController.show.url({
                    building: buildingId,
                    month: period.month,
                })}
            >
                <Eye aria-hidden="true" className="size-3.5" />
                View Report
                <span className="sr-only">
                    {' '}
                    for {formatMonth(period.month)}
                </span>
            </Link>
        </Button>
    ) : (
        <Button
            variant="outline"
            size="sm"
            disabled
            className="w-full gap-1.5 text-xs sm:w-auto"
        >
            <Eye aria-hidden="true" className="size-3.5" />
            View Report
        </Button>
    );
}
