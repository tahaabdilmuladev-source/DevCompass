<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Country;
use App\Models\Developer;
use App\Models\SavedTarget;
use App\Models\University;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class DevCompassController extends Controller
{
    /**
     * /api/rankings payload cache. The endpoint aggregates developers,
     * cost_of_living and education_costs across every country — expensive
     * enough to warrant a short TTL. The response JSON is identical cached
     * or fresh.
     *
     * Invalidation: entries expire after 10 minutes. To force-refresh after
     * reseeding or admin data edits, run `php artisan cache:clear` (or bump
     * the key version below if the payload shape ever changes).
     */
    private const RANKINGS_CACHE_KEY = 'devcompass.rankings.v1';
    private const RANKINGS_CACHE_TTL_MINUTES = 10;

    public function getRankings(): JsonResponse
    {
        $payload = Cache::remember(self::RANKINGS_CACHE_KEY, now()->addMinutes(self::RANKINGS_CACHE_TTL_MINUTES), function () {
            return $this->computeRankings();
        });

        return response()->json($payload);
    }

    private function computeRankings(): array
    {
        $countries = Country::with(['costOfLiving', 'educationCost'])
            ->withCount('developers')
            ->withAvg('developers as avg_salary', 'converted_comp_yearly')
            // Statistical validity filter applied in PHP — HAVING on the
            // withCount alias is MySQL-only and breaks sqlite (test suite).
            ->get()
            ->filter(fn ($country) => $country->developers_count >= 30)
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

        return [
            'status' => 'success',
            'total_countries' => $ranked->count(),
            // ->all() is load-bearing: the payload is Cache::remember'd and
            // PHP-serialized. Caching a Collection unserializes as
            // __PHP_Incomplete_Class_Name when allowed_classes is restricted.
            'data' => $ranked->all(),
        ];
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