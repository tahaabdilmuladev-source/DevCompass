<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Country;
use App\Models\Developer;
use App\Models\SavedTarget;
use App\Models\University;
use Illuminate\Http\JsonResponse;

class DevCompassController extends Controller
{
    public function getRankings(): JsonResponse
    {
        $countries = Country::with(['costOfLiving', 'educationCost'])
            ->withCount('developers')
            ->withAvg('developers as avg_salary', 'converted_comp_yearly')
            ->having('developers_count', '>=', 30) // Statistical validity filter
            ->get()
            ->map(function ($country) {
                $col = $country->costOfLiving->cost_of_living_index ?? null;
                $salary = $country->avg_salary ?? 0;
                
                // Calculate the raw purchasing ratio
                $ratio = ($col && $col > 0) ? ($salary / $col) : 0;

                return [
                    'id' => $country->id,
                    'name' => $country->name,
                    'abbreviation' => $country->abbreviation,
                    'developer_count' => $country->developers_count,
                    'avg_salary_usd' => round($salary, 2),
                    'cost_of_living_index' => $col,
                    'purchasing_power_ratio' => $ratio,
                    'avg_tuition_usd' => $country->educationCost->avg_tuition_usd ?? null,
                    'avg_student_rent_usd' => $country->educationCost->avg_student_rent_usd ?? null,
                ];
            });

        // Normalize to a 0-100 Score
        $maxRatio = $countries->max('purchasing_power_ratio');
        
        $ranked = $countries->map(function ($c) use ($maxRatio) {
            $c['dev_purchasing_power_score'] = $maxRatio > 0 
                ? round(($c['purchasing_power_ratio'] / $maxRatio) * 100, 2) 
                : 0;
            unset($c['purchasing_power_ratio']); // Clean up response payload
            return $c;
        })->sortByDesc('dev_purchasing_power_score')->values();

        return response()->json([
            'status' => 'success',
            'total_countries' => $ranked->count(),
            'data' => $ranked
        ]);
    }

    /**
     * Public aggregate feed for the landing page ambient layer.
     * Read-only counts + top countries; coordinates are merged client-side
     * from the bundled geo dataset (countries table has no lat/lng columns).
     */
    public function landing(): JsonResponse
    {
        $countries = Country::with(['costOfLiving', 'educationCost'])
            ->withCount('developers')
            ->withAvg('developers as avg_salary', 'converted_comp_yearly')
            ->get()
            // Filter in PHP — HAVING on the withCount alias is MySQL-only and
            // breaks sqlite (used by the test suite).
            ->filter(fn ($c) => $c->developers_count >= 30)
            ->map(fn ($c) => [
                'name' => $c->name,
                'abbreviation' => $c->abbreviation,
                'salary' => round((float) ($c->avg_salary ?? 0), 2),
                'cost' => is_numeric($c->costOfLiving->cost_of_living_index ?? null)
                    ? (float) $c->costOfLiving->cost_of_living_index : null,
                'tuition' => is_numeric($c->educationCost->avg_tuition_usd ?? null)
                    ? (float) $c->educationCost->avg_tuition_usd : null,
            ])
            ->filter(fn ($c) => is_numeric($c['salary']) && is_numeric($c['cost']) && (float) $c['cost'] > 0)
            ->sortByDesc(fn ($c) => $c['salary'] / (float) $c['cost'])
            ->take(8)
            ->values();

        return response()->json([
            'countries' => $countries,
            'universities' => University::whereNotNull('lat')->whereNotNull('lng')
                ->limit(60)->get(['lat', 'lng']),
            'records' => Developer::count(),
            'savedTargets' => SavedTarget::count(),
            'countryCount' => Country::count(),
        ]);
    }
}