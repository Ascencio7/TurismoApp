<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('destinations', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('city');
            $table->string('country');
            $table->string('region');
            $table->enum('budget', ['Económico', 'Medio', 'Lujo']);
            $table->decimal('lat', 10, 6);
            $table->decimal('lon', 10, 6);
            $table->string('emoji', 10)->nullable();
            $table->string('color', 20)->nullable();
            $table->decimal('rating', 3, 1)->default(0);
            $table->text('desc')->nullable();
            $table->timestamps();

            $table->index(['country', 'region']);
            $table->index('budget');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('destinations');
    }
};