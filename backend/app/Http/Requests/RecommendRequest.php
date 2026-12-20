<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class RecommendRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // public endpoint — rate limited per IP at the route level
    }

    public function rules(): array
    {
        return [
            'persona' => ['required', Rule::in(['developer', 'student'])],
            'preferences' => ['nullable', 'array', 'max:60'],
        ];
    }
}
