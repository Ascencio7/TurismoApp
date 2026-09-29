<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('destination_trip_type', function (Blueprint $table) {
            $table->id();
            $table->foreignId('destination_id')->constrained()->cascadeOnDelete();
            $table->foreignId('trip_type_id')->constrained()->cascadeOnDelete();
            $table->unique(['destination_id', 'trip_type_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('destination_trip_type');
    }
};