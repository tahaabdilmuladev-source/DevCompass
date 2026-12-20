<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidatesArrayBounds;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class RecommendRequest extends FormRequest
{
    use ValidatesArrayBounds;

    public function authorize(): bool
    {
        return true; // public endpoint — rate limited per IP at the route level
    }

    public function rules(): array
    {
        return [
            'persona' => ['required', Rule::in(['developer', 'student'])],
            // preferences is free-form calibration data — item-count + byte caps.
            'preferences' => ['nullable', 'array', 'max:60'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(fn (Validator $v) => $this->guardArrayBytes($v, ['preferences'], 4096));
    }
}
