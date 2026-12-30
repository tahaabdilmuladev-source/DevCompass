<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Gemini-backed CV profile extraction. Reuses the same transport conventions
 * as AiController (25s timeout, x-goog-api-key header, JSON response mode)
 * and degrades to a deterministic keyword parser when the API is
 * unconfigured, slow, or returns garbage.
 */
class GeminiService
{
    public function extractCvProfile(string $redactedText): array
    {
        $model = config('services.gemini.model', 'gemini-2.5-flash');

        try {
            $text = $this->callGemini($redactedText);
            $parsed = $this->parseJson($text);

            if ($parsed) {
                return $this->sanitizeProfile($parsed) + [
                    'source' => 'gemini',
                    'model' => $model,
                ];
            }

            Log::warning('Gemini CV parse: unparseable JSON response', [
                'response' => Str::limit($text, 500),
            ]);
        } catch (\Throwable $e) {
            Log::warning('Gemini CV parse failed, using fallback', [
                'error' => $e->getMessage(),
            ]);
        }

        return $this->fallbackProfile($redactedText) + [
            'source' => 'fallback',
            'model' => 'data-engine',
        ];
    }

    private function callGemini(string $redactedText): string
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
                            'text' => 'You are DevCompass AI, a CV parser for a tech-relocation platform. '
                                .'The user message contains CV text with personal data already redacted. '
                                .'Answer ONLY with a single JSON object, no markdown, no commentary. '
                                .'JSON shape: {"role": string|null, "years_experience": number|null, '
                                .'"tech_stack": [string], "education_level": string|null, '
                                .'"preferred_regions": [string], "summary_notes": string}. '
                                .'tech_stack: up to 12 concrete technologies/skills mentioned. '
                                .'preferred_regions: only regions the CV explicitly mentions (e.g. "Europe", '
                                .'"North America", "Remote"), else an empty array. '
                                .'summary_notes: one short sentence on fit for global relocation.',
                        ]],
                    ],
                    'contents' => [[
                        'role' => 'user',
                        'parts' => [['text' => "Extract the developer profile from this CV:\n\n".$redactedText]],
                    ]],
                    'generationConfig' => [
                        'responseMimeType' => 'application/json',
                        'temperature' => 0.2,
                    ],
                ]);
        } catch (\Throwable $e) {
            Log::warning('Gemini CV parse: request exception', ['error' => $e->getMessage()]);
            throw $e;
        }

        if ($response->failed()) {
            Log::warning('Gemini CV parse: HTTP error', [
                'status' => $response->status(),
                'body' => Str::limit($response->body(), 500),
            ]);
            throw new \RuntimeException("Gemini request failed with status {$response->status()}");
        }

        return (string) ($response->json('candidates.0.content.parts.0.text') ?? '');
    }

    private function parseJson(string $text): ?array
    {
        $text = trim($text);
        if ($text === '') {
            return null;
        }
        // Tolerate ```json fences or surrounding prose.
        if (preg_match('/\{.*\}/s', $text, $m)) {
            $text = $m[0];
        }
        $decoded = json_decode($text, true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Bound every field: correct types, length caps, string-only arrays.
     */
    private function sanitizeProfile(array $parsed): array
    {
        $str = fn ($v, int $max): ?string => is_string($v) && trim($v) !== ''
            ? mb_substr(trim($v), 0, $max)
            : null;

        $list = function ($v, int $maxItems, int $maxLen): array {
            if (! is_array($v)) {
                return [];
            }
            $out = [];
            foreach ($v as $item) {
                if (is_string($item) && trim($item) !== '') {
                    $out[] = mb_substr(trim($item), 0, $maxLen);
                }
                if (count($out) >= $maxItems) {
                    break;
                }
            }

            return $out;
        };

        $years = $parsed['years_experience'] ?? null;
        $years = is_numeric($years) ? max(0, min(50, (int) round((float) $years))) : null;

        return [
            'role' => $str($parsed['role'] ?? null, 120),
            'years_experience' => $years,
            'tech_stack' => $list($parsed['tech_stack'] ?? null, 12, 60),
            'education_level' => $str($parsed['education_level'] ?? null, 60),
            'preferred_regions' => $list($parsed['preferred_regions'] ?? null, 6, 60),
            'summary_notes' => $str($parsed['summary_notes'] ?? null, 500),
        ];
    }

    /**
     * Deterministic keyword/regex parser used when Gemini is unavailable.
     * Conservative on purpose — it only reports what literally appears.
     */
    private function fallbackProfile(string $text): array
    {
        return [
            'role' => $this->extractRole($text),
            'years_experience' => $this->extractYears($text),
            'tech_stack' => $this->extractTechStack($text),
            'education_level' => $this->extractEducation($text),
            'preferred_regions' => $this->extractRegions($text),
            'summary_notes' => 'Parsed locally without AI — review before matching.',
        ];
    }

    private function extractRole(string $text): ?string
    {
        if (preg_match('/\b(senior|sr\.?|junior|jr\.?|lead|staff|principal)\b[^\n]{0,40}\b(developer|engineer|architect|programmer)\b/i', $text, $m)
            || preg_match('/\b(developer|engineer|architect|programmer)\b/i', $text, $m)) {
            return mb_substr(trim($m[0]), 0, 120);
        }

        return null;
    }

    private function extractYears(string $text): ?int
    {
        if (preg_match('/(\d{1,2})\s*\+?\s*(?:years?|yrs?)\b/i', $text, $m)) {
            return max(0, min(50, (int) $m[1]));
        }

        return null;
    }

    private function extractTechStack(string $text): array
    {
        $lower = mb_strtolower($text);
        $keywords = [
            'PHP' => ['php', 'laravel', 'symfony'],
            'JavaScript/TypeScript' => ['javascript', 'typescript', 'node.js', 'nodejs', 'react', 'vue', 'angular'],
            'Python' => ['python', 'django', 'flask', 'fastapi'],
            'Java' => ['java', 'kotlin', 'scala', 'spring'],
            'Go' => ['golang', ' go '],
            'Rust' => ['rust'],
            'C#/.NET' => ['c#', '.net', 'dotnet', 'asp.net'],
            'AI/ML' => ['artificial intelligence', 'machine learning', 'deep learning', 'tensorflow', 'pytorch', ' llm ', 'openai', 'langchain'],
            'Cloud/DevOps' => ['aws', 'azure', 'gcp', 'google cloud', 'docker', 'kubernetes', 'terraform', 'ci/cd', 'devops'],
            'Databases' => ['mysql', 'postgresql', 'postgres', 'mongodb', 'redis', 'sql'],
            'Mobile' => ['ios', 'android', 'swift', 'kotlin', 'react native', 'flutter'],
            'Frontend' => ['html', 'css', 'sass', 'tailwind'],
        ];

        $found = [];
        foreach ($keywords as $label => $needles) {
            foreach ($needles as $needle) {
                $needle = trim($needle);
                if ($needle === '') {
                    continue;
                }
                // Word-ish boundaries so "go" doesn't match "django".
                $pattern = '/(?<![a-z0-9+#.])'.preg_quote($needle, '/').'(?![a-z0-9+#])/i';
                if (preg_match($pattern, ' '.$lower.' ', $i)) {
                    $found[] = $label;
                    break;
                }
            }
            if (count($found) >= 12) {
                break;
            }
        }

        return $found;
    }

    private function extractEducation(string $text): ?string
    {
        if (preg_match('/ph\.?\s?d|doctorate/i', $text)) {
            return 'phd';
        }
        if (preg_match('/master\'?s?|\bmsc\b|\bmba\b/i', $text)) {
            return 'master';
        }
        if (preg_match('/bachelor\'?s?|\bbsc\b|b\.?\s?tech|undergraduate/i', $text)) {
            return 'bachelor';
        }
        if (preg_match('/associate|technicien/i', $text)) {
            return 'associate';
        }
        if (preg_match('/bootcamp|self[- ]?taught|no degree/i', $text)) {
            return 'self-taught';
        }

        return null;
    }

    private function extractRegions(string $text): array
    {
        $lower = mb_strtolower($text);
        $regions = [];

        if (preg_match('/\beurope(an)?\b|\beu\b|\bgermany\b|\bfrance\b|\bnetherlands\b|\bspain\b|\bpoland\b|\bportugal\b|\betherlands\b/i', $text)) {
            $regions[] = 'Europe';
        }
        if (preg_match('/north america|\busa\b|\bu\.?s\.?a?\.?\b|\bcanada\b|\bamerican\b|\bunited states\b/i', $text)) {
            $regions[] = 'North America';
        }
        if (preg_match('/asia|\bjapan\b|\bsingapore\b|\baustralia\b|\bindia\b/i', $text)) {
            $regions[] = 'Asia-Pacific';
        }
        if (preg_match('/\bremote\b/i', $text)) {
            $regions[] = 'Remote';
        }

        return $regions;
    }
}
