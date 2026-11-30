<?php

use App\Models\Tenant;
use App\Modules\Sales\Models\Customer;
use App\Support\Tenancy\TenantContext;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Give every existing company the walk-in customer used by the TPV.
     */
    public function up(): void
    {
        Tenant::query()->each(function (Tenant $tenant): void {
            app(TenantContext::class)->run($tenant, function (): void {
                Customer::defaultFor();
            });
        });
    }

    public function down(): void
    {
        Customer::query()
            ->withoutGlobalScope('tenant')
            ->where('is_default', true)
            ->whereDoesntHave('sales')
            ->delete();
    }
};
