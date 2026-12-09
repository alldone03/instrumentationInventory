<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('sensor_calibrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();

            // Header Dokumen
            $table->string('document_number')->nullable();
            $table->string('revision_number')->nullable();
            $table->date('issue_date')->nullable();

            // 1. Identitas Peralatan (UUT)
            $table->string('tag_number');
            $table->string('instrument_name');
            $table->string('location')->nullable();
            $table->string('lrv')->nullable();
            $table->string('urv')->nullable();
            $table->string('range_unit')->default('bar');
            $table->string('manufacturer')->nullable();
            $table->string('model_type')->nullable();
            $table->string('serial_number')->nullable();
            $table->string('output_signal')->default('4-20 mA');
            $table->date('calibration_date')->nullable();
            $table->date('due_date')->nullable();
            $table->decimal('tolerance_percent', 6, 2)->default(0.50);
            $table->string('ambient_condition')->nullable();

            // 2. Peralatan Standar & 3. Tabel Hasil Pengujian (JSON)
            $table->json('reference_standards')->nullable();
            $table->json('test_points')->nullable();

            // Ringkasan Error & Status
            $table->decimal('max_error_as_found', 8, 3)->nullable();
            $table->decimal('max_error_as_left', 8, 3)->nullable();
            $table->string('status_as_found')->nullable();
            $table->string('status_as_left')->nullable();

            // 4. Kesimpulan & Catatan
            $table->string('suitability_status')->nullable();
            $table->text('adjustment_notes')->nullable();
            $table->text('recommendation_notes')->nullable();

            // 5. Pengesahan & Otorisasi
            $table->string('calibrator_name')->nullable();
            $table->string('calibrator_position')->nullable();
            $table->date('calibrator_date')->nullable();

            $table->string('approval_status')->default('pending'); // pending, approved, rejected
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->string('approver_name')->nullable();
            $table->string('approver_position')->nullable();
            $table->date('approver_date')->nullable();
            $table->text('rejection_reason')->nullable();

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sensor_calibrations');
    }
};
