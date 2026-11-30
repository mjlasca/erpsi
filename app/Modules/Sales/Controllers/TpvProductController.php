<?php

namespace App\Modules\Sales\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Cash\Models\CashSession;
use App\Modules\Catalog\Models\Product;
use App\Modules\Catalog\Models\ProductVariant;
use App\Modules\Inventory\Models\InventoryStock;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class TpvProductController extends Controller
{
    /**
     * Exact match for a scanned barcode or a typed SKU.
     */
    public function lookup(Request $request): JsonResponse
    {
        $code = trim((string) $request->query('code', ''));

        if ($code === '') {
            return response()->json(['message' => 'Escanea o escribe un código.'], 422);
        }

        $warehouseId = CashSession::openForUser($request->user())?->warehouse_id;

        $variant = ProductVariant::query()
            ->with('product.unit')
            ->where(fn ($query) => $query->where('sku', $code)->orWhere('barcode', $code))
            ->where('is_active', true)
            ->whereHas('product', fn ($query) => $query->where('is_active', true))
            ->first();

        if ($variant !== null) {
            return response()->json([
                'match' => $this->payload(
                    $variant->product,
                    $variant,
                    $this->stockFor($variant->product_id, $variant->id, $warehouseId),
                ),
            ]);
        }

        $product = Product::query()
            ->with('unit')
            ->active()
            ->where(fn ($query) => $query->where('sku', $code)->orWhere('barcode', $code))
            ->first();

        return response()->json([
            'match' => $product === null
                ? null
                : $this->payload($product, null, $this->stockFor($product->id, null, $warehouseId)),
        ]);
    }

    /**
     * Partial search used when the cashier types the product name.
     */
    public function search(Request $request): JsonResponse
    {
        $term = trim((string) $request->query('q', ''));

        if (mb_strlen($term) < 2) {
            return response()->json(['results' => []]);
        }

        $warehouseId = CashSession::openForUser($request->user())?->warehouse_id;

        $products = Product::query()
            ->with('unit')
            ->active()
            ->where(function ($query) use ($term): void {
                $query->where('name', 'like', "%{$term}%")
                    ->orWhere('sku', 'like', "%{$term}%")
                    ->orWhere('barcode', 'like', "%{$term}%");
            })
            ->orderBy('name')
            ->limit(10)
            ->get();

        $stocks = $this->stocksFor($products, $warehouseId);

        return response()->json([
            'results' => $products
                ->map(fn (Product $product): array => $this->payload(
                    $product,
                    null,
                    $stocks[$product->id] ?? null,
                ))
                ->all(),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function payload(Product $product, ?ProductVariant $variant, ?string $stock): array
    {
        return [
            'id' => $product->id,
            'name' => $product->name,
            'sku' => $product->sku,
            'barcode' => $product->barcode,
            'sale_price' => $product->sale_price,
            'is_inventory' => $product->is_inventory,
            'track_lots' => $product->track_lots,
            'unit' => $product->unit?->abbreviation,
            'stock' => $stock,
            'variant' => $variant === null ? null : [
                'id' => $variant->id,
                'name' => $variant->name,
                'sku' => $variant->sku,
                'barcode' => $variant->barcode,
                'sale_price' => $variant->sale_price ?? $product->sale_price,
                'stock' => $stock,
            ],
        ];
    }

    protected function stockFor(int $productId, ?int $variantId, ?int $warehouseId): ?string
    {
        if ($warehouseId === null) {
            return null;
        }

        return InventoryStock::query()
            ->where('product_id', $productId)
            ->where('product_variant_id', $variantId)
            ->where('warehouse_id', $warehouseId)
            ->value('quantity_on_hand');
    }

    /**
     * @param  Collection<int, Product>  $products
     * @return array<int, string>
     */
    protected function stocksFor(Collection $products, ?int $warehouseId): array
    {
        if ($warehouseId === null || $products->isEmpty()) {
            return [];
        }

        return InventoryStock::query()
            ->whereIn('product_id', $products->pluck('id')->all())
            ->whereNull('product_variant_id')
            ->where('warehouse_id', $warehouseId)
            ->pluck('quantity_on_hand', 'product_id')
            ->all();
    }
}
