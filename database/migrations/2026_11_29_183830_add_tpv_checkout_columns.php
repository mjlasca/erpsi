<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('sales', function (Blueprint $table): void {
            $table->uuid('client_transaction_id')->nullable()->after('invoice_number');
            $table->unique(['tenant_id', 'client_transaction_id']);
        });

        Schema::table('customers', function (Blueprint $table): void {
            $table->boolean('is_default')->default(false)->after('is_active');
            $table->index(['tenant_id', 'is_default']);
        });
    }

    public function down(): void
    {
        Schema::table('sales', function (Blueprint $table): void {
            $table->dropUnique(['tenant_id', 'client_transaction_id']);
            $table->dropColumn('client_transaction_id');
        });

        Schema::table('customers', function (Blueprint $table): void {
            $table->dropIndex(['tenant_id', 'is_default']);
            $table->dropColumn('is_default');
        });
    }
};
