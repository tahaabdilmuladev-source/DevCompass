<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Developer extends Model
{
    protected $fillable = [
        'country_id', 'ed_level', 'years_code_pro', 
        'dev_type', 'languages', 'converted_comp_yearly', 'remote_work'
    ];

    public function country()
    {
        return $this->belongsTo(Country::class);
    }
}