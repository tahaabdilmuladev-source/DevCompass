<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ParseCvRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // auth:sanctum middleware guards the route
    }

    public function rules(): array
    {
        return [
            'file' => ['required', 'file', 'mimes:pdf,docx', 'max:2048'],
        ];
    }
}
