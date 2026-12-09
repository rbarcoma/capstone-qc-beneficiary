import { Head, Link, router, usePage } from '@inertiajs/react';
import { CircleCheck, Clock3, FileClock, Files, Info } from 'lucide-react';
import { useState } from 'react';
import DataManagementController from '@/actions/App/Http/Controllers/DataManagementController';
import VerificationController from '@/actions/App/Http/Controllers/VerificationController';
import { MonthlyRecordActions } from '@/components/monthly-record-actions';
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
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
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
import type { DataManagementData } from '@/types';

type QueueData = Pick<
    DataManagementData,
    'buildings' | 'selectedBuildingCode' | 'latestVerifiedPeriod'
> & {
    metrics: {
        total: number;
        draft: number;
        verified: number;
        corrections: number;
    };
    filters: { search: string; year: string; status: string };
    years: string[];
    records: DataManagementData['records'] & {
        from: number | null;
        to: number | null;
        current_page: number;
        last_page: number;
    };
};

function formatPeriod(period: string | null) {
    return period
        ? new Intl.DateTimeFormat('en-PH', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
          }).format(new Date(`${period.slice(0, 7)}-01T00:00:00Z`))
        : 'No verified record';
}

function formatNumber(value: string) {
    return Number(value).toLocaleString('en-PH', { maximumFractionDigits: 3 });
}

