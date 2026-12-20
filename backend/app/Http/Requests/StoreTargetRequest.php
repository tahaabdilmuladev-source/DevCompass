<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTargetRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return [
            // user_id / id are never accepted — ownership comes from the token.
            'target_type' => ['required', Rule::in(['country', 'university'])],
            'target_key' => ['required', 'string', 'max:255'],
            'payload' => ['nullable', 'array', 'max:50'],
        ];
    }
}
