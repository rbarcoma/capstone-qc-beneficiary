import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Banknote,
    BookOpen,
    ChartNoAxesCombined,
    ClipboardCheck,
    Download,
    ExternalLink,
    FileCheck2,
    FileSpreadsheet,
    FileText,
    History,
    LoaderCircle,
    Printer,
    RefreshCw,
    ShieldCheck,
    Sun,
    TrendingUp,
    Zap,
    type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ReportController from '@/actions/App/Http/Controllers/ReportController';
import {
    formatMonth,
    InfoDialog,
    MetricCard,
} from '@/components/analytics-workspace';
import { EnergyFooter } from '@/components/energy-workspace';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { MonthlyReport, ReportSection } from '@/types/monthly-report';

const icons: Record<string, LucideIcon> = {
    analytics: Zap,
    forecast: TrendingUp,
    metrics: ChartNoAxesCombined,
    evidence: BookOpen,
    recommendations: ClipboardCheck,
    decisions: History,
    actions: ClipboardCheck,
    renewable: Sun,
    budget: Banknote,
    verification: FileCheck2,
    scope: ShieldCheck,
};
function display(value: string | number | null | undefined) {
    return value == null
        ? 'Unavailable'
        : typeof value === 'number'
          ? value.toLocaleString('en-PH', { maximumFractionDigits: 6 })
          : value;
}