export default function VerificationQueue() {
    const {
        buildings,
        selectedBuildingCode,
        latestVerifiedPeriod,
        records,
        metrics,
        filters,
        years,
    } = usePage().props as unknown as QueueData;
    const [aboutOpen, setAboutOpen] = useState(false);
    const [search, setSearch] = useState(filters.search);
    const [year, setYear] = useState(filters.year);
    const [status, setStatus] = useState(filters.status);
    const summaries = [
        {
            title: 'Total Records',
            count: metrics.total,
            icon: Files,
            description: 'Billing records for this building.',
        },
        {
            title: 'Pending Verification',
            count: metrics.draft,
            icon: Clock3,
            description: 'Draft records awaiting bill review.',
        },
        {
            title: 'Verified Records',
            count: metrics.verified,
            icon: CircleCheck,
            description: 'Records independently verified against bills.',
        },
        {
            title: 'Recorded Corrections',
            count: metrics.corrections,
            icon: FileClock,
            description: 'Logged corrections for this building.',
        },
    ];
    const applyFilters = () =>
        router.get(
            VerificationController.index.url(),
            {
                ...(selectedBuildingCode
                    ? { building: selectedBuildingCode }
                    : {}),
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(year ? { year } : {}),
                ...(status !== 'all' ? { status } : {}),
            },
            { preserveScroll: true },
        );
    const resetFilters = () => {
        setSearch('');
        setYear('');
        setStatus('all');
        router.get(
            VerificationController.index.url(),
            selectedBuildingCode ? { building: selectedBuildingCode } : {},
            { preserveScroll: true },
        );
    };
    return (
        <>
            <Head title="Verification Queue" />
            <div className="flex flex-1 flex-col gap-6 px-7 pt-6 pb-10">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.06em] text-[#2e61a1] uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold">
                                Verification Queue
                            </h1>
                            <Tooltip>
                                <TooltipTrigger asChild>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className="size-7 shrink-0 rounded-full text-muted-foreground hover:text-primary"
                                        aria-label="About this module"
                                        onClick={() => setAboutOpen(true)}
                                    >
                                        <Info
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </Button>
                                </TooltipTrigger>
                                <TooltipContent>
                                    About this module
                                </TooltipContent>
                            </Tooltip>
                        </div>
                    </div>
                    <Button
                        asChild
                        className="h-10 rounded-[9px] text-[12px] font-semibold"
                    >
                        <Link
                            href={DataManagementController.index({
                                query: { building: selectedBuildingCode },
                            })}
                        >
                            Open uploads
                        </Link>
                    </Button>
                </div>
                <div className="flex flex-wrap items-end gap-4">
                    <div className="space-y-1.5">
                        <Label
                            htmlFor="queue-building"
                            className="text-[10px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                        >
                            Building
                        </Label>
                        <Select
                            disabled={buildings.length === 0}
                            value={selectedBuildingCode ?? undefined}
                            onValueChange={(building) =>
                                router.get(VerificationController.index.url(), {
                                    building,
                                })
                            }
                        >
                            <SelectTrigger
                                id="queue-building"
                                className="h-10 w-[185px] rounded-[9px] bg-card text-[13px] font-bold"
                            >
                                <SelectValue placeholder="No buildings registered" />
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
                        <Label
                            htmlFor="queue-period"
                            className="text-[10px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                        >
                            Latest verified period
                        </Label>
                        <Input
                            id="queue-period"
                            readOnly
                            value={formatPeriod(latestVerifiedPeriod)}
                            className="h-10 w-[241px] rounded-[9px] bg-card text-[13px] font-bold"
                        />
                    </div>
                </div>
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
                                    {summary.count.toLocaleString()}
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
                        <CardTitle className="text-[17px] font-semibold">
                            Monthly verification queue
                        </CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form
                            className="mb-6 flex flex-wrap items-end gap-3"
                            onSubmit={(event) => {
                                event.preventDefault();
                                applyFilters();
                            }}
                        >
                            <div className="min-w-0 flex-[2_1_240px] space-y-1">
                                <Label htmlFor="queue-search">
                                    Search billing period
                                </Label>
                                <Input
                                    id="queue-search"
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
                                <Label htmlFor="queue-year">Year</Label>
                                <Select
                                    value={year || 'all'}
                                    onValueChange={(value) =>
                                        setYear(value === 'all' ? '' : value)
                                    }
                                >
                                    <SelectTrigger
                                        id="queue-year"
                                        className="h-10 w-full"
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
                            <div className="min-w-0 flex-[1_1_200px] space-y-1">
                                <Label htmlFor="queue-status">Status</Label>
                                <Select
                                    value={status}
                                    onValueChange={setStatus}
                                >
                                    <SelectTrigger
                                        id="queue-status"
                                        className="h-10 w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All statuses
                                        </SelectItem>
                                        <SelectItem value="draft">
                                            Pending verification (Draft)
                                        </SelectItem>
                                        <SelectItem value="verified">
                                            Verified
                                        </SelectItem>
                                        <SelectItem value="rejected">
                                            Rejected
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
                                    onClick={resetFilters}
                                >
                                    Reset
                                </Button>
                            </div>
                        </form>
                        <Table aria-label="Monthly verification queue">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Period',
                                        'Energy (kWh)',
                                        'Billed demand (kW)',
                                        'Status',
                                        'Reviewer action',
                                    ].map((label) => (
                                        <TableHead
                                            key={label}
                                            className={`h-10 bg-secondary px-3 text-[11px] font-semibold text-primary ${label.includes('(k') ? 'text-right' : ''}`}
                                        >
                                            {label}
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {records.data.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={5}
                                            className="py-5 text-[12px] text-muted-foreground"
                                        >
                                            No billing records match the
                                            selected filters.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    records.data.map((record) => (
                                        <TableRow key={record.id}>
                                            <TableCell className="text-xs">
                                                {formatPeriod(record.month)}
                                                <span className="block text-muted-foreground">
                                                    {record.meterLabel}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right text-xs tabular-nums">
                                                {formatNumber(record.kwh)}
                                            </TableCell>
                                            <TableCell className="text-right text-xs tabular-nums">
                                                {record.billedDemandKw === null
                                                    ? 'Not provided'
                                                    : formatNumber(
                                                          record.billedDemandKw,
                                                      )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">
                                                    {record.verificationStatus ===
                                                    'rejected'
                                                        ? 'Rejected'
                                                        : record.verificationStatus ===
                                                            'verified'
                                                          ? 'Verified'
                                                          : 'Draft'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <MonthlyRecordActions
                                                    record={record}
                                                />
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                        <nav
                            aria-label="Verification pagination"
                            className="mt-5 flex flex-wrap items-center justify-between gap-3"
                        >
                            <p className="text-sm text-muted-foreground">
                                Showing {records.from ?? 0}–{records.to ?? 0} of{' '}
                                {records.total} records · Page{' '}
                                {records.current_page} of {records.last_page}
                            </p>
                            <div className="flex gap-2">
                                {records.prev_page_url ? (
                                    <Button asChild variant="outline">
                                        <Link
                                            href={records.prev_page_url}
                                            preserveScroll
                                        >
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
                                        <Link
                                            href={records.next_page_url}
                                            preserveScroll
                                        >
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
                    </CardContent>
                </Card>
                <div className="rounded-[9px] bg-[#fff5e3] px-6 py-4">
                    <p className="text-[14px] font-semibold text-primary">
                        Verification protects forecast quality
                    </p>
                    <p className="mt-1 text-[12px] leading-4.5 text-[#52647e]">
                        Check totals against the original billing statement. A
                        different person must verify the latest entered or
                        corrected values. Corrections retain previous values and
                        return the record to Draft. Forecast eligibility will be
                        assessed by the forecasting module.
                    </p>
                </div>
                <footer className="border-t border-border pt-4 text-[11px] text-muted-foreground">
                    QC Energy Intelligence • Quezon City Hall Energy Analytics,
                    Forecasting, and Decision Support System. Reference:
                    technical proposal dated October 25, 2026.
                </footer>
            </div>
            <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>About Verification Queue</DialogTitle>
                        <DialogDescription>
                            Review monthly billing records against the original
                            bill before they are used in analytics and
                            forecasting.
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="list-disc space-y-3 pl-5 text-sm text-foreground">
                        <li>
                            Select a building to see its record totals, latest
                            verified period and correction count.
                        </li>
                        <li>
                            Pending verification means Draft. A different Admin
                            or Energy Manager must confirm the latest entered
                            values.
                        </li>
                        <li>
                            Use Review, Edit and View to verify records, record
                            corrections with reasons and inspect history.
                            Existing rejection and removal controls remain
                            available where permitted.
                        </li>
                        <li>
                            Search by billing period and filter by year or
                            status. Summary cards always describe the selected
                            building.
                        </li>
                    </ul>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setAboutOpen(false)}
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
