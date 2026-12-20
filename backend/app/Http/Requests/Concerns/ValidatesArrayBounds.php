<?php

namespace App\Http\Requests\Concerns;

use Illuminate\Validation\Validator;

/**
 * Extra bounds for free-form array inputs that `max:N` (item count) cannot
 * express: serialized byte size and top-level key allow-lists. Prevents
 * oversized or unexpected payloads from being forwarded into prompts,
 * stored JSON columns, or preference blobs.
 */
trait ValidatesArrayBounds
{
    protected function guardArrayBytes(Validator $validator, array $fields, int $maxBytes): void
    {
        foreach ($fields as $field) {
            $value = $this->input($field);
            if (is_array($value) && strlen((string) json_encode($value)) > $maxBytes) {
                $validator->errors()->add($field, "The {$field} field is too large.");
            }
        }
    }

    protected function guardKeys(Validator $validator, string $field, array $allowedKeys): void
    {
        $value = $this->input($field);
        if (! is_array($value)) {
            return;
        }
        $extra = array_diff(array_map('strval', array_keys($value)), $allowedKeys);
        if ($extra !== []) {
            $validator->errors()->add(
                $field,
                'The '.$field.' field contains unsupported keys: '.implode(', ', array_slice($extra, 0, 5)).'.'
            );
        }
    }
}