function ReportContent({ section }: { section: ReportSection }) {
    const Icon = icons[section.id] ?? FileText;
    return (
        <Card className="min-w-0 gap-0 rounded-xl py-0 shadow-none">
            <CardHeader className="gap-1.5 px-4 py-4">
                <CardTitle
                    role="heading"
                    aria-level={2}
                    className="flex items-center gap-2 text-base"
                >
                    <Icon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-primary"
                    />
                    {section.title}
                </CardTitle>
                <p className="text-xs leading-5 text-muted-foreground">
                    {section.description}
                </p>
            </CardHeader>
            {section.rows.length > 0 && (
                <CardContent className="min-w-0 p-0">
                    <Table aria-label={section.title} className="table-fixed">
                        <TableHeader className="bg-secondary">
                            <TableRow>
                                {section.columns.map((column, index) => (
                                    <TableHead
                                        key={column}
                                        scope="col"
                                        className={`px-4 text-xs whitespace-normal text-primary ${index ? 'hidden lg:table-cell' : ''}`}
                                    >
                                        {column}
                                    </TableHead>
                                ))}
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {section.rows.map((row, rowIndex) => (
                                <TableRow key={rowIndex}>
                                    {row.map((value, index) => (
                                        <TableCell
                                            key={index}
                                            className={`px-4 py-3 align-top text-xs leading-5 [overflow-wrap:anywhere] whitespace-normal ${index ? 'hidden lg:table-cell' : 'font-medium'}`}
                                        >
                                            {display(value)}
                                            {index === 0 && (
                                                <dl className="mt-2 grid gap-2 font-normal lg:hidden">
                                                    {row
                                                        .slice(1)
                                                        .map(
                                                            (
                                                                cell,
                                                                cellIndex,
                                                            ) => (
                                                                <div
                                                                    key={
                                                                        cellIndex
                                                                    }
                                                                >
                                                                    <dt className="text-[11px] text-muted-foreground">
                                                                        {
                                                                            section
                                                                                .columns[
                                                                                cellIndex +
                                                                                    1
                                                                            ]
                                                                        }
                                                                    </dt>
                                                                    <dd>
                                                                        {display(
                                                                            cell,
                                                                        )}
                                                                    </dd>
                                                                </div>
                                                            ),
                                                        )}
                                                </dl>
                                            )}
                                        </TableCell>
                                    ))}
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </CardContent>
            )}
        </Card>
    );
}

function MonthlyExports({
    report,
    fingerprint,
}: {
    report: MonthlyReport;
    fingerprint: string;
}) {
    const [pending, setPending] = useState<'preview' | 'pdf' | 'xlsx' | null>(
        null,
    );
    const [preview, setPreview] = useState<string | null>(null);
    const [error, setError] = useState('');
    const [result, setResult] = useState('');
    const request = useRef<AbortController | null>(null);
    const previewTrigger = useRef<HTMLButtonElement | null>(null);
    useEffect(() => () => request.current?.abort(), []);
    useEffect(
        () => () => {
            if (preview) URL.revokeObjectURL(preview);
        },
        [preview],
    );
    async function prepare(mode: 'preview' | 'pdf' | 'xlsx') {
        if (pending || !report.period.available) return;
        const format = mode === 'xlsx' ? 'xlsx' : 'pdf';
        const controller = new AbortController();
        request.current = controller;
        setPending(mode);
        setError('');
        setResult('');
        try {
            const token = document.cookie
                .split('; ')
                .find((cookie) => cookie.startsWith('XSRF-TOKEN='))
                ?.slice(11);
            const response = await fetch(
                ReportController.monthlyDownload.url({
                    building: report.building.id,
                    month: report.month,
                    format,
                }),
                {
                    method: 'POST',
                    credentials: 'same-origin',
                    signal: controller.signal,
                    headers: {
                        Accept: 'application/json',
                        'Content-Type': 'application/json',
                        'X-XSRF-TOKEN': decodeURIComponent(token ?? ''),
                    },
                    body: JSON.stringify({ fingerprint }),
                },
            );
            if (!response.ok) {
                const body = await response.json().catch(() => null);
                throw new Error(
                    body?.errors?.report?.[0] ??
                        body?.errors?.fingerprint?.[0] ??
                        (response.status === 403
                            ? 'Your access changed. Refresh this page.'
                            : 'Report preparation failed. Refresh and try again.'),
                );
            }
            if (
                !response.headers
                    .get('content-type')
                    ?.includes(
                        format === 'pdf' ? 'application/pdf' : 'spreadsheetml',
                    )
            )
                throw new Error(
                    'Unexpected report response. Sign in again and retry.',
                );
            const blob = await response.blob();
            if (controller.signal.aborted) return;
            const url = URL.createObjectURL(blob);
            if (mode === 'preview') setPreview(url);
            else {
                const link = document.createElement('a');
                link.href = url;
                link.download =
                    response.headers
                        .get('content-disposition')
                        ?.match(/filename="([^"]+)"/)?.[1] ??
                    `qc-energy-${report.month}.${format}`;
                document.body.appendChild(link);
                link.click();
                link.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                setResult(
                    'Report prepared. Your browser has been asked to save the file.',
                );
            }
        } catch (error) {
            if (!controller.signal.aborted)
                setError(
                    error instanceof Error
                        ? error.message
                        : 'Report preparation failed. Please retry.',
                );
        } finally {
            if (!controller.signal.aborted) setPending(null);
        }
    }
    return (
        <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
                {(
                    [
                        {
                            mode: 'preview',
                            label: 'Print preview',
                            icon: Printer,
                        },
                        { mode: 'pdf', label: 'Download PDF', icon: FileText },
                        {
                            mode: 'xlsx',
                            label: 'Download Excel',
                            icon: FileSpreadsheet,
                        },
                    ] as const
                ).map(({ mode, label, icon: Icon }) => (
                    <Button
                        key={mode}
                        variant={mode === 'preview' ? 'default' : 'outline'}
                        size="sm"
                        disabled={!report.period.available || pending !== null}
                        onClick={() => prepare(mode)}
                        aria-busy={pending === mode}
                        ref={mode === 'preview' ? previewTrigger : undefined}
                        className="grow gap-1.5 text-xs sm:grow-0"
                    >
                        {pending === mode ? (
                            <LoaderCircle
                                aria-hidden="true"
                                className="size-4 animate-spin"
                            />
                        ) : (
                            <Icon aria-hidden="true" className="size-4" />
                        )}
                        {pending === mode ? 'Preparing…' : label}
                        {mode !== 'preview' && (
                            <Download aria-hidden="true" className="size-3.5" />
                        )}
                    </Button>
                ))}
            </div>
            <InputError message={error} role="alert" />
            {error && (
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => router.reload()}
                >
                    <RefreshCw aria-hidden="true" className="size-4" />
                    Refresh report sources
                </Button>
            )}
            {result && (
                <p role="status" className="text-xs text-primary">
                    {result}
                </p>
            )}
            <Dialog
                open={preview !== null}
                onOpenChange={(open) => {
                    if (!open) setPreview(null);
                }}
            >
                <DialogContent
                    className="flex max-h-[95dvh] w-[calc(100%-2rem)] min-w-0 flex-col overflow-hidden sm:max-w-5xl"
                    onCloseAutoFocus={(event) => {
                        event.preventDefault();
                        previewTrigger.current?.focus();
                    }}
                >
                    <DialogHeader>
                        <DialogTitle>
                            Print preview · {formatMonth(report.month)}
                        </DialogTitle>
                        <DialogDescription>
                            Use the PDF viewer’s print controls. On mobile, open
                            the PDF to print or save it. This prepared PDF
                            includes the reviewed report sections.
                        </DialogDescription>
                    </DialogHeader>
                    {preview && (
                        <iframe
                            src={preview}
                            title={`PDF print preview for ${formatMonth(report.month)}`}
                            className="h-[60dvh] min-h-48 w-full rounded border bg-muted"
                        />
                    )}
                    <DialogFooter className="gap-2">
                        {preview && (
                            <Button variant="outline" asChild>
                                <a
                                    href={preview}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                >
                                    <ExternalLink
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                    Open PDF
                                </a>
                            </Button>
                        )}
                        <DialogClose asChild>
                            <Button>Close preview</Button>
                        </DialogClose>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}

export default function MonthlyReportPage() {
    const { monthlyReport: report, fingerprint } = usePage()
        .props as unknown as {
        monthlyReport: MonthlyReport;
        fingerprint: string;
    };
    return (
        <>
            <Head title={`${formatMonth(report.month)} energy report`} />
            <div
                data-report-workspace
                className="flex min-w-0 flex-1 flex-col gap-5 px-4 pt-6 pb-10 sm:px-7"
            >
                <header className="space-y-3">
                    <Button
                        variant="ghost"
                        size="sm"
                        asChild
                        className="-ml-3 w-fit"
                    >
                        <Link
                            href={ReportController.index.url({
                                query: {
                                    building: report.building.code,
                                    year: report.month.slice(0, 4),
                                },
                            })}
                        >
                            <ArrowLeft aria-hidden="true" className="size-4" />
                            Monthly Reports
                        </Link>
                    </Button>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="secondary">Internal use</Badge>
                        <Badge variant="outline">{report.period.state}</Badge>
                    </div>
                    <div>
                        <div className="flex items-start gap-2">
                            <h1 className="text-2xl leading-8 font-semibold sm:text-[29px] sm:leading-9">
                                {formatMonth(report.month)} energy report
                            </h1>
                            <InfoDialog
                                label="About this monthly report"
                                title="About this monthly report"
                                description="Period scope, availability and preparation safeguards."
                            >
                                <ul className="list-disc space-y-2 pl-5 leading-6">
                                    <li>
                                        Prepared from currently verified records
                                        for this building and month. Later
                                        corrections may supersede it.
                                    </li>
                                    <li>
                                        Forecast evidence uses the latest stored
                                        run trained through this month and
                                        targeting the next month. Its issuance
                                        date is disclosed. Changed training
                                        sources are withheld without another run
                                        or month being substituted.
                                    </li>
                                    <li>
                                        Recorded recommendations and accepted
                                        work belong to that run. Action status
                                        is current follow-up, rather than a
                                        month-end reconstruction.
                                    </li>
                                    <li>
                                        Missing renewable assessments and budget
                                        snapshots remain unavailable. Costs and
                                        cost-related advice follow your role.
                                    </li>
                                    <li>
                                        PDF, Excel and print preview use the
                                        same reviewed sections. Preparation
                                        rechecks access and sources, and records
                                        an internal audit with the period and
                                        file hash. It does not certify receipt
                                        or distribution.
                                    </li>
                                </ul>
                            </InfoDialog>
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">
                            {report.building.name}
                        </p>
                    </div>
                    <p className="text-xs leading-5 text-muted-foreground">
                        Prepared from currently verified records ·{' '}
                        {report.generatedAt} (UTC). Historical evidence retains
                        its original issuance date.
                    </p>
                </header>
                <MonthlyExports
                    key={fingerprint}
                    report={report}
                    fingerprint={fingerprint}
                />
                {!report.period.available && (
                    <p
                        role="status"
                        className="rounded-lg border bg-secondary px-4 py-3 text-sm leading-6"
                    >
                        {report.period.reason}
                    </p>
                )}
                {!report.canViewCost && (
                    <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                        <ShieldCheck
                            aria-hidden="true"
                            className="mt-0.5 size-4 shrink-0"
                        />
                        Cost fields and cost-related recommendations/actions are
                        excluded for your role.
                    </p>
                )}
                {report.issues.length > 0 && (
                    <div
                        role="status"
                        className="rounded-lg border bg-secondary px-4 py-3 text-xs leading-5"
                    >
                        <p className="font-semibold">Data notices</p>
                        <ul className="mt-1 list-disc space-y-1 pl-4">
                            {report.issues.map((issue, index) => (
                                <li key={index}>{issue.message}</li>
                            ))}
                        </ul>
                    </div>
                )}
                <div className="grid min-w-0 auto-rows-fr grid-cols-2 gap-3 xl:grid-cols-4 [&>[data-slot=card]]:py-0">
                    <MetricCard
                        compact
                        title="Electricity consumption"
                        value={
                            report.analytics
                                ? `${display(report.analytics.kwh)} kWh`
                                : 'Unavailable'
                        }
                        description="Complete verified building total"
                        icon={Zap}
                    />
                    <MetricCard
                        compact
                        title="Billed demand"
                        value={
                            report.analytics?.billedDemandKw != null
                                ? `${display(report.analytics.billedDemandKw)} kW`
                                : 'Unavailable'
                        }
                        description="Single-meter bill measure; interval peak unknown"
                        icon={ChartNoAxesCombined}
                    />
                    <MetricCard
                        compact
                        title={
                            report.canViewCost
                                ? 'Recorded cost'
                                : 'Verified records'
                        }
                        value={
                            report.canViewCost
                                ? report.analytics?.costPhp != null
                                    ? `₱${report.analytics.costPhp.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                                    : 'Unavailable'
                                : report.period.verifiedRecords
                        }
                        description={
                            report.canViewCost
                                ? 'Actual recorded cost for all required meters'
                                : 'Verified meter records for this month'
                        }
                        icon={report.canViewCost ? Banknote : FileCheck2}
                    />
                    <MetricCard
                        compact
                        title="Next-month forecast"
                        value={
                            report.forecast?.sourceCurrent
                                ? `${display(report.forecast.predictionKwh)} kWh`
                                : 'Unavailable'
                        }
                        description={
                            report.forecast
                                ? `Stored run targeting ${formatMonth(report.forecast.targetMonth)}`
                                : 'No applicable source-valid stored run'
                        }
                        icon={TrendingUp}
                    />
                </div>
                {report.sections.map((section) => (
                    <ReportContent key={section.id} section={section} />
                ))}
                <EnergyFooter />
            </div>
        </>
    );
}
