<?php

namespace App\Modules\Sales\Actions;

use App\Modules\Administration\Models\TaxRate;
use App\Modules\Sales\Models\Sale;
use App\Modules\Sales\Models\SaleDetail;
use Illuminate\Validation\ValidationException;

class SyncSaleDetails
{
    /**
     * Create, update and remove the lines of a sale so the stored rows match
     * the given payload.
     *
     * @param  array<int, array<string, mixed>>  $rows
     */
    public function execute(Sale $sale, array $rows): void
    {
        $keptIds = [];

        foreach ($rows as $row) {
            $detailId = $row['id'] ?? null;

            if ($detailId !== null) {
                $detail = $sale->details()->whereKey($detailId)->first();

                if ($detail === null) {
                    throw ValidationException::withMessages([
                        'details' => 'Una de las líneas no pertenece a esta venta.',
                    ]);
                }
            } else {
                $detail = new SaleDetail;
                $detail->sale_id = $sale->id;
            }

            $taxRate = isset($row['tax_rate_id'])
                ? TaxRate::query()->whereKey((int) $row['tax_rate_id'])->value('rate')
                : null;

            $detail->fill([
                'sale_id' => $sale->id,
                'product_id' => $row['product_id'],
                'product_variant_id' => $row['product_variant_id'] ?? null,
                'quantity' => $row['quantity'],
                'unit_price' => $row['unit_price'],
                'discount' => $row['discount'] ?? 0,
                'tax_rate_id' => $row['tax_rate_id'] ?? null,
                'tax_rate' => $taxRate ?? 0,
            ]);

            $detail->save();
            $keptIds[] = $detail->id;
        }

        $sale->details()->whereNotIn('id', $keptIds)->delete();
    }
}
