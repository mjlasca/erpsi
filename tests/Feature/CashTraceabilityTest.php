<?php

use App\Modules\Administration\Models\Role;
use App\Modules\Cash\Actions\CloseCashSession;
use App\Modules\Cash\Actions\OpenCashSession;
use App\Modules\Cash\Enums\CashSessionStatus;
use App\Modules\Catalog\Models\Product;
use App\Modules\Inventory\Models\InventoryStock;
use App\Modules\Inventory\Models\Warehouse;
use App\Modules\Payments\Actions\RecordPayment;
use App\Modules\Payments\Models\Payment;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Models\Sale;
use App\Support\Tenancy\TenantContext;
use Illuminate\Validation\ValidationException;

/**
 * @return array{0: Sale, 1: Product, 2: Warehouse, 3: Customer}
 */
function saleWithStockForCashier(string $quantity = '2.000'): array
{
    $warehouse = Warehouse::factory()->create();
    $product = Product::factory()->create();
    $customer = Customer::factory()->create();

    InventoryStock::factory()->create([
        'product_id' => $product->id,
        'warehouse_id' => $warehouse->id,
        'quantity_on_hand' => '10.000',
    ]);

    $sale = Sale::factory()->create([
        'customer_id' => $customer->id,
        'warehouse_id' => $warehouse->id,
        'total' => '100.00',
        'balance' => '100.00',
    ]);

    return [$sale, $product, $warehouse, $customer];
}

it('links a sale and its payments to the cashier open session', function () {
    $tenant = makeTenant('trace');
    $user = makeTenantUser($tenant);

    app(TenantContext::class)->set($tenant);

    $warehouse = Warehouse::factory()->create();
    $product = Product::factory()->create();
    $customer = Customer::factory()->create();

    InventoryStock::factory()->create([
        'product_id' => $product->id,
        'warehouse_id' => $warehouse->id,
        'quantity_on_hand' => '10.000',
    ]);

    $session = app(OpenCashSession::class)->execute([
        'warehouse_id' => $warehouse->id,
        'opening_balance' => '100.00',
    ], $user);

    app(TenantContext::class)->set(null);

    $this->actingAs($user)
        ->post(route('sales.sales.store'), [
            'customer_id' => $customer->id,
            'warehouse_id' => $warehouse->id,
            'sale_date' => now()->toDateString(),
            'details' => [[
                'product_id' => $product->id,
                'quantity' => '2.000',
                'unit_price' => '50.00',
                'discount' => '0.00',
            ]],
        ])
        ->assertSessionHasNoErrors();

    $sale = Sale::query()->withoutGlobalScope('tenant')->latest('id')->firstOrFail();

    expect($sale->cash_session_id)->toBe($session->id);

    $this->actingAs($user)
        ->post(route('sales.sales.pay', $sale), [
            'payments' => [[
                'payment_method' => 'CASH',
                'amount' => '100.00',
            ]],
        ])
        ->assertSessionHasNoErrors();

    $payment = Payment::query()->latest('id')->firstOrFail();

    expect($payment->cash_session_id)->toBe($session->id)
        ->and($sale->refresh()->status->value)->toBe('PAID');
});

it('keeps the session empty when the cashier has no open shift', function () {
    $tenant = makeTenant('trace-none');
    $user = makeTenantUser($tenant);

    app(TenantContext::class)->set($tenant);

    $warehouse = Warehouse::factory()->create();
    $product = Product::factory()->create();
    $customer = Customer::factory()->create();

    InventoryStock::factory()->create([
        'product_id' => $product->id,
        'warehouse_id' => $warehouse->id,
        'quantity_on_hand' => '10.000',
    ]);

    app(TenantContext::class)->set(null);

    $this->actingAs($user)
        ->post(route('sales.sales.store'), [
            'customer_id' => $customer->id,
            'warehouse_id' => $warehouse->id,
            'sale_date' => now()->toDateString(),
            'details' => [[
                'product_id' => $product->id,
                'quantity' => '1.000',
                'unit_price' => '10.00',
                'discount' => '0.00',
            ]],
        ])
        ->assertSessionHasNoErrors();

    $sale = Sale::query()->withoutGlobalScope('tenant')->latest('id')->firstOrFail();

    expect($sale->cash_session_id)->toBeNull();
});

it('prevents a cashier from closing another cashier shift', function () {
    $tenant = makeTenant('trace-close');
    $owner = makeTenantUser($tenant);

    $cashierRole = app(TenantContext::class)->run(
        $tenant,
        fn () => Role::factory()->withPermissions([
            'cash.sessions.view',
            'cash.sessions.close',
        ])->create(),
    );

    $otherCashier = makeTenantUser($tenant, $cashierRole);

    app(TenantContext::class)->set($tenant);

    $session = app(OpenCashSession::class)->execute([
        'opening_balance' => '0.00',
    ], $owner);

    app(TenantContext::class)->set(null);

    $this->actingAs($otherCashier)
        ->post(route('cash.sessions.close', $session), ['counted_cash' => '0.00'])
        ->assertForbidden();

    expect($session->refresh()->status)->toBe(CashSessionStatus::Open);
});

it('allows a supervisor to close another cashier shift', function () {
    $tenant = makeTenant('trace-super');
    $owner = makeTenantUser($tenant);

    $supervisorRole = app(TenantContext::class)->run(
        $tenant,
        fn () => Role::factory()->withPermissions([
            'cash.sessions.view',
            'cash.sessions.close',
            'cash.sessions.close_any',
        ])->create(),
    );

    $supervisor = makeTenantUser($tenant, $supervisorRole);

    app(TenantContext::class)->set($tenant);

    $session = app(OpenCashSession::class)->execute([
        'opening_balance' => '0.00',
    ], $owner);

    app(TenantContext::class)->set(null);

    $this->actingAs($supervisor)
        ->post(route('cash.sessions.close', $session), ['counted_cash' => '0.00'])
        ->assertRedirect(route('cash.sessions.show', $session));

    expect($session->refresh()->status)->toBe(CashSessionStatus::Closed);
});

it('rejects recording a payment against a closed shift', function () {
    $tenant = makeTenant('trace-closed');
    $user = makeTenantUser($tenant);

    app(TenantContext::class)->set($tenant);

    [, , , $customer] = saleWithStockForCashier();

    $session = app(OpenCashSession::class)->execute([
        'opening_balance' => '0.00',
    ], $user);

    app(CloseCashSession::class)->execute($session, '0.00', $user);

    expect(fn () => app(RecordPayment::class)->execute([
        'payment_type' => 'CUSTOMER_PAYMENT',
        'customer_id' => $customer->id,
        'payment_date' => now()->toDateString(),
        'amount' => '10.00',
        'payment_method' => 'CASH',
    ], $user, $session->refresh()))
        ->toThrow(ValidationException::class);
});
