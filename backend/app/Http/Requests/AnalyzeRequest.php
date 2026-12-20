<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidatesArrayBounds;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class AnalyzeRequest extends FormRequest
{
    use ValidatesArrayBounds;

    // Only these metric keys are ever read into the Gemini prompt.
    private const METRIC_KEYS = [
        'avg_salary_usd', 'cost_of_living_index', 'dev_purchasing_power_score',
        'developer_count', 'avg_tuition_usd', 'avg_student_rent_usd',
    ];

    // Mirrors the university shape the controller is allowed to forward.
    private const UNIVERSITY_KEYS = [
        'id', 'name', 'city', 'country', 'tuition_usd', 'rent_usd',
        'language', 'scholarship', 'website_url', 'lat', 'lng',
    ];

    public function authorize(): bool
    {
        return true; // public endpoint — rate limited per IP at the route level
    }

    public function rules(): array
    {
        return [
            'country' => ['required', 'string', 'max:120'],
            'persona' => ['required', Rule::in(['developer', 'student'])],
            'metrics' => ['nullable', 'array', 'max:30'],
            // calibration_prefs is intentionally free-form (user chips like
            // vibe/stack) — bounded by serialized size only.
            'calibration_prefs' => ['nullable', 'array', 'max:50'],
            'university' => ['nullable', 'array', 'max:30'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator) {
            $this->guardArrayBytes($validator, ['metrics', 'calibration_prefs', 'university'], 4096);
            $this->guardKeys($validator, 'metrics', self::METRIC_KEYS);
            $this->guardKeys($validator, 'university', self::UNIVERSITY_KEYS);
        });
    }
}
