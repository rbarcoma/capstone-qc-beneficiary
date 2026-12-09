<?php

namespace App\Http\Controllers;

use App\Models\Building;
use App\Models\Meter;
use App\Models\User;
use App\Services\BuildingDataset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class BuildingsController extends Controller
{
    /**
     * Admin Buildings & Meters registry (Figma frame `2024:176`).
     *
     * Accessible to Admin, Energy Manager and Facilities Personnel
     * (building-filtered for restricted roles). The frame's Add building /
     * Register meter forms do not exist in Figma (both "modal" frames only
     * restate the base page); forms use the project's shadcn dialog
     * conventions — a documented design gap.
     *
     * Meralco account references are confidential (proposal §9.1 / §12.1):
     * only masked values are sent to the frontend. Only Admin may manage
     * registry entries.
     */
    public function index(Request $request, BuildingDataset $pipeline): Response
    {
        /** @var User $user */
        $user = $request->user();

        $filters = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'meter_status' => ['nullable', Rule::in(['all', 'active', 'inactive', 'unregistered'])],
            'page' => ['nullable', 'integer', 'min:1'],
        ]);
        $search = trim($filters['search'] ?? '');
        $meterStatus = $filters['meter_status'] ?? 'all';
        $query = Building::query()
            ->with('meters')
            ->when(
                $user->role->isBuildingRestricted(),
                fn ($query) => $query->whereIn(
                    'id',
                    $user->allowedBuildingIds() ?? [],
                ),
            )
            ->orderBy('name')->orderBy('id');
        $buildings = (clone $query)->get();
        $selectedBuildingCode = $request->query('building');
        abort_unless($selectedBuildingCode === null || (is_string($selectedBuildingCode)
            && $buildings->contains('code', $selectedBuildingCode)), 404);
        $query->when($selectedBuildingCode !== null, fn ($q) => $q->where('code', $selectedBuildingCode));
        if ($search !== '') {
            // Search names/codes only: never query confidential account references.
            $query->where(fn ($q) => $q->whereRaw('LOCATE(?, name) > 0', [$search])->orWhereRaw('LOCATE(?, code) > 0', [$search]));
        }
        if ($meterStatus === 'unregistered') {
            $query->doesntHave('meters');
        } elseif (in_array($meterStatus, ['active', 'inactive'], true)) {
            $query->whereHas('meters', fn ($q) => $q->where('status', $meterStatus));
        }
        $page = $query->paginate(10)->withQueryString();

        $inspections = $buildings->mapWithKeys(fn (Building $building) => [$building->id => $pipeline->inspect($building)]);
        $rows = $page->getCollection()->map(fn (Building $building) => [
            'id' => $building->id,
            'name' => $building->name,
            'code' => $building->code,
            'floorAreaM2' => $building->floor_area_m2 === null ? null : (float) $building->floor_area_m2,
            'operatingHours' => $building->operating_hours,
            'notes' => $building->notes,
            'metersCount' => $building->meters->count(),
            'accountRefMasked' => $building->meters->first()?->maskedRef(),
            'meters' => $building->meters->map(fn (Meter $meter) => [
                'id' => $meter->id,
                'accountRefMasked' => $meter->maskedRef(),
                'tariffClass' => $meter->tariff_class,
                'status' => $meter->status,
            ]),
            'verifiedMonths' => $inspections[$building->id]['verified_periods'],
        ]);

        $meters = $buildings->flatMap(fn (Building $building) => $building->meters);

        return Inertia::render('buildings-meters', [
            'buildings' => $rows,
            'counts' => [
                'totalBuildings' => $buildings->count(), 'totalMeters' => $meters->count(),
                'activeMeters' => $meters->where('status', 'active')->count(),
                'inactiveMeters' => $meters->where('status', 'inactive')->count(),
            ],
            'buildingOptions' => $buildings->map(fn (Building $building) => $building->only(['id', 'name', 'code'])),
            'filters' => ['search' => $search, 'meterStatus' => $meterStatus],
            'pagination' => [
                'total' => $page->total(), 'from' => $page->firstItem(), 'to' => $page->lastItem(),
                'currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(),
                'prevPageUrl' => $page->previousPageUrl(), 'nextPageUrl' => $page->nextPageUrl(),
            ],
            'selectedBuildingCode' => $selectedBuildingCode,
            'canManage' => Gate::allows('manage', Building::class),
            'latestVerifiedPeriod' => $buildings->filter(fn (Building $building) => $selectedBuildingCode === null || $building->code === $selectedBuildingCode)
                ->flatMap(fn (Building $building) => array_column($inspections[$building->id]['rows'], 'month'))->max(),
        ]);
    }

    /**
     * Register a building (Admin only, policy `manage`).
     *
     * Attributes per proposal Table 9: name, code (HIGHRISE/TREASURY style),
     * floor area m², operating hours, notes.
     */
    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        $buildingData = $this->validateBuilding($request);
        $meterData = $this->validateNewMeter($request);

        DB::transaction(function () use ($request, $buildingData, $meterData) {
            $building = Building::create($buildingData);
            if ($request->boolean('register_meter')) {
                $building->meters()->create([
                    ...Arr::only($meterData, ['meralco_account_ref', 'tariff_class']),
                    'status' => $meterData['meter_status'],
                ]);
            }
        });

        return back();
    }

    public function update(Request $request, Building $building): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        $buildingData = $this->validateBuilding($request, $building);
        $meterData = $this->validateNewMeter($request);
        DB::transaction(function () use ($request, $building, $buildingData, $meterData) {
            $current = Building::lockForUpdate()->findOrFail($building->id);
            Gate::authorize('manage', Building::class);
            $current->update($buildingData);
            if ($request->boolean('register_meter')) {
                $current->meters()->create([
                    ...Arr::only($meterData, ['meralco_account_ref', 'tariff_class']),
                    'status' => $meterData['meter_status'],
                ]);
            }
        });

        return to_route('buildings-meters');
    }

    public function destroy(Building $building): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        if ($building->meters()->exists()) {
            throw ValidationException::withMessages([
                'registry' => 'Remove the registered meters before removing this building.',
            ]);
        }

        $building->delete();

        return to_route('buildings-meters');
    }

    /** @return array<string, mixed> */
    private function validateNewMeter(Request $request): array
    {
        return $request->validate([
            'register_meter' => ['sometimes', 'boolean'],
            'meralco_account_ref' => ['exclude_unless:register_meter,true', 'required', 'string', 'max:255', 'unique:meters,meralco_account_ref'],
            'tariff_class' => ['exclude_unless:register_meter,true', 'nullable', 'string', 'max:255'],
            'meter_status' => ['exclude_unless:register_meter,true', 'required', 'string', 'in:active,inactive'],
        ]);
    }

    /** @return array<string, mixed> */
    private function validateBuilding(Request $request, ?Building $building = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'code' => [
                'required',
                'string',
                'max:32',
                'regex:/^[A-Z0-9_]+$/',
                Rule::unique('buildings', 'code')->ignore($building),
            ],
            'floor_area_m2' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'operating_hours' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:10000'],
        ]);
    }

    /**
     * Register a meter / Meralco account against a building (Admin only).
     *
     * The raw account reference is stored, never returned to the client.
     */
    public function storeMeter(Request $request): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        $validated = $request->validate([
            'building_id' => ['required', 'integer', Rule::exists('buildings', 'id')->whereNull('deleted_at')],
            'meralco_account_ref' => [
                'required',
                'string',
                'max:255',
                'unique:meters,meralco_account_ref',
            ],
            'tariff_class' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
        ]);

        Meter::create([
            ...$validated,
            'status' => $validated['status'] ?? 'active',
        ]);

        return back();
    }

    public function updateMeter(Request $request, Meter $meter): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        // Leave a blank replacement reference unchanged; never prefill the raw value.
        $validated = $request->validate([
            'meralco_account_ref' => ['nullable', 'string', 'max:255', Rule::unique('meters', 'meralco_account_ref')->ignore($meter)],
            'tariff_class' => ['nullable', 'string', 'max:255'],
            'status' => ['required', 'string', 'in:active,inactive'],
        ]);

        if (($validated['meralco_account_ref'] ?? null) === null) {
            unset($validated['meralco_account_ref']);
        }

        $meter->update($validated);

        return back();
    }

    public function destroyMeter(Meter $meter): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        DB::transaction(function () use ($meter) {
            // Intake locks the same meter before inserting its first record.
            $current = Meter::lockForUpdate()->findOrFail($meter->id);
            if ($current->monthlyRecords()->exists()) {
                throw ValidationException::withMessages(['registry' => 'This meter has billing history. Mark it inactive instead of removing it.']);
            }
            $current->delete();
        });

        return back();
    }
}
