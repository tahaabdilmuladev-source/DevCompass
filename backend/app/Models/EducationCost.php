<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class EducationCost extends Model
{
    protected $fillable = ['country_id', 'avg_tuition_usd', 'avg_student_rent_usd'];

    public function country()
    {
        return $this->belongsTo(Country::class);
    }
}
