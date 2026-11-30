<?php

use App\Models\Tenant;
use App\Modules\Administration\Models\Role;
use App\Support\Tenancy\TenantContext;
use Illuminate\Database\Migrations\Migration;

return new class extends Migration
{
    /**
     * Give every existing company the cashier role that new companies receive
     * from the tenant provisioner.
     */
    public function up(): void
    {
        Tenant::query()->each(function (Tenant $tenant): void {
            app(TenantContext::class)->run($tenant, function (): void {
                Role::query()->firstOrCreate(
                    ['name' => 'Cajero'],
                    [
                        'permissions' => [
                            'sales.tpv.access',
                            'cash.sessions.view',
                            'cash.sessions.create',
                            'cash.sessions.close',
                            'inventory.stock.view',
                        ],
                        'is_active' => true,
                    ],
                );
            });
        });
    }

    public function down(): void
    {
        Role::query()
            ->withoutGlobalScope('tenant')
            ->where('name', 'Cajero')
            ->whereDoesntHave('users')
            ->delete();
    }
};
