<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Country extends Model
{
    protected $fillable = ['name', 'abbreviation', 'official_language'];

    public function costOfLiving()
    {
        return $this->hasOne(CostOfLiving::class);
    }

    public function educationCost()
    {
        return $this->hasOne(EducationCost::class);
    }

    public function developers()
    {
        return $this->hasMany(Developer::class);
    }
}