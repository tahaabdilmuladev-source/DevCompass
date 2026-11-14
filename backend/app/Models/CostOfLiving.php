<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CostOfLiving extends Model
{
    protected $fillable = ['country_id', 'cost_of_living_index', 'local_purchasing_power_index'];

    public function country()
    {
        return $this->belongsTo(Country::class);
    }
}
