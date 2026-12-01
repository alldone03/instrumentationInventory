<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('stock_opname_logs', function (Blueprint $table) {
            $table->string('type')->default('opname')->after('user_id');
            $table->integer('incoming_qty')->nullable()->after('new_actual_stock');
            $table->string('po_number')->nullable()->after('incoming_qty');
            $table->string('arrival_date')->nullable()->after('po_number');
            $table->string('photo_path')->nullable()->after('arrival_date');
        });
    }

    public function down(): void
    {
        Schema::table('stock_opname_logs', function (Blueprint $table) {
            $table->dropColumn(['type', 'incoming_qty', 'po_number', 'arrival_date', 'photo_path']);
        });
    }
};
