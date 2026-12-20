<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidatesArrayBounds;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdatePreferencesRequest extends FormRequest
{
    use ValidatesArrayBounds;

    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            // is_admin / role are deliberately not validated — they can never
            // be mass-assigned onto the user through this endpoint.
            'persona' => ['sometimes', Rule::in(['developer', 'student'])],
            'calibration_prefs' => ['sometimes', 'nullable', 'array', 'max:60'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        // calibration_prefs stays free-form (calibration chips) — byte cap only.
        $validator->after(fn (Validator $v) => $this->guardArrayBytes($v, ['calibration_prefs'], 4096));
    }
}
