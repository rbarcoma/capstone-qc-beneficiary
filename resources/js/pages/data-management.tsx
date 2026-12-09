import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Download, Info } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import DataManagementController from '@/actions/App/Http/Controllers/DataManagementController';
import InputError from '@/components/input-error';
import { SyntheticDemoPreview } from '@/components/synthetic-demo-preview';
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
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import type { DataManagementData } from '@/types';

const valueFields = [
    { key: 'kwh', label: 'Energy kWh', step: '0.001' },
    {
        key: 'billed_demand_kw',
        label: 'Billed demand kW (optional)',
        step: '0.001',
    },
    { key: 'cost_php', label: 'Cost PHP (optional)', step: '0.01' },
    {
        key: 'power_factor',
        label: 'Power factor (optional, 0–1)',
        step: '0.0001',
    },
] as const;

const csvTemplateExample = [
    ['building_code', 'Required', 'HIGHRISE'],
    ['month', 'Required', '2026-10-01'],
    ['kwh', 'Required', '960'],
    ['billed_demand_kw', 'Recommended', '1300.000'],
    ['cost_php', 'Optional', '125000'],
    ['power_factor', 'Optional', '0.99'],
    ['notes', 'Optional', 'Example only'],
] as const;

function formatPeriod(period: string | null) {
    return period
        ? new Intl.DateTimeFormat('en-PH', {
              month: 'long',
              year: 'numeric',
              timeZone: 'UTC',
          }).format(new Date(`${period.slice(0, 7)}-01T00:00:00Z`))
        : 'No verified record';
}

