<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('universities', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('short')->nullable();
            $table->string('city')->nullable();
            $table->string('country');
            $table->string('country_code', 3)->index();
            $table->decimal('lat', 10, 7);
            $table->decimal('lng', 10, 7);
            $table->unsignedInteger('tuition_yearly')->default(0);
            $table->unsignedInteger('monthly_rent')->default(0);
            $table->string('language', 8)->default('en');
            $table->boolean('scholarships_available')->default(false);
            $table->unsignedSmallInteger('ranking')->nullable();
            $table->string('website_url')->nullable();
            $table->timestamps();

            $table->unique('name');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('universities');
    }
};
