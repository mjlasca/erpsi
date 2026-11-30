<?php

namespace App\Modules\Sales\Actions;

use App\Models\User;
use App\Modules\Cash\Models\CashSession;
use App\Modules\Payments\Actions\RecordDocumentPayments;
use App\Modules\Sales\Enums\SaleStatus;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Models\Sale;
use App\Support\Tenancy\TenantContext;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Completes a sale from the TPV in one atomic operation: the shift is required,
 * stock is discounted, every payment is tied to the same cash session, and a
 * retried request with the same client transaction id returns the first sale.
 */
class CheckoutTpvSale
{
    public function __construct(
        protected ConfirmSale $confirmSale,
        protected RecordDocumentPayments $recordPayments,
        protected SyncSaleDetails $syncDetails,
        protected GenerateSaleNumber $saleNumbers,
    ) {}

    /**
     * @param  array<string, mixed>  $data
     */
    public function execute(array $data, User $user): Sale
    {
        $transactionId = (string) $data['client_transaction_id'];

        if ($existing = $this->findByTransaction($transactionId)) {
            return $existing;
        }

        try {
            return DB::transaction(fn (): Sale => $this->checkout($data, $user, $transactionId));
        } catch (UniqueConstraintViolationException) {
            return $this->findByTransaction($transactionId)
                ?? throw ValidationException::withMessages([
                    'client_transaction_id' => 'No se pudo completar la venta. Inténtalo de nuevo.',
                ]);
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    protected function checkout(array $data, User $user, string $transactionId): Sale
    {
        $session = $this->resolveSession($user);
        $warehouseId = $session->warehouse_id ?? ($data['warehouse_id'] ?? null);

        if ($warehouseId === null) {
            throw ValidationException::withMessages([
                'warehouse_id' => 'Selecciona el almacén desde el que se vende.',
            ]);
        }

        $customer = isset($data['customer_id'])
            ? Customer::query()->findOrFail((int) $data['customer_id'])
            : Customer::defaultFor();

        $sale = Sale::query()->create([
            'invoice_number' => $this->saleNumbers->execute('invoice_prefix', 'INV'),
            'client_transaction_id' => $transactionId,
            'customer_id' => $customer->id,
            'warehouse_id' => $warehouseId,
            'cash_session_id' => $session->id,
            'sale_date' => Carbon::now(app(TenantContext::class)->timezone())->toDateString(),
            'status' => SaleStatus::Draft,
            'notes' => $data['notes'] ?? null,
            'created_by' => $user->id,
        ]);

        $this->syncDetails->execute($sale, $data['details']);

        $confirmed = $this->confirmSale->execute($sale, [], $user);

        $this->recordPayments->execute($confirmed, $data['payments'], $user, $session);

        return $confirmed->refresh();
    }

    protected function resolveSession(User $user): CashSession
    {
        $session = CashSession::openForUser($user);

        if ($session === null) {
            throw ValidationException::withMessages([
                'shift' => 'Debes abrir un turno antes de cobrar.',
            ]);
        }

        $locked = CashSession::query()->whereKey($session->id)->lockForUpdate()->first();

        if ($locked === null || ! $locked->isOpen()) {
            throw ValidationException::withMessages([
                'shift' => 'Tu turno se cerró. Abre uno nuevo para cobrar.',
            ]);
        }

        return $locked;
    }

    protected function findByTransaction(string $transactionId): ?Sale
    {
        return Sale::query()
            ->where('client_transaction_id', $transactionId)
            ->first();
    }
}
