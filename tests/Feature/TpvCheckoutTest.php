<?php

use App\Models\Tenant;
use App\Models\User;
use App\Modules\Administration\Models\Role;
use App\Modules\Cash\Actions\OpenCashSession;
use App\Modules\Cash\Models\CashSession;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\InventoryStock;
use App\Modules\Inventory\Models\Warehouse;
use App\Modules\Payments\Models\Payment;
use App\Modules\Sales\Enums\SaleStatus;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Models\Sale;
use App\Support\Tenancy\TenantContext;
use Illuminate\Support\Str;

/**
 * @return array{0: Tenant, 1: User, 2: CashSession, 3: Product, 4: Warehouse}
 */
function tpvShift(string $slug): array
{
    $tenant = makeTenant($slug);
    $cashier = makeCashier($tenant);

    app(TenantContext::class)->set($tenant);

    $warehouse = Warehouse::factory()->create();
    $product = Product::factory()->create();

    InventoryStock::factory()->create([
        'product_id' => $product->id,
        'warehouse_id' => $warehouse->id,
        'quantity_on_hand' => '10.000',
    ]);

    $shift = app(OpenCashSession::class)->execute([
        'warehouse_id' => $warehouse->id,
        'opening_balance' => '0.00',
    ], $cashier);

    app(TenantContext::class)->set(null);

    return [$tenant, $cashier, $shift, $product, $warehouse];
}

/**
 * @return array<string, mixed>
 */
function tpvCheckoutPayload(Product $product, array $overrides = []): array
{
    return array_merge([
        'client_transaction_id' => (string) Str::uuid(),
        'details' => [[
            'product_id' => $product->id,
            'quantity' => '2.000',
            'unit_price' => '50.00',
            'discount' => '0.00',
        ]],
        'payments' => [[
            'payment_method' => 'CASH',
            'amount' => '100.00',
        ]],
    ], $overrides);
}

it('completes a sale with the walk-in customer on the open shift', function () {
    [$tenant, $cashier, $shift, $product, $warehouse] = tpvShift('checkout');

    $this->actingAs($cashier)
        ->post(route('tpv.checkout'), tpvCheckoutPayload($product))
        ->assertRedirect(route('tpv.index'))
        ->assertSessionHasNoErrors();

    $sale = Sale::query()->withoutGlobalScope('tenant')->latest('id')->firstOrFail();

    expect($sale->cash_session_id)->toBe($shift->id)
        ->and($sale->status)->toBe(SaleStatus::Paid)
        ->and($sale->total)->toBe('100.00')
        ->and($sale->customer->is_default)->toBeTrue();

    $payment = Payment::query()->latest('id')->firstOrFail();

    expect($payment->cash_session_id)->toBe($shift->id)
        ->and($payment->amount)->toBe('100.00')
        ->and(InventoryStock::query()
            ->where('product_id', $product->id)
            ->where('warehouse_id', $warehouse->id)
            ->value('quantity_on_hand'))->toBe('8.000');
});

it('requires an open shift to checkout', function () {
    $tenant = makeTenant('checkout-no-shift');
    $cashier = makeCashier($tenant);

    $product = app(TenantContext::class)->run(
        $tenant,
        fn () => Product::factory()->create(),
    );

    app(TenantContext::class)->set(null);

    $this->actingAs($cashier)
        ->post(route('tpv.checkout'), tpvCheckoutPayload($product))
        ->assertSessionHasErrors('shift');

    expect(Sale::query()->withoutGlobalScope('tenant')->count())->toBe(0);
});

it('returns the same sale when the checkout is retried', function () {
    [$tenant, $cashier, , $product, $warehouse] = tpvShift('checkout-retry');

    $payload = tpvCheckoutPayload($product);

    $this->actingAs($cashier)
        ->post(route('tpv.checkout'), $payload)
        ->assertSessionHasNoErrors();

    $this->actingAs($cashier)
        ->post(route('tpv.checkout'), $payload)
        ->assertSessionHasNoErrors();

    expect(Sale::query()->withoutGlobalScope('tenant')->count())->toBe(1)
        ->and(InventoryStock::query()
            ->where('product_id', $product->id)
            ->where('warehouse_id', $warehouse->id)
            ->value('quantity_on_hand'))->toBe('8.000');
});

it('uses the selected customer when the cashier provides one', function () {
    [$tenant, $cashier, , $product] = tpvShift('checkout-customer');

    $customer = app(TenantContext::class)->run(
        $tenant,
        fn () => Customer::factory()->create(),
    );

    app(TenantContext::class)->set(null);

    $this->actingAs($cashier)
        ->post(route('tpv.checkout'), tpvCheckoutPayload($product, [
            'customer_id' => $customer->id,
        ]))
        ->assertSessionHasNoErrors();

    $sale = Sale::query()->withoutGlobalScope('tenant')->latest('id')->firstOrFail();

    expect($sale->customer_id)->toBe($customer->id)
        ->and($sale->customer->is_default)->toBeFalse();
});

it('rejects a checkout whose payments do not match the total', function () {
    [$tenant, $cashier, , $product] = tpvShift('checkout-mismatch');

    $this->actingAs($cashier)
        ->post(route('tpv.checkout'), tpvCheckoutPayload($product, [
            'payments' => [[
                'payment_method' => 'CASH',
                'amount' => '90.00',
            ]],
        ]))
        ->assertSessionHasErrors('payments');

    expect(Sale::query()->withoutGlobalScope('tenant')->count())->toBe(0);
});

it('denies checkout to users without the tpv permission', function () {
    [$tenant, , , $product] = tpvShift('checkout-denied');

    $role = app(TenantContext::class)->run(
        $tenant,
        fn () => Role::factory()->withPermissions(['catalog.products.view'])
            ->create(['name' => 'Solo catálogo tpv']),
    );

    $user = makeTenantUser($tenant, $role);

    $this->actingAs($user)
        ->post(route('tpv.checkout'), tpvCheckoutPayload($product))
        ->assertForbidden();
});
