<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RegisterRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'min:2', 'max:255', 'regex:/^[\pL\pM\s\-.\'’]+$/u'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:128'],
            // Privilege fields are intentionally absent — validated() drops them.
            'persona' => ['nullable', Rule::in(['developer', 'student'])],
            'calibration_prefs' => ['nullable', 'array'],
        ];
    }
}
