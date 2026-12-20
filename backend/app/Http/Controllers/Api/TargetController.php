<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreTargetRequest;
use App\Models\SavedTarget;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TargetController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json([
            'data' => $request->user()->savedTargets()->latest()->get(),
        ]);
    }

    public function store(StoreTargetRequest $request): JsonResponse
    {
        $data = $request->validated();

        $target = $request->user()->savedTargets()->updateOrCreate(
            [
                'target_type' => $data['target_type'],
                'target_key' => $data['target_key'],
            ],
            ['payload' => $data['payload'] ?? null],
        );

        return response()->json(['data' => $target], 201);
    }

    public function destroy(Request $request, SavedTarget $target): JsonResponse
    {
        abort_unless((int) $target->user_id === (int) $request->user()->id, 403);
        $target->delete();

        return response()->json(['message' => 'Target removed']);
    }
}
