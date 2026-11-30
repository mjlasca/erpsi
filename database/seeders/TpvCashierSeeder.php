<?php

namespace Database\Seeders;

use App\Models\Tenant;
use App\Models\User;
use App\Modules\Administration\Models\Role;
use App\Support\Tenancy\TenantContext;
use App\Support\Tenancy\TenantProvisioner;
use Illuminate\Database\Seeder;

class TpvCashierSeeder extends Seeder
{
    /**
     * Create a cashier that only has access to the TPV.
     */
    public function run(): void
    {
        $tenant = Tenant::query()->where('slug', 'default')->firstOrFail();

        app(TenantProvisioner::class)->provision($tenant);

        app(TenantContext::class)->run($tenant, function () use ($tenant): void {
            $role = Role::query()->where('name', 'Cajero')->firstOrFail();

            $user = User::query()->updateOrCreate(
                ['email' => 'cajero@erpsi.test'],
                [
                    'name' => 'Cajero TPV',
                    'password' => 'password',
                    'role_id' => $role->id,
                    'is_active' => true,
                    'is_platform_admin' => false,
                    'email_verified_at' => now(),
                ],
            );

            $user->tenants()->syncWithoutDetaching([
                $tenant->id => [
                    'role_id' => $role->id,
                    'is_default' => true,
                    'is_active' => true,
                ],
            ]);
        });
    }
}
