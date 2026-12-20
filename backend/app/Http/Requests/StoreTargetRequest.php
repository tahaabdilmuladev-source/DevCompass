<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\ValidatesArrayBounds;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreTargetRequest extends FormRequest
{
    use ValidatesArrayBounds;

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
            // payload mirrors a saved record — free-form keys, bounded bytes.
            'payload' => ['nullable', 'array', 'max:50'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(fn (Validator $v) => $this->guardArrayBytes($v, ['payload'], 8192));
    }
}
