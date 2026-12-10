<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sensor_calibrations', function (Blueprint $table) {
            $table->string('instrument_name')->nullable()->change();
            $table->string('uut_photo_path')->nullable()->after('ambient_condition');
            $table->longText('calibrator_signature')->nullable()->after('calibrator_date');
            $table->longText('approver_signature')->nullable()->after('approver_date');
        });

        Schema::create('calibration_personnel', function (Blueprint $table) {
            $table->id();
            $table->string('role_type'); // 'calibrator' | 'supervisor'
            $table->string('name');
            $table->string('position')->nullable();
            $table->timestamps();

            $table->unique(['role_type', 'name']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('calibration_personnel');

        Schema::table('sensor_calibrations', function (Blueprint $table) {
            $table->dropColumn(['uut_photo_path', 'calibrator_signature', 'approver_signature']);
            $table->string('instrument_name')->nullable(false)->change();
        });
    }
};
