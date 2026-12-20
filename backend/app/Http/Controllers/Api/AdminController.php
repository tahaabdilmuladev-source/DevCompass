<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Country;
use App\Models\SavedTarget;
use App\Models\University;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AdminController extends Controller
{
    public function stats(): JsonResponse
    {
        return response()->json([
            'data' => [
                'users' => User::count(),
                'admins' => User::where('is_admin', true)->count(),
                'saved_targets' => SavedTarget::count(),
                'universities' => University::count(),
                'countries' => Country::count(),
            ],
        ]);
    }
}
