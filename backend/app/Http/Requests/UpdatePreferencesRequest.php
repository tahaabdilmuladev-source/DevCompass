<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdatePreferencesRequest extends FormRequest
{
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
}
