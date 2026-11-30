<?php

use App\Models\Tenant;
use App\Models\User;
use App\Modules\Administration\Models\Role;
use App\Modules\Administration\Models\TaxRate;
use App\Modules\Cash\Actions\OpenCashSession;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\InventoryStock;
use App\Modules\Inventory\Models\Warehouse;
use App\Modules\Sales\Models\Customer;
use App\Support\Tenancy\TenantContext;

/**
 * @return array{0: Tenant, 1: User, 2: Warehouse, 3: Product}
 */
function tpvCatalog(string $slug): array
{
    $tenant = makeTenant($slug);
    $cashier = makeCashier($tenant);

    app(TenantContext::class)->set($tenant);

    $warehouse = Warehouse::factory()->create();
    $product = Product::factory()->create([
        'name' => 'Café americano',
        'sale_price' => '35.00',
    ]);

    InventoryStock::factory()->create([
        'product_id' => $product->id,
        'warehouse_id' => $warehouse->id,
        'quantity_on_hand' => '10.000',
    ]);

    app(OpenCashSession::class)->execute([
        'warehouse_id' => $warehouse->id,
        'opening_balance' => '0.00',
    ], $cashier);

    app(TenantContext::class)->set(null);

    return [$tenant, $cashier, $warehouse, $product];
}

it('finds a product by barcode with its stock', function () {
    [, $cashier, , $product] = tpvCatalog('lookup-barcode');

    $product->update(['barcode' => '7501234567890']);

    $this->actingAs($cashier)
        ->getJson(route('tpv.products.lookup', ['code' => '7501234567890']))
        ->assertOk()
        ->assertJsonPath('match.id', $product->id)
        ->assertJsonPath('match.name', 'Café americano')
        ->assertJsonPath('match.stock', '10.000');
});

it('finds a product by sku', function () {
    [, $cashier, , $product] = tpvCatalog('lookup-sku');

    $this->actingAs($cashier)
        ->getJson(route('tpv.products.lookup', ['code' => $product->sku]))
        ->assertOk()
        ->assertJsonPath('match.id', $product->id);
});

it('finds a variant by barcode and returns its price', function () {
    [$tenant, $cashier, $warehouse, $product] = tpvCatalog('lookup-variant');

    [$variant] = app(TenantContext::class)->run($tenant, function () use ($product, $warehouse): array {
        $variant = ProductVariant::factory()->forProduct($product)->create([
            'name' => 'Grande',
            'barcode' => '7509999999999',
            'sale_price' => '45.00',
        ]);

        InventoryStock::factory()->create([
            'product_id' => $product->id,
            'product_variant_id' => $variant->id,
            'warehouse_id' => $warehouse->id,
            'quantity_on_hand' => '4.000',
        ]);

        return [$variant];
    });

    app(TenantContext::class)->set(null);

    $this->actingAs($cashier)
        ->getJson(route('tpv.products.lookup', ['code' => '7509999999999']))
        ->assertOk()
        ->assertJsonPath('match.id', $product->id)
        ->assertJsonPath('match.variant.id', $variant->id)
        ->assertJsonPath('match.variant.sale_price', '45.00')
        ->assertJsonPath('match.stock', '4.000');
});

it('returns no match for an unknown code', function () {
    [, $cashier] = tpvCatalog('lookup-none');

    $this->actingAs($cashier)
        ->getJson(route('tpv.products.lookup', ['code' => 'NO-EXISTE']))
        ->assertOk()
        ->assertJsonPath('match', null);
});

it('searches products by name', function () {
    [, $cashier] = tpvCatalog('lookup-search');

    $this->actingAs($cashier)
        ->getJson(route('tpv.products.search', ['q' => 'café']))
        ->assertOk()
        ->assertJsonCount(1, 'results')
        ->assertJsonPath('results.0.name', 'Café americano');
});

