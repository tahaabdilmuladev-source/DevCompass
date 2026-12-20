<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AnalyzeRequest extends FormRequest
{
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
            'calibration_prefs' => ['nullable', 'array', 'max:50'],
            'university' => ['nullable', 'array', 'max:30'],
        ];
    }
}
