import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Building2,
    ChevronLeft,
    ChevronRight,
    CircleCheck,
    CirclePause,
    Gauge,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';
import { InfoDialog, MetricCard } from '@/components/analytics-workspace';
import { EnergyFooter } from '@/components/energy-workspace';
import InputError from '@/components/input-error';
import RegistryMeterEditor, {
    type EditableMeter,
} from '@/components/registry-meter-editor';
import { Badge } from '@/components/ui/badge';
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
import type { BuildingRow, RegistryData } from '@/types';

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

    const [buildingDialogOpen, setBuildingDialogOpen] = useState(false);
    const [meterBusy, setMeterBusy] = useState(false);
    const [meterEditing, setMeterEditing] = useState(false);
    const [metersReady, setMetersReady] = useState(false);
    const [editingBuildingId, setEditingBuildingId] = useState<number | null>(
        null,
    );
    const [removal, setRemoval] = useState<{
        kind: 'building';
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
        meters: [] as EditableMeter[],
    });
    const setBuildingData = buildingForm.setData;
    const onMetersLoaded = useCallback(
        (meters: EditableMeter[]) => {
            setBuildingData('meters', meters);
            setMetersReady(true);
        },
        [setBuildingData],
    );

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
        setMetersReady(!building);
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
            meters: [],
        });
        setBuildingDialogOpen(true);
    };

    const registerBuilding = () => {
        if (
            buildingForm.processing ||
            meterBusy ||
            meterEditing ||
            !metersReady
        )
            return;
        const options = {
            onSuccess: () => {
                buildingForm.reset();
                setBuildingDialogOpen(false);
                toast.success(
                    editingBuildingId
                        ? 'Changes saved.'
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

    const removeEntry = () => {
        if (!removal) return;
        const action = BuildingsController.destroy(removal.id);
        removalForm.delete(action.url, {
            onSuccess: () => {
                setRemoval(null);
                toast.success('Registry entry removed.');
            },
        });
    };

    const confirmRemoval = (kind: 'building', id: number, label: string) => {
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
            <div
                data-registry-workspace
                className="flex min-w-0 flex-1 flex-col gap-6 px-4 pt-6 pb-10 sm:px-7"
            >
                <header className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                        <p className="text-[11px] font-bold tracking-[0.06em] text-primary uppercase">
                            QC Energy Intelligence • Workspace
                        </p>
                        <div className="mt-1.5 flex items-center gap-2">
                            <h1 className="text-[29px] leading-9 font-semibold">
                                Buildings &amp; Meters
                            </h1>
                            <InfoDialog
                                label="About this module"
                                title="About Buildings & Meters"
                                description="Building details, registered meters and verified billing coverage."
                            >
                                <ul className="list-disc space-y-2 pl-5 leading-6">
                                    <li>
                                        Search by building name or code, then
                                        apply the building and meter-status
                                        filters. Summary cards count your entire
                                        accessible registry, independently of
                                        table filters.
                                    </li>
                                    <li>
                                        Meter-status filters select buildings
                                        with the chosen status. Each building
                                        still lists all its registered meters.
                                    </li>
                                    <li>
                                        Coverage counts complete verified
                                        building months. Every required meter
                                        must have a verified record; partial
                                        building totals are excluded.
                                    </li>
                                    <li>
                                        Admins manage the registry. Energy
                                        Managers can view it, and Facilities
                                        personnel see only their assigned
                                        buildings. The list stays masked; Admins
                                        can view saved references inside Edit
                                        building.
                                    </li>
                                    <li>
                                        Buildings may share a Meralco account
                                        reference. Each meter keeps its own
                                        billing history; duplicate references
                                        within one building are blocked,
                                        including previously removed meters.
                                    </li>
                                    <li>
                                        Building removal requires its registered
                                        meters to be removed first. Meters with
                                        billing history remain protected; mark
                                        them inactive when no longer used.
                                    </li>
                                </ul>
                            </InfoDialog>
                        </div>
                        {isFacilities && (
                            <p className="mt-2 text-xs text-muted-foreground">
                                Assigned Building Operations • Facilities
                                Personnel
                            </p>
                        )}
                    </div>
                    {canManage && (
                        <Button
                            onClick={() => openBuilding()}
                            className="h-10 gap-1.5 rounded-[9px] px-4 text-[12px] font-semibold"
                        >
                            <Plus aria-hidden="true" className="size-4" />
                            Add building
                        </Button>
                    )}
                </header>

                <div className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    {summaries.map((summary) => (
                        <MetricCard
                            key={summary.title}
                            title={summary.title}
                            value={summary.count.toLocaleString('en-PH')}
                            description={summary.description}
                            icon={summary.icon}
                        />
                    ))}
                </div>

                <Card className="min-w-0 rounded-[13px] shadow-none">
                    <CardHeader>
                        <CardTitle
                            role="heading"
                            aria-level={2}
                            className="text-[17px]"
                        >
                            Building registry
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="min-w-0">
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
                                <div>
                                    <Input
                                        id="registry-search"
                                        className="h-10 bg-card"
                                        placeholder="Search by name or code"
                                        maxLength={100}
                                        value={search}
                                        onChange={(event) =>
                                            setSearch(event.target.value)
                                        }
                                    />
                                </div>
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
                                    disabled={buildingOptions.length === 0}
                                >
                                    <SelectTrigger
                                        id="registry-building"
                                        className="h-10 w-full bg-card"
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
                                        className="h-10 w-full bg-card"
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
                        <Table
                            aria-label="Building and meter registry"
                            className="table-fixed"
                        >
                            <TableHeader>
                                <TableRow className="hover:bg-transparent">
                                    <TableHead
                                        scope="col"
                                        className={`h-10 bg-secondary px-3 text-[11px] font-semibold text-primary ${canManage ? 'lg:w-[24%]' : 'lg:w-[28%]'}`}
                                    >
                                        Building
                                    </TableHead>
                                    <TableHead
                                        scope="col"
                                        className="hidden h-10 bg-secondary px-3 text-right text-[11px] font-semibold text-primary lg:table-cell lg:w-[14%]"
                                    >
                                        Floor area
                                    </TableHead>
                                    <TableHead
                                        scope="col"
                                        className={`hidden h-10 bg-secondary px-3 text-[11px] font-semibold text-primary lg:table-cell ${canManage ? 'lg:w-[29%]' : 'lg:w-[38%]'}`}
                                    >
                                        Registered meters
                                    </TableHead>
                                    <TableHead
                                        scope="col"
                                        className="hidden h-10 bg-secondary px-3 text-[11px] font-semibold whitespace-normal text-primary lg:table-cell"
                                    >
                                        Verified coverage
                                    </TableHead>
                                    {canManage && (
                                        <TableHead
                                            scope="col"
                                            className="hidden h-10 bg-secondary px-3 text-right text-[11px] font-semibold text-primary lg:table-cell lg:w-[19%]"
                                        >
                                            Actions
                                        </TableHead>
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {buildings.length === 0 && (
                                    <TableRow>
                                        <TableCell
                                            colSpan={canManage ? 5 : 4}
                                            className="px-4 py-8 text-sm whitespace-normal text-muted-foreground"
                                        >
                                            {buildingOptions.length === 0
                                                ? isFacilities
                                                    ? 'No buildings are assigned to your account. Contact your administrator about building access.'
                                                    : 'No registered buildings are available.'
                                                : 'No buildings match the applied filters. Try another name or code, or reset the filters.'}
                                        </TableCell>
                                    </TableRow>
                                )}
                                {buildings.map((building) => (
                                    <TableRow key={building.id}>
                                        <TableCell className="px-3 py-3 align-top [overflow-wrap:anywhere] whitespace-normal">
                                            <p className="text-sm font-semibold">
                                                {building.name}
                                            </p>
                                            <p className="mt-1 text-xs text-muted-foreground">
                                                {building.code}
                                            </p>
                                            <div className="mt-4 space-y-4 lg:hidden">
                                                <dl className="grid grid-cols-2 gap-3 text-xs">
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            Floor area
                                                        </dt>
                                                        <dd className="mt-1">
                                                            {floorArea(
                                                                building.floorAreaM2,
                                                            )}
                                                        </dd>
                                                    </div>
                                                    <div>
                                                        <dt className="text-muted-foreground">
                                                            Verified coverage
                                                        </dt>
                                                        <dd className="mt-1">
                                                            {
                                                                building.verifiedMonths
                                                            }{' '}
                                                            verified{' '}
                                                            {building.verifiedMonths ===
                                                            1
                                                                ? 'month'
                                                                : 'months'}
                                                        </dd>
                                                    </div>
                                                </dl>
                                                <div>
                                                    <p className="mb-2 text-xs text-muted-foreground">
                                                        Registered meters
                                                    </p>
                                                    <RegistryMeters
                                                        building={building}
                                                    />
                                                </div>
                                                {canManage && (
                                                    <BuildingActions
                                                        building={building}
                                                        onEdit={openBuilding}
                                                        onRemove={
                                                            confirmRemoval
                                                        }
                                                    />
                                                )}
                                            </div>
                                        </TableCell>
                                        <TableCell className="hidden px-3 py-3 text-right align-top text-xs [overflow-wrap:anywhere] whitespace-normal tabular-nums lg:table-cell">
                                            {floorArea(building.floorAreaM2)}
                                        </TableCell>
                                        <TableCell className="hidden px-3 py-3 align-top whitespace-normal lg:table-cell">
                                            <RegistryMeters
                                                building={building}
                                            />
                                        </TableCell>
                                        <TableCell className="hidden px-3 py-3 align-top whitespace-normal lg:table-cell">
                                            <p className="text-xs font-medium">
                                                {building.verifiedMonths}{' '}
                                                verified{' '}
                                                {building.verifiedMonths === 1
                                                    ? 'month'
                                                    : 'months'}
                                            </p>
                                        </TableCell>
                                        {canManage && (
                                            <TableCell className="hidden px-3 py-3 align-top lg:table-cell">
                                                <BuildingActions
                                                    building={building}
                                                    onEdit={openBuilding}
                                                    onRemove={confirmRemoval}
                                                    alignEnd
                                                />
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
                            <p className="text-xs text-muted-foreground">
                                Showing {pagination.from ?? 0}–
                                {pagination.to ?? 0} of {pagination.total}{' '}
                                buildings · Page {pagination.currentPage} of{' '}
                                {pagination.lastPage}
                            </p>
                            <div className="flex gap-2">
                                {pagination.prevPageUrl ? (
                                    <Button asChild variant="outline" size="sm">
                                        <Link
                                            href={pagination.prevPageUrl}
                                            preserveScroll
                                        >
                                            <ChevronLeft
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                            Previous
                                        </Link>
                                    </Button>
                                ) : (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled
                                    >
                                        <ChevronLeft
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                        Previous
                                    </Button>
                                )}
                                {pagination.nextPageUrl ? (
                                    <Button asChild variant="outline" size="sm">
                                        <Link
                                            href={pagination.nextPageUrl}
                                            preserveScroll
                                        >
                                            Next
                                            <ChevronRight
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </Link>
                                    </Button>
                                ) : (
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        disabled
                                    >
                                        Next
                                        <ChevronRight
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </Button>
                                )}
                            </div>
                        </nav>
                    </CardContent>
                </Card>
                <EnergyFooter />
            </div>

            <Dialog
                open={buildingDialogOpen}
                onOpenChange={(open) => {
                    if (buildingForm.processing || meterBusy) return;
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
                                ? 'Update the building and its saved meter details.'
                                : 'Set up a building and its first meter in one place.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 pb-6">
                        <form
                            id="building-form"
                            className="space-y-6"
                            onSubmit={(event) => {
                                event.preventDefault();
                                registerBuilding();
                            }}
                        >
                            <fieldset
                                disabled={buildingForm.processing || meterBusy}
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
                                            aria-describedby={
                                                buildingForm.errors.name
                                                    ? 'building-name-error'
                                                    : undefined
                                            }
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
                                            aria-describedby={
                                                buildingForm.errors.code
                                                    ? 'building-code-hint building-code-error'
                                                    : 'building-code-hint'
                                            }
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
                                            Use this same code in your monthly
                                            CSV uploads. Uppercase letters,
                                            numbers and underscores only.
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
                                                !!buildingForm.errors
                                                    .floor_area_m2
                                            }
                                            aria-describedby={
                                                buildingForm.errors
                                                    .floor_area_m2
                                                    ? 'building-floor-area-m2-error'
                                                    : undefined
                                            }
                                            value={
                                                buildingForm.data.floor_area_m2
                                            }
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
                                                buildingForm.errors
                                                    .floor_area_m2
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
                                            aria-describedby={
                                                buildingForm.errors
                                                    .operating_hours
                                                    ? 'building-operating-hours-error'
                                                    : undefined
                                            }
                                            value={
                                                buildingForm.data
                                                    .operating_hours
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
                                                buildingForm.errors
                                                    .operating_hours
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
                                            aria-describedby={
                                                buildingForm.errors.notes
                                                    ? 'building-notes-error'
                                                    : undefined
                                            }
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
                            {editingBuildingId === null ? (
                                <fieldset
                                    disabled={
                                        buildingForm.processing || meterBusy
                                    }
                                    className="space-y-4 border-t pt-5"
                                >
                                    <legend className="sr-only">
                                        Meter details
                                    </legend>
                                    <div className="flex items-start gap-3">
                                        <Checkbox
                                            id="register-first-meter"
                                            checked={
                                                buildingForm.data.register_meter
                                            }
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
                                                Add the first meter
                                            </Label>
                                            <p className="text-xs text-muted-foreground">
                                                Link a Meralco account to this
                                                building.
                                            </p>
                                        </div>
                                    </div>
                                    <InputError
                                        role="alert"
                                        message={
                                            buildingForm.errors.register_meter
                                        }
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
                                                    aria-describedby={
                                                        buildingForm.errors
                                                            .meralco_account_ref
                                                            ? 'building-meralco-account-ref-hint building-meralco-account-ref-error'
                                                            : 'building-meralco-account-ref-hint'
                                                    }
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
                                                    Copy the reference from the
                                                    billing statement. It will
                                                    appear masked in the
                                                    registry.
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
                                                            !!buildingForm
                                                                .errors
                                                                .tariff_class
                                                        }
                                                        aria-describedby={
                                                            buildingForm.errors
                                                                .tariff_class
                                                                ? 'building-tariff-class-hint building-tariff-class-error'
                                                                : 'building-tariff-class-hint'
                                                        }
                                                        value={
                                                            buildingForm.data
                                                                .tariff_class
                                                        }
                                                        onChange={(event) =>
                                                            buildingForm.setData(
                                                                'tariff_class',
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                    />
                                                    <p
                                                        id="building-tariff-class-hint"
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        Use the class on the
                                                        bill, if available.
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
                                                        onValueChange={(
                                                            value,
                                                        ) =>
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
                                                                !!buildingForm
                                                                    .errors
                                                                    .meter_status
                                                            }
                                                            aria-describedby={
                                                                buildingForm
                                                                    .errors
                                                                    .meter_status
                                                                    ? 'building-meter-status-hint building-meter-status-error'
                                                                    : 'building-meter-status-hint'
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
                                                    <p
                                                        id="building-meter-status-hint"
                                                        className="text-xs text-muted-foreground"
                                                    >
                                                        Use Active for a meter
                                                        currently in service.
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
                            ) : (
                                buildingDialogOpen && (
                                    <RegistryMeterEditor
                                        key={editingBuildingId}
                                        buildingId={editingBuildingId}
                                        disabled={
                                            buildingForm.processing || meterBusy
                                        }
                                        meters={buildingForm.data.meters}
                                        errors={
                                            buildingForm.errors as Record<
                                                string,
                                                string | undefined
                                            >
                                        }
                                        onLoaded={onMetersLoaded}
                                        onChange={(meters) =>
                                            buildingForm.setData(
                                                'meters',
                                                meters,
                                            )
                                        }
                                        onBusyChange={setMeterBusy}
                                        onConfirmingChange={setMeterEditing}
                                    />
                                )
                            )}
                        </form>
                    </div>
                    <DialogFooter className="shrink-0 border-t bg-card px-6 py-4">
                        <Button
                            variant="outline"
                            disabled={buildingForm.processing || meterBusy}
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
                            disabled={
                                buildingForm.processing ||
                                meterBusy ||
                                meterEditing ||
                                !metersReady
                            }
                        >
                            {buildingForm.processing
                                ? 'Saving…'
                                : editingBuildingId
                                  ? 'Save changes'
                                  : buildingForm.data.register_meter
                                    ? 'Save building & meter'
                                    : 'Save building'}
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
                            Its stored row will be retained. Buildings with
                            registered meters cannot be removed. Meters with
                            billing history must be retained; mark them inactive
                            when no longer used.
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

function floorArea(value: number | null) {
    return value === null
        ? 'Not provided'
        : `${value.toLocaleString('en-PH', { maximumFractionDigits: 2 })} m²`;
}

type RemovalHandler = (kind: 'building', id: number, label: string) => void;
function RegistryMeters({ building }: { building: BuildingRow }) {
    if (!building.meters.length)
        return (
            <p className="text-xs text-muted-foreground">
                No registered meters
            </p>
        );
    return (
        <ul className="space-y-3">
            {building.meters.map((meter) => (
                <li key={meter.id} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium">
                            {meter.accountRefMasked}
                        </span>
                        <Badge
                            variant={
                                meter.status === 'active'
                                    ? 'secondary'
                                    : 'outline'
                            }
                        >
                            {meter.status === 'active' ? (
                                <CircleCheck
                                    aria-hidden="true"
                                    className="size-3"
                                />
                            ) : (
                                <CirclePause
                                    aria-hidden="true"
                                    className="size-3"
                                />
                            )}
                            {meter.status === 'active' ? 'Active' : 'Inactive'}
                        </Badge>
                    </div>
                    {meter.tariffClass && (
                        <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">
                            Tariff class: {meter.tariffClass}
                        </p>
                    )}
                </li>
            ))}
        </ul>
    );
}
function BuildingActions({
    building,
    onEdit,
    onRemove,
    alignEnd = false,
}: {
    building: BuildingRow;
    onEdit: (building: BuildingRow) => void;
    onRemove: RemovalHandler;
    alignEnd?: boolean;
}) {
    return (
        <div
            className={`flex flex-wrap gap-2 ${alignEnd ? 'justify-end' : ''}`}
        >
            <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs"
                onClick={() => onEdit(building)}
                aria-label={`Edit ${building.name}`}
            >
                <Pencil aria-hidden="true" className="size-3.5" />
                {alignEnd ? 'Edit' : 'Edit building'}
            </Button>
            <Button
                variant="outline"
                size="sm"
                className="gap-1.5 text-xs text-destructive-foreground"
                onClick={() => onRemove('building', building.id, building.name)}
                aria-label={`Remove ${building.name}`}
            >
                <Trash2 aria-hidden="true" className="size-3.5" />
                {alignEnd ? 'Remove' : 'Remove building'}
            </Button>
        </div>
    );
}
