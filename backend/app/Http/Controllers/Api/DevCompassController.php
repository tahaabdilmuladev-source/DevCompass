<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Country;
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
}