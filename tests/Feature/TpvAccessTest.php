<?php

use App\Models\Tenant;
use App\Models\User;
use App\Modules\Administration\Models\Role;
use App\Support\Tenancy\TenantContext;
use App\Support\Tenancy\TenantProvisioner;
use Database\Seeders\TenantSeeder;
use Database\Seeders\TpvCashierSeeder;

it('lets a cashier open the tpv', function () {
    $tenant = makeTenant('tpv');
    $cashier = makeCashier($tenant);

    $this->actingAs($cashier)
        ->get(route('tpv.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Sales/Tpv/Index')
            ->where('shift', null));
});

it('requires authentication to reach the tpv', function () {
    $this->get(route('tpv.index'))
        ->assertRedirect(route('login.index'));
});

it('denies the tpv to users without the permission', function () {
    $tenant = makeTenant('tpv-denied');
    $user = makeTenantUser($tenant);

    $role = app(TenantContext::class)->run(
        $tenant,
        fn () => Role::factory()->withPermissions([
            'catalog.products.view',
        ])->create(['name' => 'Solo catálogo']),
    );

    $user->tenants()->updateExistingPivot($tenant->id, ['role_id' => $role->id]);

    $this->actingAs($user->refresh())
        ->get(route('tpv.index'))
        ->assertForbidden();
});

it('redirects cashier-only users from the dashboard to the tpv', function () {
    $tenant = makeTenant('tpv-redirect');
    $cashier = makeCashier($tenant);

    $this->actingAs($cashier)
        ->get(route('dashboard'))
        ->assertRedirect(route('tpv.index'));
});

it('keeps administrators on the dashboard', function () {
    $tenant = makeTenant('tpv-admin');
    $admin = makeTenantUser($tenant);

    $this->actingAs($admin)
        ->get(route('dashboard'))
        ->assertOk();
});

it('blocks a cashier from administrative modules', function () {
    $tenant = makeTenant('tpv-blocked');
    $cashier = makeCashier($tenant);

    $this->actingAs($cashier)
        ->get(route('catalog.products.index'))
        ->assertForbidden();

    $this->actingAs($cashier)
        ->get(route('sales.sales.index'))
        ->assertForbidden();
});

it('provisions the cashier role for new tenants', function () {
    $tenant = makeTenant('tpv-provision');

    app(TenantProvisioner::class)->provision($tenant);

    $role = app(TenantContext::class)->run(
        $tenant,
        fn () => Role::query()->where('name', 'Cajero')->firstOrFail(),
    );

    expect($role->permissions)->toContain('sales.tpv.access')
        ->and($role->hasPermission('sales.tpv.access'))->toBeTrue()
        ->and($role->hasPermission('sales.sales.view'))->toBeFalse();
});

it('seeds a cashier user limited to the tpv', function () {
    $this->seed(TenantSeeder::class);
    $this->seed(TpvCashierSeeder::class);
    $this->seed(TpvCashierSeeder::class);

    $tenant = Tenant::query()->where('slug', 'default')->firstOrFail();
    $user = User::query()->where('email', 'cajero@erpsi.test')->firstOrFail();

    $role = app(TenantContext::class)->run(
        $tenant,
        fn () => $user->currentRole(),
    );

    expect(User::query()->where('email', 'cajero@erpsi.test')->count())->toBe(1)
        ->and($user->is_active)->toBeTrue()
        ->and($user->is_platform_admin)->toBeFalse()
        ->and($role?->name)->toBe('Cajero')
        ->and($role?->hasPermission('sales.tpv.access'))->toBeTrue()
        ->and($role?->hasPermission('sales.sales.view'))->toBeFalse();

    $this->actingAs($user)
        ->get(route('tpv.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('Sales/Tpv/Index'));
});
