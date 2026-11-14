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
    Schema::create('developers', function (Blueprint $table) {
        $table->id();
        $table->foreignId('country_id')->constrained()->cascadeOnDelete();
        $table->string('ed_level')->nullable();
        $table->string('years_code_pro')->nullable();
        $table->string('dev_type')->nullable();
        $table->text('languages')->nullable();
        $table->decimal('converted_comp_yearly', 12, 2)->nullable();
        $table->string('remote_work')->nullable();
        $table->timestamps();
    });
}

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('developers');
    }
};
