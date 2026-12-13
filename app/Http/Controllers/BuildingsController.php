<?php

namespace App\Http\Controllers;

use App\Models\Building;
use App\Models\Meter;
use App\Models\User;
use App\Services\BuildingDataset;
use Illuminate\Http\JsonResponse;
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
     * list responses expose masked values only. A separate Admin edit
     * response supplies saved references for authorized management.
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
     * Load saved references only for an authorized Admin building editor.
     */
    public function edit(Building $building): JsonResponse
    {
        Gate::authorize('manage', Building::class);
        Gate::authorize('view', $building);

        return response()->json(['meters' => $building->meters()->orderBy('id')->get()->map(fn (Meter $meter) => [
            'id' => $meter->id, 'accountReference' => $meter->meralco_account_ref,
            'tariffClass' => $meter->tariff_class, 'status' => $meter->status,
        ])], 200, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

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
        $meterData = $this->validateNewMeter($request, $building);
        $meterEdits = $request->validate([
            'meters' => ['sometimes', 'array'],
            'meters.*' => ['array:id,meralco_account_ref,tariff_class,status'],
            'meters.*.id' => ['required', 'integer', 'distinct'],
            'meters.*.meralco_account_ref' => ['nullable', 'string', 'max:255'],
            'meters.*.tariff_class' => ['nullable', 'string', 'max:255'],
            'meters.*.status' => ['required', Rule::in(['active', 'inactive'])],
        ])['meters'] ?? [];
        DB::transaction(function () use ($request, $building, $buildingData, $meterData, $meterEdits) {
            $current = Building::lockForUpdate()->findOrFail($building->id);
            Gate::authorize('manage', Building::class);
            $meters = $current->meters()->orderBy('id')->lockForUpdate()->get()->keyBy('id');
            foreach ($meterEdits as $index => $edit) {
                $meter = $meters->get($edit['id']);
                if ($meter === null) {
                    throw ValidationException::withMessages(["meters.$index.id" => 'This meter is no longer available for this building. Close and reopen Edit building.']);
                }
                // Validate against the locked identity, never a submitted building ID.
                // Earlier writes in this transaction are visible to the duplicate check.
                $request->validate([
                    "meters.$index.meralco_account_ref" => ['nullable', Rule::unique('meters', 'meralco_account_ref')->where('building_id', $current->id)->ignore($meter)],
                ], ["meters.$index.meralco_account_ref.unique" => 'This account reference is already registered to this building.']);
                $values = Arr::only($edit, ['meralco_account_ref', 'tariff_class', 'status']);
                if (($values['meralco_account_ref'] ?? null) === null) {
                    unset($values['meralco_account_ref']);
                }
                $meter->update($values);
            }
            $current->update($buildingData);
            if ($request->boolean('register_meter')) {
                $this->validateNewMeter($request, $current);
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
    private function validateNewMeter(Request $request, ?Building $building = null): array
    {
        return $request->validate([
            'register_meter' => ['sometimes', 'boolean'],
            'meralco_account_ref' => ['exclude_unless:register_meter,true', 'required', 'string', 'max:255', Rule::unique('meters', 'meralco_account_ref')->where('building_id', $building === null ? 0 : $building->id)],
            'tariff_class' => ['exclude_unless:register_meter,true', 'nullable', 'string', 'max:255'],
            'meter_status' => ['exclude_unless:register_meter,true', 'required', 'string', 'in:active,inactive'],
        ], ['meralco_account_ref.unique' => 'This account reference is already registered to this building.']);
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
     * Shared references across buildings retain distinct meter IDs.
     */
    public function storeMeter(Request $request): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        $scope = $request->validate([
            'building_id' => ['required', 'integer', Rule::exists('buildings', 'id')->whereNull('deleted_at')],
        ]);
        $validated = $request->validate([
            'meralco_account_ref' => [
                'required',
                'string',
                'max:255',
                Rule::unique('meters', 'meralco_account_ref')->where('building_id', $scope['building_id']),
            ],
            'tariff_class' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
        ], ['meralco_account_ref.unique' => 'This account reference is already registered to this building.']);

        Meter::create([
            ...$scope,
            ...$validated,
            'status' => $validated['status'] ?? 'active',
        ]);

        return back();
    }

    public function updateMeter(Request $request, Meter $meter): RedirectResponse
    {
        Gate::authorize('manage', Building::class);

        // Blank replacement retains the saved reference. Only the Admin edit
        // response supplies its current value, never the shared list response.
        $validated = $request->validate([
            'meralco_account_ref' => ['nullable', 'string', 'max:255', Rule::unique('meters', 'meralco_account_ref')->where('building_id', $meter->building_id)->ignore($meter)],
            'tariff_class' => ['nullable', 'string', 'max:255'],
            'status' => ['required', 'string', 'in:active,inactive'],
        ], ['meralco_account_ref.unique' => 'This account reference is already registered to this building.']);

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