export default function DataManagement() {
    const {
        buildings,
        selectedBuildingCode,
        latestVerifiedPeriod,
        records,
        filters,
        years,
        intakeResult,
        demoRequested,
    } = usePage().props as unknown as DataManagementData;
    const selected = buildings.find(
        (building) => building.code === selectedBuildingCode,
    );
    const upload = useForm<{ csv: File | null }>({ csv: null });
    const fileInput = useRef<HTMLInputElement>(null);
    const [search, setSearch] = useState(filters.search);
    const [year, setYear] = useState(filters.year);
    const [status, setStatus] = useState(filters.status);
    const [aboutOpen, setAboutOpen] = useState(false);
    const [safeguardsOpen, setSafeguardsOpen] = useState(false);
    const [templateOpen, setTemplateOpen] = useState(false);
    const [uploadOpen, setUploadOpen] = useState(false);
    const [manualOpen, setManualOpen] = useState(false);
    const [showDemo, setShowDemo] = useState(demoRequested);
    const manual = useForm({
        meter_id: '',
        month: '',
        kwh: '',
        billed_demand_kw: '',
        cost_php: '',
        power_factor: '',
        notes: '',
    });

    const openManual = () => {
        manual.reset();
        manual.clearErrors();
        manual.setData(
            'meter_id',
            selected?.meters.length === 1 ? String(selected.meters[0].id) : '',
        );
        setManualOpen(true);
    };

    const applyFilters = () =>
        router.get(
            DataManagementController.index.url(),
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
            DataManagementController.index.url(),
            selectedBuildingCode ? { building: selectedBuildingCode } : {},
            { preserveScroll: true },
        );
    };

    return (
        <>
            <Head title="Data Management" />
            <div className="flex flex-1 flex-col gap-6 px-7 pt-6 pb-10">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.06em] text-[#2e61a1] uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold">
                                Data Management
                            </h1>
                            <ModuleInfoButton
                                label="About this module"
                                onClick={() => setAboutOpen(true)}
                            />
                        </div>
                    </div>
                    <div className="flex flex-wrap gap-2.5">
                        <Button
                            asChild
                            variant="outline"
                            className="h-10 rounded-[9px] bg-card text-[12px] font-semibold text-primary"
                        >
                            <a href={DataManagementController.template.url()}>
                                Download CSV template
                            </a>
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap items-end gap-4">
                    <div className="flex flex-col gap-1.5">
                        <Label
                            htmlFor="data-building"
                            className="text-[10px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                        >
                            Building
                        </Label>
                        <Select
                            value={selectedBuildingCode ?? undefined}
                            disabled={buildings.length === 0}
                            onValueChange={(building) =>
                                router.get(
                                    DataManagementController.index.url(),
                                    { building },
                                    { preserveScroll: true },
                                )
                            }
                        >
                            <SelectTrigger
                                id="data-building"
                                className="h-10 w-[185px] rounded-[9px] bg-card text-[13px] font-bold"
                            >
                                <SelectValue placeholder="No assigned buildings" />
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
                    <div className="flex flex-col gap-1.5">
                        <Label
                            htmlFor="latest-verified"
                            className="text-[10px] font-bold tracking-[0.08em] text-muted-foreground uppercase"
                        >
                            Latest verified period
                        </Label>
                        <Input
                            id="latest-verified"
                            readOnly
                            value={formatPeriod(latestVerifiedPeriod)}
                            className="h-10 w-[241px] rounded-[9px] bg-card text-[13px] font-bold"
                        />
                    </div>
                </div>

                {showDemo && (
                    <SyntheticDemoPreview onReset={() => setShowDemo(false)} />
                )}

                {intakeResult && (
                    <div
                        role="status"
                        className="rounded-[9px] border border-border bg-secondary p-4 text-sm"
                    >
                        <p>
                            {intakeResult.importedCount} monthly{' '}
                            {intakeResult.importedCount === 1
                                ? 'record saved'
                                : 'records saved'}{' '}
                            as Draft. Independent verification is required.
                        </p>
                        {intakeResult.warnings.map((warning) => (
                            <p key={warning} className="mt-2">
                                {warning}
                            </p>
                        ))}
                    </div>
                )}

                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <CardTitle className="text-[17px] font-semibold">
                                Uploaded billing records
                            </CardTitle>
                            <ModuleInfoButton
                                label="Input safeguards"
                                onClick={() => setSafeguardsOpen(true)}
                            />
                        </div>
                        <Button onClick={() => setUploadOpen(true)}>
                            + Upload dataset
                        </Button>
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
                                <Label htmlFor="billing-search">
                                    Search billing period
                                </Label>
                                <Input
                                    id="billing-search"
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
                                <Label htmlFor="billing-year">Year</Label>
                                <Select
                                    value={year || 'all'}
                                    onValueChange={(value) =>
                                        setYear(value === 'all' ? '' : value)
                                    }
                                >
                                    <SelectTrigger
                                        id="billing-year"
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
                                <Label htmlFor="billing-status">Status</Label>
                                <Select
                                    value={status}
                                    onValueChange={setStatus}
                                >
                                    <SelectTrigger
                                        id="billing-status"
                                        className="h-10 w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All Statuses
                                        </SelectItem>
                                        <SelectItem value="draft">
                                            Draft
                                        </SelectItem>
                                        <SelectItem value="verified">
                                            Verified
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
                        <Table aria-label="Monthly billing records">
                            <TableHeader>
                                <TableRow>
                                    {[
                                        'Period',
                                        'Energy kWh',
                                        'Demand kW',
                                        'Verification',
                                    ].map((label) => (
                                        <TableHead
                                            key={label}
                                            className="h-10 bg-secondary px-3 text-[11px] font-semibold text-primary"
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
                                            colSpan={4}
                                            className="py-5 text-[12px] text-muted-foreground"
                                        >
                                            No billing records match the
                                            selected building and filters. Try
                                            another billing period or reset the
                                            filters.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    records.data.map((record) => (
                                        <TableRow key={record.id}>
                                            <TableCell className="px-3 text-[12px]">
                                                {formatPeriod(record.month)}
                                                <span className="block text-muted-foreground">
                                                    {record.meterLabel}
                                                </span>
                                            </TableCell>
                                            <TableCell className="px-3 text-[12px]">
                                                {Number(
                                                    record.kwh,
                                                ).toLocaleString(undefined, {
                                                    maximumFractionDigits: 3,
                                                })}
                                            </TableCell>
                                            <TableCell className="px-3 text-[12px]">
                                                {record.billedDemandKw ??
                                                    'Not provided'}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">
                                                    {record.verificationStatus ===
                                                    'verified'
                                                        ? 'Verified'
                                                        : record.verificationStatus ===
                                                            'rejected'
                                                          ? 'Rejected'
                                                          : 'Draft'}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                        <nav
                            aria-label="Billing records pagination"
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
                <div className="rounded-[9px] bg-secondary px-6 py-4">
                    <p className="text-[14px] font-semibold text-primary">
                        Source specification
                    </p>
                    <p className="mt-1 text-[12px] leading-4.5 text-[#52647e]">
                        Appendix A of the proposed solution defines the monthly
                        data fields: building_code / month / kwh. Upload only
                        authorized billing data. Synthetic demo values must
                        remain isolated from official records.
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
                        <DialogTitle>About Data Management</DialogTitle>
                        <DialogDescription>
                            Upload or enter monthly electricity billing records
                            for your authorized buildings.
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="list-disc space-y-3 pl-5 text-sm text-foreground">
                        <li>
                            Select a building to view its uploaded billing
                            records and latest verified period.
                        </li>
                        <li>
                            Use Upload dataset to submit a monthly CSV or open
                            manual monthly entry. The CSV example explains the
                            template fields.
                        </li>
                        <li>
                            Uploads are validated by the server and saved as
                            Draft. A different authorized reviewer verifies the
                            values against the original bill in Verification
                            Queue.
                        </li>
                        <li>
                            Open Input safeguards beside Uploaded billing
                            records to review upload requirements. Building
                            access and confidential billing details follow your
                            existing permissions.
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
            <Dialog open={safeguardsOpen} onOpenChange={setSafeguardsOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Input safeguards</DialogTitle>
                        <DialogDescription>
                            Review these requirements before uploading your
                            dataset.
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="space-y-6 text-[12.5px]">
                        {[
                            'Invalid or duplicated periods reject the entire upload',
                            'Missing history is flagged; values are never filled silently',
                            'Incomplete current and future months are rejected',
                            'CSV mapping requires exactly one registered meter per building',
                            'Outliers require human bill review; no automatic correction',
                            'Records stay in Draft until independently verified',
                        ].map((text) => (
                            <li key={text} className="flex items-start gap-2.5">
                                <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#2e61a1]" />
                                {text}
                            </li>
                        ))}
                    </ul>
                    <p className="mt-6 text-xs text-muted-foreground">
                        Weather values are separate from this upload template.
                        No weather import runs here.
                    </p>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setSafeguardsOpen(false)}
                        >
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog
                open={uploadOpen}
                onOpenChange={(open) => {
                    if (upload.processing) return;
                    setUploadOpen(open);
                    if (!open) {
                        upload.reset();
                        upload.clearErrors();
                    }
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                    <DialogHeader className="pr-7">
                        <div className="flex items-center gap-2">
                            <DialogTitle className="min-w-0 leading-snug">
                                Upload monthly dataset
                            </DialogTitle>
                            <ModuleInfoButton
                                label="CSV template example"
                                onClick={() => setTemplateOpen(true)}
                            />
                            <Dialog
                                open={templateOpen}
                                onOpenChange={setTemplateOpen}
                            >
                                <DialogContent className="flex max-h-[90dvh] w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
                                    <DialogHeader className="shrink-0 px-6 pt-6 pr-12 pb-4">
                                        <DialogTitle className="flex items-center gap-2">
                                            <Info
                                                aria-hidden="true"
                                                className="size-5 shrink-0 text-primary"
                                            />
                                            CSV template (example)
                                        </DialogTitle>
                                        <DialogDescription>
                                            Use the template to prepare your
                                            monthly dataset. Replace the
                                            illustrative values with authorized
                                            billing data and use your registered
                                            building code.
                                        </DialogDescription>
                                    </DialogHeader>
                                    <div className="min-h-0 space-y-4 overflow-y-auto px-6 pb-6 text-sm">
                                        <p className="text-muted-foreground">
                                            Use UTF-8 CSV. Format month as
                                            YYYY-MM-01, for a completed billing
                                            month. Enter numbers without
                                            thousands separators.
                                        </p>
                                        <div className="min-w-0 rounded-xl border border-border bg-secondary/30">
                                            <Table
                                                aria-label="Illustrative CSV template example"
                                                className="min-w-[850px]"
                                            >
                                                <TableHeader>
                                                    <TableRow>
                                                        {csvTemplateExample.map(
                                                            ([
                                                                field,
                                                                requirement,
                                                            ]) => (
                                                                <TableHead
                                                                    key={field}
                                                                    className="bg-secondary px-3 py-3 text-xs text-primary"
                                                                >
                                                                    {field}
                                                                    <span className="mt-1 block font-normal text-muted-foreground">
                                                                        {
                                                                            requirement
                                                                        }
                                                                    </span>
                                                                </TableHead>
                                                            ),
                                                        )}
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    <TableRow>
                                                        {csvTemplateExample.map(
                                                            ([
                                                                field,
                                                                ,
                                                                value,
                                                            ]) => (
                                                                <TableCell
                                                                    key={field}
                                                                    className="px-3 py-4 text-xs"
                                                                >
                                                                    {value}
                                                                </TableCell>
                                                            ),
                                                        )}
                                                    </TableRow>
                                                </TableBody>
                                            </Table>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Example values are illustrative, not
                                            actual billing data. Energy is in
                                            kWh, billed demand in kW and cost in
                                            PHP. The download contains headers
                                            only.
                                        </p>
                                    </div>
                                    <DialogFooter className="shrink-0 border-t bg-card px-6 py-4 sm:justify-between">
                                        <Button asChild variant="outline">
                                            <a
                                                href={DataManagementController.template.url()}
                                            >
                                                <Download
                                                    aria-hidden="true"
                                                    className="size-4"
                                                />
                                                Download CSV Template
                                            </a>
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={() =>
                                                setTemplateOpen(false)
                                            }
                                        >
                                            Close
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        </div>
                        <DialogDescription>
                            Upload a monthly CSV dataset. Records are saved as
                            Draft for independent verification.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        onSubmit={(event) => {
                            event.preventDefault();
                            upload.post(
                                DataManagementController.importMethod.url(),
                                {
                                    forceFormData: true,
                                    preserveScroll: true,
                                    onSuccess: () => {
                                        setUploadOpen(false);
                                        upload.reset();
                                        if (fileInput.current)
                                            fileInput.current.value = '';
                                        toast.success(
                                            'Monthly records saved as drafts.',
                                        );
                                    },
                                },
                            );
                        }}
                    >
                        <div className="flex flex-col items-center gap-4 rounded-xl border-2 border-dashed border-[#adbfdd] bg-[#f7faff] px-5 py-10 text-center">
                            <span
                                aria-hidden="true"
                                className="text-[43px] leading-none text-[#2e61a1]"
                            >
                                ▧
                            </span>
                            <Label
                                htmlFor="monthly-csv"
                                className="text-[18px] font-semibold"
                            >
                                Select a monthly CSV dataset
                            </Label>
                            <div className="text-[14px] text-muted-foreground">
                                <p>
                                    Required: building_code, month, kwh.
                                    Recommended: billed_demand_kw.
                                </p>
                                <p>
                                    Optional: cost_php, power_factor and notes.
                                </p>
                            </div>
                            <Input
                                ref={fileInput}
                                id="monthly-csv"
                                type="file"
                                accept=".csv,text/csv"
                                className="max-w-sm bg-card"
                                onChange={(event) => {
                                    upload.clearErrors();
                                    upload.setData(
                                        'csv',
                                        event.target.files?.[0] ?? null,
                                    );
                                }}
                            />
                            <p className="text-[11px] text-muted-foreground">
                                Validated by the server. UTF-8 CSV, up to 2 MB
                                and 1,000 rows.
                            </p>
                        </div>
                        <ErrorList errors={upload.errors} />
                        <div className="mt-4 flex flex-wrap justify-end gap-2.5">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={openManual}
                                disabled={
                                    upload.processing ||
                                    !selected?.meters.length
                                }
                            >
                                Manual monthly entry
                            </Button>
                            <Button
                                type="submit"
                                disabled={
                                    !upload.data.csv ||
                                    upload.processing ||
                                    buildings.length === 0
                                }
                            >
                                {upload.processing
                                    ? 'Validating…'
                                    : 'Upload and validate'}
                            </Button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={manualOpen} onOpenChange={setManualOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Manual monthly entry</DialogTitle>
                        <DialogDescription>
                            Choose the meter for {selected?.name}. Entries are
                            saved as Draft.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        id="manual-entry"
                        className="space-y-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            manual.post(DataManagementController.store.url(), {
                                preserveScroll: true,
                                onSuccess: () => {
                                    setManualOpen(false);
                                    manual.reset();
                                    toast.success(
                                        'Monthly record saved as Draft.',
                                    );
                                },
                            });
                        }}
                    >
                        <div className="space-y-1.5">
                            <Label htmlFor="manual-meter">Meter</Label>
                            <Select
                                value={manual.data.meter_id || undefined}
                                onValueChange={(value) =>
                                    manual.setData('meter_id', value)
                                }
                            >
                                <SelectTrigger id="manual-meter">
                                    <SelectValue placeholder="Select a meter" />
                                </SelectTrigger>
                                <SelectContent>
                                    {selected?.meters.map((meter) => (
                                        <SelectItem
                                            key={meter.id}
                                            value={String(meter.id)}
                                        >
                                            #{meter.id} · {meter.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={manual.errors.meter_id} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="manual-month">Billing month</Label>
                            <Input
                                id="manual-month"
                                type="month"
                                required
                                value={manual.data.month.slice(0, 7)}
                                onChange={(event) =>
                                    manual.setData(
                                        'month',
                                        event.target.value
                                            ? `${event.target.value}-01`
                                            : '',
                                    )
                                }
                            />
                        </div>
                        {valueFields.map((field) => (
                            <div key={field.key} className="space-y-1.5">
                                <Label htmlFor={`manual-${field.key}`}>
                                    {field.label}
                                </Label>
                                <Input
                                    id={`manual-${field.key}`}
                                    type="number"
                                    min="0"
                                    step={field.step}
                                    max={
                                        field.key === 'power_factor'
                                            ? '1'
                                            : undefined
                                    }
                                    required={field.key === 'kwh'}
                                    value={manual.data[field.key]}
                                    onChange={(event) =>
                                        manual.setData(
                                            field.key,
                                            event.target.value,
                                        )
                                    }
                                />
                            </div>
                        ))}
                        <div className="space-y-1.5">
                            <Label htmlFor="manual-notes">
                                Notes (optional)
                            </Label>
                            <Input
                                id="manual-notes"
                                value={manual.data.notes}
                                onChange={(event) =>
                                    manual.setData('notes', event.target.value)
                                }
                            />
                        </div>
                        <ErrorList errors={manual.errors} />
                    </form>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setManualOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="manual-entry"
                            disabled={manual.processing}
                        >
                            {manual.processing ? 'Saving…' : 'Save draft'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}

function ErrorList({ errors }: { errors: Record<string, string> }) {
    return Object.keys(errors).length > 0 ? (
        <div
            role="alert"
            className="mt-3 rounded-lg border border-destructive p-3 text-sm text-destructive"
        >
            <p className="font-semibold">
                No records were saved. Fix the following:
            </p>
            <ul className="mt-1 list-inside list-disc">
                {Object.entries(errors).map(([key, message]) => (
                    <li key={key}>{message}</li>
                ))}
            </ul>
        </div>
    ) : null;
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
