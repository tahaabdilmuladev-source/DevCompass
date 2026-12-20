<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'name', 'short', 'city', 'country', 'country_code',
    'lat', 'lng', 'tuition_yearly', 'monthly_rent',
    'language', 'scholarships_available', 'ranking', 'website_url',
])]
class University extends Model
{
    protected function casts(): array
    {
        return [
            'lat' => 'float',
            'lng' => 'float',
            'tuition_yearly' => 'integer',
            'monthly_rent' => 'integer',
            'scholarships_available' => 'boolean',
            'ranking' => 'integer',
        ];
    }
}
