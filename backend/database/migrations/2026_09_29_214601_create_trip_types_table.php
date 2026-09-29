<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('trip_types', function (Blueprint $table) {
            $table->id();
            $table->string('name')->unique(); // Aventura, Relax, Cultural, Gastronómico
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('trip_types');
    }
};