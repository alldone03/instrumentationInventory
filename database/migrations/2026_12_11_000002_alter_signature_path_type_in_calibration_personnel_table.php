<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('calibration_personnel', function (Blueprint $table) {
            $table->text('signature_path')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('calibration_personnel', function (Blueprint $table) {
            $table->string('signature_path')->nullable()->change();
        });
    }
};
