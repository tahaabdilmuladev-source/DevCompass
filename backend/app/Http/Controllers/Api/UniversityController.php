<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\University;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class UniversityController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = University::query()->orderBy('ranking');

        if ($request->filled('country_code')) {
            $query->where('country_code', strtoupper($request->query('country_code')));
        } elseif ($request->filled('country')) {
            $query->where('country', 'like', '%'.$request->query('country').'%');
        }

        return response()->json([
            'data' => $query->get()->map(fn (University $u) => [
                'id' => 'u'.str_pad((string) $u->id, 2, '0', STR_PAD_LEFT),
                'name' => $u->name,
                'short' => $u->short,
                'city' => $u->city,
                'country' => $u->country,
                'countryCode' => $u->country_code,
                'lat' => $u->lat,
                'lng' => $u->lng,
                'tuition_usd' => $u->tuition_yearly,
                'rent_usd' => $u->monthly_rent,
                'language' => $u->language,
                'scholarship' => $u->scholarships_available,
                'ranking' => $u->ranking,
                'website_url' => $u->website_url,
            ]),
        ]);
    }
}
