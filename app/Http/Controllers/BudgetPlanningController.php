<?php

namespace App\Http\Controllers;

use App\Models\Building;
use App\Services\BudgetPlanningRead;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class BudgetPlanningController extends Controller
{
    public function index(Request $request, BudgetPlanningRead $reader): Response
    {
        $user = $request->user();
        abort_unless($user && $user->canAccessModule('budget_planning'), 403);
        $buildings = Building::query()->when($user->role->isBuildingRestricted(), fn ($query) => $query->whereIn('id', $user->allowedBuildingIds() ?? []))->orderBy('name')->get();
        $code = $request->query('building', $buildings->first()?->code);
        abort_unless($code === null || (is_string($code) && $buildings->contains('code', $code)), 404);
        $building = $buildings->firstWhere('code', $code);
        $response = Inertia::render('budget-planning', [
            'buildings' => $buildings->map(fn (Building $item) => $item->only(['id', 'name', 'code'])),
            'selectedBuildingCode' => $code, 'budget' => $building ? $reader->read($building, $user) : null,
        ])->toResponse($request);
        $response->headers->set('Cache-Control', 'private, no-store');

        return $response;
    }
}