it('does not find products from another company', function () {
    [, $cashier] = tpvCatalog('lookup-tenant-a');

    $otherTenant = makeTenant('lookup-tenant-b');

    app(TenantContext::class)->run($otherTenant, function (): void {
        Product::factory()->create([
            'name' => 'Producto ajeno',
            'barcode' => '7500000000001',
        ]);
    });

    app(TenantContext::class)->set(null);

    $this->actingAs($cashier)
        ->getJson(route('tpv.products.lookup', ['code' => '7500000000001']))
        ->assertOk()
        ->assertJsonPath('match', null);
});

it('creates a customer from the tpv', function () {
    [$tenant, $cashier] = tpvCatalog('lookup-customer');

    $this->actingAs($cashier)
        ->postJson(route('tpv.customers.store'), [
            'first_name' => 'Ana',
            'last_name' => 'Ramírez',
            'phone' => '5551234567',
        ])
        ->assertCreated()
        ->assertJsonPath('customer.first_name', 'Ana')
        ->assertJsonPath('customer.full_name', 'Ana Ramírez');

    $customer = Customer::query()
        ->withoutGlobalScope('tenant')
        ->where('tenant_id', $tenant->id)
        ->where('first_name', 'Ana')
        ->firstOrFail();

    expect($customer->is_default)->toBeFalse();
});

it('validates the customer payload', function () {
    [, $cashier] = tpvCatalog('lookup-customer-invalid');

    $this->actingAs($cashier)
        ->postJson(route('tpv.customers.store'), ['first_name' => ''])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['first_name', 'last_name']);
});

it('shares the active tax rates with the tpv page', function () {
    [$tenant, $cashier] = tpvCatalog('lookup-taxes');

    app(TenantContext::class)->run($tenant, function (): void {
        TaxRate::factory()->create(['name' => 'IVA 16', 'rate' => '16.0000']);
    });

    $this->actingAs($cashier)
        ->get(route('tpv.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('Sales/Tpv/Index')
            ->has('taxRates', 1)
            ->where('taxRates.0.name', 'IVA 16')
            ->has('paymentMethods')
            ->where('paymentMethods.0.value', 'CASH'));
});

it('searches customers from the tpv', function () {
    [$tenant, $cashier] = tpvCatalog('lookup-customer-search');

    app(TenantContext::class)->run($tenant, fn () => Customer::factory()->create([
        'first_name' => 'Beto',
        'last_name' => 'Suárez',
    ]));

    $this->actingAs($cashier)
        ->getJson(route('tpv.customers.index', ['q' => 'Suárez']))
        ->assertOk()
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.first_name', 'Beto');
});

it('does not list customers from another company', function () {
    [, $cashier] = tpvCatalog('lookup-customer-a');

    $otherTenant = makeTenant('lookup-customer-b');

    app(TenantContext::class)->run($otherTenant, fn () => Customer::factory()->create([
        'first_name' => 'Cliente',
        'last_name' => 'Ajeno',
    ]));

    app(TenantContext::class)->set(null);

    $this->actingAs($cashier)
        ->getJson(route('tpv.customers.index', ['q' => 'Ajeno']))
        ->assertOk()
        ->assertJsonCount(0, 'data');
});

it('denies the lookup endpoints without the tpv permission', function () {
    [$tenant, , , $product] = tpvCatalog('lookup-denied');

    $role = app(TenantContext::class)->run(
        $tenant,
        fn () => Role::factory()->withPermissions(['catalog.products.view'])
            ->create(['name' => 'Solo catálogo lookup']),
    );

    $user = makeTenantUser($tenant, $role);

    $this->actingAs($user)
        ->getJson(route('tpv.products.lookup', ['code' => $product->sku]))
        ->assertForbidden();

    $this->actingAs($user)
        ->postJson(route('tpv.customers.store'), [
            'first_name' => 'Ana',
            'last_name' => 'Ramírez',
        ])
        ->assertForbidden();
});
