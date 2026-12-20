<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('saved_targets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('target_type'); // 'country' | 'university'
            $table->string('target_key');
            $table->json('payload')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'target_type', 'target_key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('saved_targets');
    }
};
