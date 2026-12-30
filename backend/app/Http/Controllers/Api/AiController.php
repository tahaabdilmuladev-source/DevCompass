<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\AnalyzeRequest;
use App\Http\Requests\ParseCvRequest;
use App\Http\Requests\RecommendRequest;
use App\Models\Country;
use App\Models\University;
use App\Services\CvTextExtractor;
use App\Services\GeminiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class AiController extends Controller
{
    public function analyze(AnalyzeRequest $request): JsonResponse
    {
        $data = $request->validated();

        $model = config('services.gemini.model', 'gemini-2.5-flash');

        try {
            $text = $this->callGemini($data);
            $parsed = $this->parseJson($text);

            if ($parsed) {
                return response()->json($this->sanitizeAnalysis($parsed) + [
                    'source' => 'gemini',
                    'model' => $model,
                ]);
            }

            Log::warning('Gemini analyze: unparseable JSON response', [
                'country' => $data['country'],
                'response' => \Illuminate\Support\Str::limit($text, 500),
            ]);
        } catch (\Throwable $e) {
            // Gemini unreachable / timed out / missing key / bad JSON — use data fallback
            Log::warning('Gemini analyze failed, using fallback', [
                'country' => $data['country'],
                'error' => $e->getMessage(),
            ]);
        }

        return response()->json($this->fallbackAnalysis($data));
    }

    // ---------- AI best-match recommendations ----------

    public function recommend(RecommendRequest $request): JsonResponse
    {
        $data = $request->validated();

        $persona = $data['persona'];
        $prefs = $data['preferences'] ?? [];
        $model = config('services.gemini.model', 'gemini-2.5-flash');
        $candidates = $persona === 'student' ? $this->studentCandidates() : $this->developerCandidates();

        try {
            $text = $this->callRecommendGemini($persona, $prefs, $candidates);
            $parsed = $this->parseJson($text);

            if ($parsed && is_array($parsed['matches'] ?? null) && count($parsed['matches']) > 0) {
                $matches = $this->sanitizeGeminiMatches($parsed['matches'], $candidates);

                if (count($matches) > 0) {
                    return response()->json([
                        'headline' => is_string($parsed['headline'] ?? null)
                            ? mb_substr(trim($parsed['headline']), 0, 140)
                            : 'Top matches for you',
                        'matches' => array_slice($matches, 0, 3),
                        'source' => 'gemini',
                        'model' => $model,
                    ]);
                }
            }

            Log::warning('Gemini recommend: unparseable JSON response', [
                'persona' => $persona,
                'response' => Str::limit($text, 500),
            ]);
        } catch (\Throwable $e) {
            Log::warning('Gemini recommend failed, using fallback', [
                'persona' => $persona,
                'error' => $e->getMessage(),
            ]);
        }

        return response()->json($this->fallbackRecommend($persona, $prefs, $candidates));
    }

    // ---------- AI CV-scan prefill (Developer persona) ----------

    /**
     * Parse an uploaded CV (PDF/DOCX, ≤2 MB) into a calibration prefill.
     * The file is read from the request temp path only — never stored.
     */
    public function parseCv(ParseCvRequest $request, GeminiService $gemini, CvTextExtractor $extractor): JsonResponse
    {
        $file = $request->file('file');

        try {
            $text = $extractor->extract($file);
        } catch (\Throwable $e) {
            Log::warning('CV text extraction failed', [
                'error' => $e->getMessage(),
                'file' => $file?->getClientOriginalName(),
            ]);

            return response()->json(['message' => 'Could not extract text from the uploaded file.'], 422);
        }

        if (trim($text) === '') {
            return response()->json(['message' => 'No readable text found in the uploaded file.'], 422);
        }

        // PII is stripped before the text ever reaches the AI provider.
        return response()->json($gemini->extractCvProfile($extractor->redactPii($text)));
    }

    private function studentCandidates(): array
    {
        return University::orderBy('ranking')->limit(15)->get()
            ->map(fn (University $u) => [
                'id' => 'u'.str_pad((string) $u->id, 2, '0', STR_PAD_LEFT),
                'name' => $u->name,
                'city' => $u->city,
                'country' => $u->country,
                'country_code' => $u->country_code,
                'language' => $u->language,
                'tuition_usd' => $u->tuition_yearly,
                'rent_usd' => $u->monthly_rent,
                'scholarship' => $u->scholarships_available,
                'ranking' => $u->ranking,
                'website_url' => $u->website_url,
            ])->all();
    }

    private function developerCandidates(): array
    {
        $countries = Country::with(['costOfLiving', 'educationCost'])
            ->withCount('developers')
            ->withAvg('developers as avg_salary', 'converted_comp_yearly')
            ->having('developers_count', '>=', 30)
            ->get()
            ->map(function ($country) {
                $col = $country->costOfLiving->cost_of_living_index ?? null;
                $salary = (float) ($country->avg_salary ?? 0);
                $ratio = ($col && $col > 0) ? $salary / $col : 0;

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

        $maxRatio = max(0.0001, (float) $countries->max('purchasing_power_ratio'));

        return $countries
            ->map(function ($c) use ($maxRatio) {
                $c['dev_purchasing_power_score'] = round(($c['purchasing_power_ratio'] / $maxRatio) * 100, 2);
                unset($c['purchasing_power_ratio']);
                return $c;
            })
            ->sortByDesc('dev_purchasing_power_score')
            ->take(15)
            ->values()
            ->all();
    }

    private function callRecommendGemini(string $persona, array $prefs, array $candidates): string
    {
        $key = config('services.gemini.key');
        if (! $key) {
            throw new \RuntimeException('GEMINI_API_KEY is not configured');
        }

        $model = config('services.gemini.model', 'gemini-2.5-flash');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

        try {
            $response = Http::timeout(25)
                ->withHeaders(['x-goog-api-key' => $key])
                ->post($url, [
                'systemInstruction' => [
                    'parts' => [[
                        'text' => 'You are DevCompass AI, a matching engine for a global tech-purchasing-power platform. '
                            .'Pick the TOP 3 best matches strictly from the provided candidate records — never invent entries. '
                            .'Answer ONLY with a single JSON object, no markdown: '
                            .'{"headline": string, "matches": [{"id": string, "name": string, "country": string, '
                            .'"match_score": number 0-100, "reason": string (one sentence citing real metrics), '
                            .'"website_url": string|null}]}. '
                            .'match_score must reflect how well each candidate fits the stated preferences.',
                    ]],
                ],
                'contents' => [[
                    'role' => 'user',
                    'parts' => [['text' => "Persona: {$persona}\nPreferences: ".json_encode($prefs)
                        ."\nCandidates:\n".json_encode($candidates)]],
                ]],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'temperature' => 0.3,
                ],
            ]);
        } catch (\Throwable $e) {
            Log::warning('Gemini recommend: request exception', ['error' => $e->getMessage()]);
            throw $e;
        }

        if ($response->failed()) {
            Log::warning('Gemini recommend: HTTP error', [
                'status' => $response->status(),
                'body' => Str::limit($response->body(), 500),
            ]);
            throw new \RuntimeException("Gemini request failed with status {$response->status()}");
        }

        return (string) ($response->json('candidates.0.content.parts.0.text') ?? '');
    }

    /**
     * Never trust model output verbatim: keep only matches whose id exists in
     * the candidate set we sent, take name/country/website_url from the DB
     * record (authoritative), clamp the score, and allow only http(s) links.
     */
    private function sanitizeGeminiMatches(array $matches, array $candidates): array
    {
        $byId = [];
        foreach ($candidates as $c) {
            $byId[(string) ($c['id'] ?? '')] = $c;
        }

        $clean = [];
        foreach ($matches as $m) {
            if (! is_array($m)) {
                continue;
            }
            $id = (string) ($m['id'] ?? '');
            $cand = $byId[$id] ?? null;
            if ($cand === null) {
                continue; // hallucinated or tampered id — drop the match
            }

            $score = isset($m['match_score']) && is_numeric($m['match_score'])
                ? (float) $m['match_score'] : 0.0;
            $score = max(0.0, min(100.0, $score));

            // Only the authoritative candidate URL — never trust a URL the
            // model invented for a country record (they have none).
            $url = $cand['website_url'] ?? null;
            if (is_string($url) && $url !== '') {
                $parts = parse_url($url);
                $scheme = isset($parts['scheme']) ? strtolower($parts['scheme']) : '';
                $url = in_array($scheme, ['http', 'https'], true) && isset($parts['host']) ? $url : null;
            } else {
                $url = null;
            }

            $clean[] = [
                'id' => $id,
                'name' => (string) ($cand['name'] ?? ''),
                'country' => (string) ($cand['country'] ?? $cand['name'] ?? ''),
                'match_score' => (int) round($score),
                'reason' => mb_substr((string) ($m['reason'] ?? ''), 0, 300),
                'website_url' => $url,
            ];
        }

        return $clean;
    }

    private function fallbackRecommend(string $persona, array $prefs, array $candidates): array
    {
        $scored = $persona === 'student'
            ? $this->scoreStudentCandidates($prefs, $candidates)
            : $this->scoreDeveloperCandidates($prefs, $candidates);

        return [
            'headline' => $persona === 'student'
                ? 'Top university matches for your profile'
                : 'Top country matches for your profile',
            'matches' => array_slice($scored, 0, 3),
            'source' => 'fallback',
            'model' => 'data-engine',
        ];
    }

    private const EU_CODES = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','GB','CH','NO'];
    private const NA_CODES = ['US','CA','MX'];

    private function regionOf(?string $code): string
    {
        if (! $code) return 'other';
        $code = strtoupper($code);
        if (in_array($code, self::EU_CODES, true)) return 'Europe';
        if (in_array($code, self::NA_CODES, true)) return 'North America';
        return 'Asia-Pacific';
    }

    private function scoreStudentCandidates(array $prefs, array $candidates): array
    {
        $budget = isset($prefs['budgetMax']) && is_numeric($prefs['budgetMax']) ? (float) $prefs['budgetMax']
            : (isset($prefs['maxTuition']) && is_numeric($prefs['maxTuition']) ? (float) $prefs['maxTuition'] : null);
        $langPref = $prefs['langPref'] ?? $prefs['language'] ?? 'Any';
        $scholarshipNeed = $prefs['scholarshipNeed'] ?? null;
        $climate = $prefs['climate'] ?? 'Anywhere';

        $scored = [];
        foreach ($candidates as $u) {
            $annual = ($u['tuition_usd'] ?? 0) + ($u['rent_usd'] ?? 0) * 12;
            $score = 72;
            $reasons = [];

            if ($budget !== null && $annual > 0) {
                if ($annual <= $budget) { $score += 14; $reasons[] = 'within budget'; }
                else { $score -= min(45, (int) round((($annual - $budget) / max(1, $budget)) * 40)); $reasons[] = 'over budget'; }
            }
            if ($langPref === 'English only' && ($u['language'] ?? 'en') !== 'en') { $score -= 30; $reasons[] = 'not English-taught'; }
            if ($langPref === 'French' && ($u['language'] ?? '') !== 'fr') { $score -= 30; $reasons[] = 'not French-taught'; }
            if ($scholarshipNeed === 'Required' && empty($u['scholarship'])) { $score -= 55; $reasons[] = 'no scholarships'; }
            elseif ($scholarshipNeed === 'Nice to have' && empty($u['scholarship'])) { $score -= 10; }
            if ($climate !== 'Anywhere' && $this->regionOf($u['country_code'] ?? null) !== $climate) { $score -= 18; $reasons[] = 'outside preferred region'; }
            if (($u['ranking'] ?? 99) <= 10) { $score += 4; }
            if (! empty($u['scholarship'])) $reasons[] = 'scholarships available';

            $score = max(40, min(98, (int) round($score)));
            $reasons[] = '$'.number_format($annual).'/yr all-in';

            $scored[] = [
                'id' => $u['id'],
                'name' => $u['name'],
                'country' => $u['country'],
                'match_score' => $score,
                'reason' => implode(' · ', array_slice($reasons, 0, 3)),
                'website_url' => $u['website_url'] ?? null,
            ];
        }

        usort($scored, fn ($a, $b) => $b['match_score'] <=> $a['match_score']);
        return $scored;
    }

    private function scoreDeveloperCandidates(array $prefs, array $candidates): array
    {
        // salaryTarget like "$70k–$110k" or "$160k+"
        $band = $prefs['salaryTarget'] ?? null;
        [$min, $max] = [0, PHP_FLOAT_MAX];
        if (is_string($band) && preg_match_all('/(\d+)k/i', $band, $mm)) {
            $nums = array_map(fn ($n) => (float) $n * 1000, $mm[1]);
            $min = min($nums);
            $max = str_contains($band, '+') ? PHP_FLOAT_MAX : max($nums);
        }
        $region = $prefs['region'] ?? 'Anywhere';

        $scored = [];
        foreach ($candidates as $c) {
            $salary = (float) ($c['avg_salary_usd'] ?? 0);
            $score = (float) ($c['dev_purchasing_power_score'] ?? 0) * 0.55 + 20;
            $reasons = [];

            if ($salary > 0) {
                if ($salary >= $min && $salary <= $max) { $score += 22; $reasons[] = 'salary in target band'; }
                elseif ($salary >= $min) { $score += 12; $reasons[] = 'salary above target floor'; }
                else { $score -= 10; $reasons[] = 'below target salary'; }
            }
            // region inferred from name isn't reliable — match against known hubs only when explicit
            $reasons[] = '$'.number_format($salary).' median · CoL '.$c['cost_of_living_index'];
            $reasons[] = 'score '.($c['dev_purchasing_power_score'] ?? 0).'/100';

            $score = max(40, min(98, (int) round($score + ($region === 'Anywhere' ? 0 : 0))));
            $scored[] = [
                'id' => (string) $c['id'],
                'name' => $c['name'],
                'country' => $c['name'],
                'match_score' => $score,
                'reason' => implode(' · ', array_slice($reasons, 0, 3)),
                'website_url' => null,
            ];
        }

        usort($scored, fn ($a, $b) => $b['match_score'] <=> $a['match_score']);
        return $scored;
    }

    private function callGemini(array $data): string
    {
        $key = config('services.gemini.key');
        if (! $key) {
            throw new \RuntimeException('GEMINI_API_KEY is not configured');
        }

        $model = config('services.gemini.model', 'gemini-2.5-flash');
        $url = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent";

        try {
            $response = Http::timeout(25)
                ->withHeaders(['x-goog-api-key' => $key])
                ->post($url, [
                'systemInstruction' => [
                    'parts' => [[
                        'text' => 'You are DevCompass AI, an analyst for a global tech-purchasing-power platform. '
                            .'Answer ONLY with a single JSON object, no markdown, no commentary. '
                            .'Use ONLY the metrics provided — never invent salaries, tuition, or rent figures. '
                            .'JSON shape: {"summary": string, "verdict": "Strong Match"|"Balanced"|"Watch Cost", '
                            .'"highlights": [string,string,string], "tradeoff": string, "next_step": string}.',
                    ]],
                ],
                'contents' => [[
                    'role' => 'user',
                    'parts' => [['text' => $this->buildPrompt($data)]],
                ]],
                'generationConfig' => [
                    'responseMimeType' => 'application/json',
                    'temperature' => 0.3,
                ],
            ]);
        } catch (\Throwable $e) {
            Log::warning('Gemini analyze: request exception', [
                'country' => $data['country'],
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }

        if ($response->failed()) {
            Log::warning('Gemini analyze: HTTP error', [
                'country' => $data['country'],
                'status' => $response->status(),
                'body' => \Illuminate\Support\Str::limit($response->body(), 500),
            ]);
            throw new \RuntimeException("Gemini request failed with status {$response->status()}");
        }

        return (string) ($response->json('candidates.0.content.parts.0.text') ?? '');
    }

    private function buildPrompt(array $data): string
    {
        $lines = [];
        $lines[] = "Country: {$data['country']}";
        $lines[] = "Persona: {$data['persona']}";

        $m = $data['metrics'] ?? [];
        foreach (['avg_salary_usd' => 'Median salary (USD/yr)', 'cost_of_living_index' => 'Cost of living index',
                  'dev_purchasing_power_score' => 'DevCompass score /100', 'developer_count' => 'Verified developers',
                  'avg_tuition_usd' => 'Avg annual tuition (USD)', 'avg_student_rent_usd' => 'Avg monthly student rent (USD)'] as $key => $label) {
            if (isset($m[$key]) && $m[$key] !== null) {
                $lines[] = "{$label}: {$m[$key]}";
            }
        }

        if (! empty($data['university'])) {
            $u = $data['university'];
            $lines[] = 'University analysis: '.json_encode(array_intersect_key($u, array_flip([
                'name', 'city', 'country', 'tuition_usd', 'rent_usd', 'language', 'scholarship', 'lat', 'lng',
            ])));
        }

        if (! empty($data['calibration_prefs'])) {
            $lines[] = 'User calibration prefs: '.json_encode($data['calibration_prefs']);
        }

        $lines[] = 'Give a 2-3 sentence summary, a verdict, exactly 3 highlights, one tradeoff, and one concrete next step.';

        return implode("\n", $lines);
    }

    /**
     * Bound every field the model can return: strings only, length-capped,
     * and highlights is guaranteed a flat array of strings (never nested
     * arrays/objects that would crash the React renderer).
     */
    private function sanitizeAnalysis(array $parsed): array
    {
        $str = fn ($v, int $max): string => is_string($v) ? mb_substr(trim($v), 0, $max) : '';

        $highlights = [];
        foreach ((array) ($parsed['highlights'] ?? []) as $h) {
            if (is_string($h) && trim($h) !== '') {
                $highlights[] = mb_substr(trim($h), 0, 200);
            }
            if (count($highlights) >= 4) {
                break;
            }
        }

        return [
            'summary' => $str($parsed['summary'] ?? '', 1000),
            'verdict' => $str($parsed['verdict'] ?? '', 60) ?: 'Balanced',
            'highlights' => $highlights,
            'tradeoff' => $str($parsed['tradeoff'] ?? '', 500),
            'next_step' => $str($parsed['next_step'] ?? '', 300),
        ];
    }

    private function parseJson(string $text): ?array
    {
        $text = trim($text);
        // strip markdown fences if the model adds them anyway
        $text = preg_replace('/^```(?:json)?|```$/m', '', $text);
        $decoded = json_decode(trim($text), true);

        return is_array($decoded) ? $decoded : null;
    }

    /** Data-backed analysis built directly from the real metrics — never hallucinates. */
    private function fallbackAnalysis(array $data): array
    {
        $m = $data['metrics'] ?? [];
        $country = $data['country'];
        $persona = $data['persona'];

        $num = fn (string $k) => isset($m[$k]) && is_numeric($m[$k]) ? (float) $m[$k] : null;

        if ($persona === 'student') {
            $tuition = $num('avg_tuition_usd');
            $rent = $num('avg_student_rent_usd');

            // University-pin analysis: if country costs are missing/zero, use the pin's own figures
            $uni = $data['university'] ?? [];
            $hasCountryCosts = ($tuition ?? 0) > 0 || ($rent ?? 0) > 0;
            if (! $hasCountryCosts && ! empty($uni)) {
                $tuition = isset($uni['tuition_usd']) ? (float) $uni['tuition_usd'] : $tuition;
                $rent = isset($uni['rent_usd']) ? (float) $uni['rent_usd'] : $rent;
            }

            $annual = ($tuition ?? 0) + ($rent ?? 0) * 12;
            $score = $num('dev_purchasing_power_score');

            $verdict = $annual <= 8000 ? 'Strong Match' : ($annual <= 20000 ? 'Balanced' : 'Watch Cost');
            $summary = "{$country} costs roughly $".number_format($annual)." per year all-in"
                .($tuition !== null ? " ($".number_format($tuition)." tuition + $".number_format($rent ?? 0)."/mo rent)" : '')
                .". ".($score !== null ? "DevCompass scores it {$score}/100." : 'Sample data is still thin.');

            $highlights = array_filter([
                $tuition !== null ? "Annual tuition ≈ $".number_format($tuition) : null,
                $rent !== null ? "Student rent ≈ $".number_format($rent)."/month" : null,
                $score !== null ? "DevCompass score {$score}/100" : null,
            ]);
            $highlights = array_values($highlights);
            while (count($highlights) < 3) {
                $highlights[] = 'Cross-check visa rules and part-time work limits before committing.';
            }

            $tradeoff = $annual <= 8000
                ? 'Low cost usually means fewer English-taught programs and a smaller international student network.'
                : 'Higher cost buys stronger university infrastructure and a larger alumni network.';
            $next = $annual <= 8000
                ? 'Shortlist 2-3 universities and verify scholarship deadlines for international students.'
                : 'Compare against cheaper hubs with similar scores before ruling this country out.';
        } else {
            $salary = $num('avg_salary_usd');
            $col = $num('cost_of_living_index');
            $score = $num('dev_purchasing_power_score');
            $count = $num('developer_count');

            $verdict = ($score ?? 0) >= 70 ? 'Strong Match' : (($score ?? 0) >= 45 ? 'Balanced' : 'Watch Cost');
            $summary = "{$country} shows a median developer salary of "
                .($salary !== null ? '$'.number_format($salary) : 'N/A')
                .($col !== null ? " against a cost-of-living index of {$col}" : '')
                .($score !== null ? ", scoring {$score}/100 on purchasing power" : '')
                .'.';

            $highlights = array_values(array_filter([
                $salary !== null ? "Median salary ≈ $".number_format($salary).'/yr' : null,
                $col !== null ? "Cost of living index {$col}" : null,
                $count !== null ? number_format($count).' verified developers in sample' : null,
                $score !== null ? "DevCompass score {$score}/100" : null,
            ]));
            while (count($highlights) < 3) {
                $highlights[] = 'Validate remote-friendly employers before relocating.';
            }
            $highlights = array_slice($highlights, 0, 3);

            $tradeoff = ($col ?? 0) > 70
                ? 'High salaries come with expensive housing and services — budget accordingly.'
                : 'Low cost of living stretches the salary further, but verify senior-role demand.';
            $next = $verdict === 'Strong Match'
                ? 'Compare offers against 2-3 peer countries and model rent + tax before deciding.'
                : 'Look for employer-sponsored relocation or remote-first roles in this market.';
        }

        // University pin context overrides/augments the country analysis
        if (! empty($data['university'])) {
            $u = $data['university'];
            $name = $u['name'] ?? 'this university';
            $tuition = isset($u['tuition_usd']) ? '$'.number_format((float) $u['tuition_usd']) : 'unknown';
            $rent = isset($u['rent_usd']) ? '$'.number_format((float) $u['rent_usd']).'/mo' : 'unknown rent';
            $summary .= " University focus: {$name} charges {$tuition}/yr tuition with {$rent}"
                .(! empty($u['language']) ? ", taught in {$u['language']}" : '')
                .(! empty($u['scholarship']) ? ', and lists scholarships.' : '.');
            array_unshift($highlights, "{$name}: {$tuition}/yr tuition");
            $highlights = array_slice(array_unique($highlights), 0, 4);
            $next = 'Check the university\'s international admissions page and scholarship deadlines.';
        }

        return [
            'summary' => $summary,
            'verdict' => $verdict,
            'highlights' => $highlights,
            'tradeoff' => $tradeoff,
            'next_step' => $next,
            'source' => 'fallback',
            'model' => 'data-engine',
        ];
    }
}
