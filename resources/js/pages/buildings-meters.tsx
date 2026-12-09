import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { Building2, CircleCheck, CirclePause, Gauge, Info } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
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
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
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
import BuildingsController from '@/actions/App/Http/Controllers/BuildingsController';
import { buildingsMeters } from '@/routes';
import type { BuildingRow, MeterRow, RegistryData } from '@/types';

export default function BuildingsMeters() {
    const {
        buildings,
        counts,
        buildingOptions,
        filters,
        pagination,
        selectedBuildingCode,
        canManage,
    } = usePage().props as unknown as RegistryData;
    const isFacilities =
        usePage().props.auth.user.role === 'facilities_personnel';

    const [aboutOpen, setAboutOpen] = useState(false);
    const [buildingDialogOpen, setBuildingDialogOpen] = useState(false);
    const [meterDialogOpen, setMeterDialogOpen] = useState(false);
    const [editingBuildingId, setEditingBuildingId] = useState<number | null>(
        null,
    );
    const [editingMeterId, setEditingMeterId] = useState<number | null>(null);
    const [removal, setRemoval] = useState<{
        kind: 'building' | 'meter';
        id: number;
        label: string;
    } | null>(null);
    const removalForm = useForm({ registry: '' });
    const [search, setSearch] = useState(filters.search);
    const [buildingFilter, setBuildingFilter] = useState(
        selectedBuildingCode ?? 'all',
    );
    const [meterStatusFilter, setMeterStatusFilter] = useState(
        filters.meterStatus,
    );
    const visibleBuildings = buildings;

    const buildingForm = useForm({
        name: '',
        code: '',
        floor_area_m2: '',
        operating_hours: '',
        notes: '',
        register_meter: true,
        meralco_account_ref: '',
        tariff_class: '',
        meter_status: 'active',
    });

    const meterForm = useForm({
        building_id: '',
        meralco_account_ref: '',
        tariff_class: '',
        status: 'active',
    });

    const summaries = [
        {
            title: 'Total Buildings',
            count: counts.totalBuildings,
            icon: Building2,
            description: 'Buildings in your accessible registry.',
        },
        {
            title: 'Total Meters',
            count: counts.totalMeters,
            icon: Gauge,
            description: 'Registered meters across these buildings.',
        },
        {
            title: 'Active Meters',
            count: counts.activeMeters,
            icon: CircleCheck,
            description: 'Meters currently marked active.',
        },
        {
            title: 'Inactive Meters',
            count: counts.inactiveMeters,
            icon: CirclePause,
            description: 'Meters currently marked inactive.',
        },
    ];

    const openBuilding = (building?: BuildingRow) => {
        buildingForm.clearErrors();
        setEditingBuildingId(building?.id ?? null);
        buildingForm.setData({
            name: building?.name ?? '',
            code: building?.code ?? '',
            floor_area_m2:
                building?.floorAreaM2 == null
                    ? ''
                    : String(building.floorAreaM2),
            operating_hours: building?.operatingHours ?? '',
            notes: building?.notes ?? '',
            register_meter: !building,
            meralco_account_ref: '',
            tariff_class: '',
            meter_status: 'active',
        });
        setBuildingDialogOpen(true);
    };

    const openMeter = (building?: BuildingRow, meter?: MeterRow) => {
        meterForm.clearErrors();
        setEditingMeterId(meter?.id ?? null);
        meterForm.setData({
            building_id: building ? String(building.id) : '',
            meralco_account_ref: '',
            tariff_class: meter?.tariffClass ?? '',
            status: meter?.status ?? 'active',
        });
        setMeterDialogOpen(true);
    };

    const registerBuilding = () => {
        if (buildingForm.processing) return;
        const options = {
            onSuccess: () => {
                buildingForm.reset();
                setBuildingDialogOpen(false);
                toast.success(
                    editingBuildingId
                        ? buildingForm.data.register_meter
                            ? 'Building updated and meter added.'
                            : 'Building updated.'
                        : buildingForm.data.register_meter
                          ? 'Building and meter registered.'
                          : 'Building registered.',
                );
            },
        };
        if (editingBuildingId !== null) {
            buildingForm.patch(
                BuildingsController.update(editingBuildingId).url,
                options,
            );
        } else {
            buildingForm.post(BuildingsController.store.form().action, options);
        }
    };

    const registerMeter = () => {
        if (meterForm.processing) return;
        const options = {
            onSuccess: () => {
                meterForm.reset();
                setMeterDialogOpen(false);
                toast.success(
                    editingMeterId ? 'Meter updated.' : 'Meter registered.',
                );
            },
        };
        if (editingMeterId !== null) {
            meterForm.patch(
                BuildingsController.updateMeter(editingMeterId).url,
                options,
            );
        } else {
            meterForm.post(
                BuildingsController.storeMeter.form().action,
                options,
            );
        }
    };

    const removeEntry = () => {
        if (!removal) return;
        const action =
            removal.kind === 'building'
                ? BuildingsController.destroy(removal.id)
                : BuildingsController.destroyMeter(removal.id);
        removalForm.delete(action.url, {
            onSuccess: () => {
                setRemoval(null);
                toast.success('Registry entry removed.');
            },
        });
    };

    const confirmRemoval = (
        kind: 'building' | 'meter',
        id: number,
        label: string,
    ) => {
        removalForm.clearErrors();
        setRemoval({ kind, id, label });
    };

    const applyFilters = () => {
        router.get(
            buildingsMeters(),
            {
                ...(search.trim() ? { search: search.trim() } : {}),
                ...(buildingFilter !== 'all'
                    ? { building: buildingFilter }
                    : {}),
                ...(meterStatusFilter !== 'all'
                    ? { meter_status: meterStatusFilter }
                    : {}),
            },
            { preserveScroll: true },
        );
    };
    const resetFilters = () => {
        setSearch('');
        setBuildingFilter('all');
        setMeterStatusFilter('all');
        router.get(buildingsMeters(), {}, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Buildings & Meters" />
            <div className="flex flex-1 flex-col gap-6 px-7 pt-6 pb-10">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <p className="text-[11px] font-bold tracking-[0.06em] text-[#2e61a1] uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold text-[#1c2b40]">
                                Buildings &amp; Meters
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
                        {isFacilities && (
                            <p className="mt-2 text-[12px] text-muted-foreground">
                                Assigned Building Operations • Facilities
                                Personnel
                            </p>
                        )}
                    </div>
                    {canManage && (
                        <div className="flex items-center gap-2.5">
                            <Button
                                className="h-10 rounded-[9px] bg-primary px-4 text-[12px] font-semibold"
                                onClick={() => openBuilding()}
                            >
                                + Add building
                            </Button>
                        </div>
                    )}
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

                <Card className="rounded-[13px] border-border bg-card">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-[17px] font-semibold text-[#1c2b40]">
                            Building registry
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
                                <Label htmlFor="registry-search">
                                    Search name or code
                                </Label>
                                <Input
                                    id="registry-search"
                                    className="h-10"
                                    maxLength={100}
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                />
                            </div>
                            <div className="min-w-0 flex-[1_1_180px] space-y-1">
                                <Label htmlFor="registry-building">
                                    {isFacilities
                                        ? 'Assigned building'
                                        : 'Building'}
                                </Label>
                                <Select
                                    value={buildingFilter}
                                    onValueChange={setBuildingFilter}
                                >
                                    <SelectTrigger
                                        id="registry-building"
                                        className="h-10 w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All buildings
                                        </SelectItem>
                                        {buildingOptions.map((building) => (
                                            <SelectItem
                                                key={building.code}
                                                value={building.code}
                                            >
                                                {building.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="min-w-0 flex-[1_1_180px] space-y-1">
                                <Label htmlFor="registry-meter-status">
                                    Meter status
                                </Label>
                                <Select
                                    value={meterStatusFilter}
                                    onValueChange={setMeterStatusFilter}
                                >
                                    <SelectTrigger
                                        id="registry-meter-status"
                                        className="h-10 w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All statuses
                                        </SelectItem>
                                        <SelectItem value="active">
                                            With active meters
                                        </SelectItem>
                                        <SelectItem value="inactive">
                                            With inactive meters
                                        </SelectItem>
                                        <SelectItem value="unregistered">
                                            No registered meters
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="flex gap-2">
                                <Button type="submit" className="h-10">
                                    Apply
                                </Button>
                                <Button
                                    type="button"
                                    variant="outline"
                                    className="h-10"
                                    onClick={resetFilters}
                                >
                                    Reset
                                </Button>
                            </div>
                        </form>
                        <Table aria-label="Building and meter registry">
                            <TableHeader>
                                <TableRow className="border-0 hover:bg-transparent">
                                    <TableHead className="h-10 rounded-l-[6px] bg-[#eff4fb] px-3 text-[11px] font-semibold text-primary">
                                        Building
                                    </TableHead>
                                    <TableHead className="h-10 bg-[#eff4fb] px-3 text-[11px] font-semibold text-primary">
                                        Code
                                    </TableHead>
                                    <TableHead className="h-10 bg-[#eff4fb] px-3 text-[11px] font-semibold text-primary">
                                        Floor area
                                    </TableHead>
                                    <TableHead className="h-10 bg-[#eff4fb] px-3 text-[11px] font-semibold text-primary">
                                        Account reference
                                    </TableHead>
                                    <TableHead className="h-10 rounded-r-[6px] bg-[#eff4fb] px-3 text-[11px] font-semibold text-primary">
                                        Data coverage
                                    </TableHead>
                                    {canManage && (
                                        <TableHead className="h-10 bg-secondary px-3 text-[11px] font-semibold text-primary">
                                            Actions
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleBuildings.length === 0 && (
                                    <TableRow>
                                        <TableCell
                                            colSpan={canManage ? 6 : 5}
                                            className="py-6 text-center text-muted-foreground"
                                        >
                                            {isFacilities
                                                ? 'No matching assigned buildings.'
                                                : 'No matching buildings.'}
                                        </TableCell>
                                    </TableRow>
                                )}
                                {visibleBuildings.map((building) => (
                                    <TableRow
                                        key={building.id}
                                        className="border-0 hover:bg-transparent"
                                    >
                                        <TableCell className="h-11 px-3 text-[12px] text-[#1c2b40]">
                                            {building.name}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-[#1c2b40]">
                                            {building.code}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-[#1c2b40]">
                                            {building.floorAreaM2 === null
                                                ? 'Not provided'
                                                : `${building.floorAreaM2} m²`}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-[#1c2b40]">
                                            {building.meters.length === 0 ? (
                                                'Not registered'
                                            ) : (
                                                <ul className="space-y-2">
                                                    {building.meters.map(
                                                        (meter) => (
                                                            <li key={meter.id}>
                                                                <span>
                                                                    {
                                                                        meter.accountRefMasked
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {
                                                                        meter.status
                                                                    }
                                                                </span>
                                                                {canManage && (
                                                                    <div className="flex gap-2">
                                                                        <Button
                                                                            variant="link"
                                                                            size="sm"
                                                                            className="h-auto p-0 text-xs"
                                                                            onClick={() =>
                                                                                openMeter(
                                                                                    building,
                                                                                    meter,
                                                                                )
                                                                            }
                                                                            aria-label={`Edit meter ${meter.accountRefMasked}`}
                                                                        >
                                                                            Edit
                                                                        </Button>
                                                                        <Button
                                                                            variant="link"
                                                                            size="sm"
                                                                            className="h-auto p-0 text-xs text-destructive"
                                                                            onClick={() =>
                                                                                confirmRemoval(
                                                                                    'meter',
                                                                                    meter.id,
                                                                                    meter.accountRefMasked,
                                                                                )
                                                                            }
                                                                            aria-label={`Remove meter ${meter.accountRefMasked}`}
                                                                        >
                                                                            Remove
                                                                        </Button>
                                                                    </div>
                                                                )}
                                                            </li>
                                                        ),
                                                    )}
                                                </ul>
                                            )}
                                        </TableCell>
                                        <TableCell className="h-11 px-3 text-[12px] text-[#1c2b40]">
                                            {building.verifiedMonths} verified{' '}
                                            {building.verifiedMonths === 1
                                                ? 'month'
                                                : 'months'}
                                        </TableCell>
                                        {canManage && (
                                            <TableCell className="px-3">
                                                <div className="flex flex-wrap gap-2">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        onClick={() =>
                                                            openBuilding(
                                                                building,
                                                            )
                                                        }
                                                        aria-label={`Edit ${building.name}`}
                                                    >
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="text-destructive"
                                                        onClick={() =>
                                                            confirmRemoval(
                                                                'building',
                                                                building.id,
                                                                building.name,
                                                            )
                                                        }
                                                        aria-label={`Remove ${building.name}`}
                                                    >
                                                        Remove
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        )}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <nav
                            aria-label="Building registry pagination"
                            className="mt-5 flex flex-wrap items-center justify-between gap-3"
                        >
                            <p className="text-sm text-muted-foreground">
                                Showing {pagination.from ?? 0}–
                                {pagination.to ?? 0} of {pagination.total}{' '}
                                buildings · Page {pagination.currentPage} of{' '}
                                {pagination.lastPage}
                            </p>
                            <div className="flex gap-2">
                                {pagination.prevPageUrl ? (
                                    <Button asChild variant="outline">
                                        <Link
                                            href={pagination.prevPageUrl}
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
                                {pagination.nextPageUrl ? (
                                    <Button asChild variant="outline">
                                        <Link
                                            href={pagination.nextPageUrl}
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

                <div className="rounded-[9px] bg-[#eff4fb] px-6 py-4">
                    <p className="text-[14px] font-semibold text-primary">
                        Building-level governance
                    </p>
                    <p className="mt-1 text-[12px] leading-4.5 text-[#52647e]">
                        Facilities access is assigned per building; account
                        references are restricted. Additional buildings can be
                        onboarded without changing the hierarchy.
                    </p>
                </div>

                <footer className="border-t border-border pt-4 pb-2">
                    <p className="text-[11px] leading-4 text-muted-foreground">
                        QC Energy Intelligence • Quezon City Hall Energy
                        Analytics, Forecasting, and Decision Support System.
                        Reference: technical proposal dated October 25, 2026.
                    </p>
                </footer>
            </div>

            <Dialog open={aboutOpen} onOpenChange={setAboutOpen}>
                <DialogContent className="max-h-[90dvh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>About Buildings &amp; Meters</DialogTitle>
                        <DialogDescription>
                            Manage City Hall building details and their linked
                            electricity meters in one registry.
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="list-disc space-y-3 pl-5 text-sm text-foreground">
                        <li>
                            View building details, meter status and verified
                            billing coverage.
                        </li>
                        <li>
                            Search and filter the registry. Summary cards count
                            the buildings and meters you can access.
                        </li>
                        <li>
                            Admins manage buildings and meters. Facilities
                            personnel can view only their assigned buildings.
                        </li>
                    </ul>
                    <p className="text-xs text-muted-foreground">
                        Meralco account references are masked in the registry.
                    </p>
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

            <Dialog
                open={buildingDialogOpen}
                onOpenChange={(open) => {
                    if (buildingForm.processing) return;
                    setBuildingDialogOpen(open);
                    if (!open) {
                        buildingForm.reset();
                        buildingForm.clearErrors();
                    }
                }}
            >
                <DialogContent className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
                    <DialogHeader className="shrink-0 px-6 pt-6 pr-12 pb-4">
                        <DialogTitle>
                            {editingBuildingId
                                ? 'Edit building'
                                : 'Add building'}
                        </DialogTitle>
                        <DialogDescription>
                            {editingBuildingId
                                ? 'Update building details and optionally add a meter in one save.'
                                : 'Set up a building and its first meter in one place.'}
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        id="building-form"
                        className="min-h-0 space-y-6 overflow-y-auto px-6 pb-6"
                        onSubmit={(event) => {
                            event.preventDefault();
                            registerBuilding();
                        }}
                    >
                        <fieldset
                            disabled={buildingForm.processing}
                            className="space-y-4"
                        >
                            <legend className="mb-3 text-sm font-semibold text-primary">
                                Building details
                            </legend>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="building-name">
                                        Building name
                                    </Label>
                                    <Input
                                        id="building-name"
                                        required
                                        maxLength={255}
                                        placeholder="e.g. Highrise Building"
                                        aria-invalid={
                                            !!buildingForm.errors.name
                                        }
                                        aria-describedby="building-name-error"
                                        value={buildingForm.data.name}
                                        onChange={(event) =>
                                            buildingForm.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                    />

                                    <InputError
                                        id="building-name-error"
                                        role="alert"
                                        message={buildingForm.errors.name}
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="building-code">
                                        Building code
                                    </Label>
                                    <Input
                                        id="building-code"
                                        required
                                        maxLength={32}
                                        pattern="[A-Z0-9_]+"
                                        placeholder="e.g. HIGHRISE"
                                        aria-invalid={
                                            !!buildingForm.errors.code
                                        }
                                        aria-describedby="building-code-hint building-code-error"
                                        value={buildingForm.data.code}
                                        onChange={(event) =>
                                            buildingForm.setData(
                                                'code',
                                                event.target.value.toUpperCase(),
                                            )
                                        }
                                    />
                                    <p
                                        id="building-code-hint"
                                        className="text-xs text-muted-foreground"
                                    >
                                        Use this same code in your monthly CSV
                                        uploads. Uppercase letters, numbers and
                                        underscores only.
                                    </p>
                                    <InputError
                                        id="building-code-error"
                                        role="alert"
                                        message={buildingForm.errors.code}
                                    />
                                </div>
                            </div>
                            <div className="mt-4 grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="building-floor-area-m2">
                                        Floor area (m²)
                                    </Label>
                                    <Input
                                        id="building-floor-area-m2"
                                        required
                                        type="number"
                                        min="0"
                                        max="9999999999.99"
                                        step="0.01"
                                        placeholder="e.g. 1280"
                                        aria-invalid={
                                            !!buildingForm.errors.floor_area_m2
                                        }
                                        aria-describedby="building-floor-area-m2-error"
                                        value={buildingForm.data.floor_area_m2}
                                        onChange={(event) =>
                                            buildingForm.setData(
                                                'floor_area_m2',
                                                event.target.value,
                                            )
                                        }
                                    />

                                    <InputError
                                        id="building-floor-area-m2-error"
                                        role="alert"
                                        message={
                                            buildingForm.errors.floor_area_m2
                                        }
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="building-operating-hours">
                                        Operating hours (optional)
                                    </Label>
                                    <Input
                                        id="building-operating-hours"
                                        maxLength={255}
                                        placeholder="e.g. Mon–Fri, 8 AM–5 PM"
                                        aria-invalid={
                                            !!buildingForm.errors
                                                .operating_hours
                                        }
                                        aria-describedby="building-operating-hours-error"
                                        value={
                                            buildingForm.data.operating_hours
                                        }
                                        onChange={(event) =>
                                            buildingForm.setData(
                                                'operating_hours',
                                                event.target.value,
                                            )
                                        }
                                    />

                                    <InputError
                                        id="building-operating-hours-error"
                                        role="alert"
                                        message={
                                            buildingForm.errors.operating_hours
                                        }
                                    />
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="building-notes">
                                        Notes (optional)
                                    </Label>
                                    <Input
                                        id="building-notes"
                                        maxLength={10000}
                                        placeholder="Additional building information"
                                        aria-invalid={
                                            !!buildingForm.errors.notes
                                        }
                                        aria-describedby="building-notes-error"
                                        value={buildingForm.data.notes}
                                        onChange={(event) =>
                                            buildingForm.setData(
                                                'notes',
                                                event.target.value,
                                            )
                                        }
                                    />

                                    <InputError
                                        id="building-notes-error"
                                        role="alert"
                                        message={buildingForm.errors.notes}
                                    />
                                </div>
                            </div>
                        </fieldset>
                        <fieldset
                            disabled={buildingForm.processing}
                            className="space-y-4 border-t pt-5"
                        >
                            <legend className="sr-only">Meter details</legend>
                            <div className="flex items-start gap-3">
                                <Checkbox
                                    id="register-first-meter"
                                    checked={buildingForm.data.register_meter}
                                    onCheckedChange={(checked) => {
                                        buildingForm.setData(
                                            'register_meter',
                                            checked === true,
                                        );
                                        buildingForm.clearErrors(
                                            'meralco_account_ref',
                                            'tariff_class',
                                            'meter_status',
                                        );
                                    }}
                                />
                                <div className="space-y-1">
                                    <Label
                                        htmlFor="register-first-meter"
                                        className="text-sm font-semibold text-primary"
                                    >
                                        {editingBuildingId
                                            ? 'Add a meter'
                                            : 'Add the first meter'}
                                    </Label>
                                    <p className="text-xs text-muted-foreground">
                                        Link a Meralco account to this building.
                                        You can add another meter later by
                                        editing the building.
                                    </p>
                                </div>
                            </div>
                            <InputError
                                role="alert"
                                message={buildingForm.errors.register_meter}
                            />
                            {buildingForm.data.register_meter && (
                                <div className="space-y-4 rounded-xl border bg-secondary/30 p-4">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="building-meralco-account-ref">
                                            Meralco account reference
                                        </Label>
                                        <Input
                                            id="building-meralco-account-ref"
                                            required
                                            maxLength={255}
                                            autoComplete="off"
                                            aria-invalid={
                                                !!buildingForm.errors
                                                    .meralco_account_ref
                                            }
                                            aria-describedby="building-meralco-account-ref-hint building-meralco-account-ref-error"
                                            value={
                                                buildingForm.data
                                                    .meralco_account_ref
                                            }
                                            onChange={(event) =>
                                                buildingForm.setData(
                                                    'meralco_account_ref',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                        <p
                                            id="building-meralco-account-ref-hint"
                                            className="text-xs text-muted-foreground"
                                        >
                                            Copy the reference from the billing
                                            statement. It will appear masked in
                                            the registry.
                                        </p>
                                        <InputError
                                            id="building-meralco-account-ref-error"
                                            role="alert"
                                            message={
                                                buildingForm.errors
                                                    .meralco_account_ref
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="building-tariff-class">
                                                Tariff class (optional)
                                            </Label>
                                            <Input
                                                id="building-tariff-class"
                                                maxLength={255}
                                                aria-invalid={
                                                    !!buildingForm.errors
                                                        .tariff_class
                                                }
                                                aria-describedby="building-tariff-class-hint building-tariff-class-error"
                                                value={
                                                    buildingForm.data
                                                        .tariff_class
                                                }
                                                onChange={(event) =>
                                                    buildingForm.setData(
                                                        'tariff_class',
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                            <p
                                                id="building-tariff-class-hint"
                                                className="text-xs text-muted-foreground"
                                            >
                                                Use the class on the bill, if
                                                available.
                                            </p>
                                            <InputError
                                                id="building-tariff-class-error"
                                                role="alert"
                                                message={
                                                    buildingForm.errors
                                                        .tariff_class
                                                }
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="building-meter-status">
                                                Meter status
                                            </Label>
                                            <Select
                                                value={
                                                    buildingForm.data
                                                        .meter_status
                                                }
                                                onValueChange={(value) =>
                                                    buildingForm.setData(
                                                        'meter_status',
                                                        value,
                                                    )
                                                }
                                            >
                                                <SelectTrigger
                                                    id="building-meter-status"
                                                    className="w-full"
                                                    aria-invalid={
                                                        !!buildingForm.errors
                                                            .meter_status
                                                    }
                                                    aria-describedby="building-meter-status-hint building-meter-status-error"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="active">
                                                        Active
                                                    </SelectItem>
                                                    <SelectItem value="inactive">
                                                        Inactive
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                            <p
                                                id="building-meter-status-hint"
                                                className="text-xs text-muted-foreground"
                                            >
                                                Use Active for a meter currently
                                                in service.
                                            </p>
                                            <InputError
                                                id="building-meter-status-error"
                                                role="alert"
                                                message={
                                                    buildingForm.errors
                                                        .meter_status
                                                }
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </fieldset>
                    </form>
                    <DialogFooter className="shrink-0 border-t bg-card px-6 py-4">
                        <Button
                            variant="outline"
                            disabled={buildingForm.processing}
                            onClick={() => {
                                setBuildingDialogOpen(false);
                                buildingForm.reset();
                                buildingForm.clearErrors();
                            }}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="building-form"
                            disabled={buildingForm.processing}
                        >
                            {buildingForm.processing
                                ? 'Saving…'
                                : editingBuildingId
                                  ? buildingForm.data.register_meter
                                      ? 'Save changes & add meter'
                                      : 'Save changes'
                                  : buildingForm.data.register_meter
                                    ? 'Save building & meter'
                                    : 'Save building'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Dialog
                open={meterDialogOpen}
                onOpenChange={(open) => {
                    if (!meterForm.processing) setMeterDialogOpen(open);
                }}
            >
                <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>
                            {editingMeterId ? 'Edit meter' : 'Add meter'}
                        </DialogTitle>
                        <DialogDescription>
                            Attach a Meralco account to a building. Account
                            references are confidential and only shown masked in
                            the UI.
                        </DialogDescription>
                    </DialogHeader>
                    <form
                        id="meter-form"
                        className="flex flex-col gap-3"
                        onSubmit={(event) => {
                            event.preventDefault();
                            registerMeter();
                        }}
                    >
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="meter-building">Building</Label>
                            <Input
                                id="meter-building"
                                readOnly
                                value={
                                    buildings.find(
                                        (building) =>
                                            String(building.id) ===
                                            meterForm.data.building_id,
                                    )?.name ?? ''
                                }
                            />
                            <InputError
                                id="meter-building-error"
                                role="alert"
                                message={meterForm.errors.building_id}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="meter-account-ref">
                                {editingMeterId
                                    ? 'Replacement account reference (optional)'
                                    : 'Meralco account reference'}
                            </Label>
                            <Input
                                id="meter-account-ref"
                                aria-invalid={
                                    !!meterForm.errors.meralco_account_ref
                                }
                                aria-describedby={
                                    meterForm.errors.meralco_account_ref
                                        ? 'meter-account-error'
                                        : undefined
                                }
                                value={meterForm.data.meralco_account_ref}
                                onChange={(event) =>
                                    meterForm.setData(
                                        'meralco_account_ref',
                                        event.target.value,
                                    )
                                }
                            />
                            {editingMeterId && (
                                <p className="text-xs text-muted-foreground">
                                    Leave blank to keep the existing reference.
                                </p>
                            )}
                            <InputError
                                id="meter-account-error"
                                role="alert"
                                message={meterForm.errors.meralco_account_ref}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="meter-tariff-class">
                                Tariff class (optional)
                            </Label>
                            <Input
                                id="meter-tariff-class"
                                aria-invalid={!!meterForm.errors.tariff_class}
                                aria-describedby={
                                    meterForm.errors.tariff_class
                                        ? 'meter-tariff-error'
                                        : undefined
                                }
                                value={meterForm.data.tariff_class}
                                onChange={(event) =>
                                    meterForm.setData(
                                        'tariff_class',
                                        event.target.value,
                                    )
                                }
                            />
                            <InputError
                                id="meter-tariff-error"
                                role="alert"
                                message={meterForm.errors.tariff_class}
                            />
                        </div>
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="meter-status">Status</Label>
                            <Select
                                value={meterForm.data.status}
                                onValueChange={(value) =>
                                    meterForm.setData('status', value)
                                }
                            >
                                <SelectTrigger
                                    id="meter-status"
                                    aria-invalid={!!meterForm.errors.status}
                                    aria-describedby={
                                        meterForm.errors.status
                                            ? 'meter-status-error'
                                            : undefined
                                    }
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="active">
                                        Active
                                    </SelectItem>
                                    <SelectItem value="inactive">
                                        Inactive
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError
                                id="meter-status-error"
                                role="alert"
                                message={meterForm.errors.status}
                            />
                        </div>
                    </form>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            onClick={() => setMeterDialogOpen(false)}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            form="meter-form"
                            disabled={meterForm.processing}
                        >
                            {meterForm.processing
                                ? 'Saving…'
                                : editingMeterId
                                  ? 'Save meter'
                                  : 'Save meter'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            <Dialog
                open={removal !== null}
                onOpenChange={(open) => {
                    if (!open && !removalForm.processing) setRemoval(null);
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Remove {removal?.kind}</DialogTitle>
                        <DialogDescription>
                            Remove {removal?.label} from the active registry?
                            Its stored row will be retained. Remove registered
                            meters before removing a building.
                        </DialogDescription>
                    </DialogHeader>
                    <InputError
                        role="alert"
                        message={removalForm.errors.registry}
                    />
                    <DialogFooter>
                        <Button
                            variant="outline"
                            disabled={removalForm.processing}
                            onClick={() => setRemoval(null)}
                        >
                            Cancel
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={removalForm.processing}
                            onClick={removeEntry}
                        >
                            {removalForm.processing
                                ? 'Removing…'
                                : 'Confirm removal'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    );
}
