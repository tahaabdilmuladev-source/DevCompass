<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class UserPreference extends Model
{
    protected $fillable = [
        'user_id', 'persona_type', 'target_salary_usd', 
        'target_tuition_budget_usd', 'monthly_living_budget_usd',
        'target_job_role', 'spoken_languages', 'willing_to_relocate'
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
