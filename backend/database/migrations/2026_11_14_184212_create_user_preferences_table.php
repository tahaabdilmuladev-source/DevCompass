<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
{
    Schema::create('user_preferences', function (Blueprint $table) {
        $table->id();
        $table->foreignId('user_id')->constrained()->cascadeOnDelete();
        $table->enum('persona_type', ['developer', 'student']);
        $table->decimal('target_salary_usd', 12, 2)->nullable();
        $table->decimal('target_tuition_budget_usd', 10, 2)->nullable();
        $table->decimal('monthly_living_budget_usd', 10, 2)->nullable();
        $table->string('target_job_role')->nullable();
        $table->string('spoken_languages')->nullable();
        $table->boolean('willing_to_relocate')->default(false);
        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_preferences');
    }
};
