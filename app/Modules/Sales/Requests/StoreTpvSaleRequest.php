<?php

namespace App\Modules\Sales\Requests;

use App\Modules\Payments\Enums\PaymentMethod;
use App\Support\Tenancy\TenantExists;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreTpvSaleRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'client_transaction_id' => ['required', 'uuid'],
            'customer_id' => ['nullable', 'integer', new TenantExists('customers')],
            'warehouse_id' => ['nullable', 'integer', new TenantExists('warehouses')],
            'notes' => ['nullable', 'string', 'max:500'],
            'details' => ['required', 'array', 'min:1'],
            'details.*.product_id' => ['required', 'integer', new TenantExists('products')],
            'details.*.product_variant_id' => ['nullable', 'integer', new TenantExists('product_variants')],
            'details.*.quantity' => ['required', 'numeric', 'gt:0'],
            'details.*.unit_price' => ['required', 'numeric', 'min:0'],
            'details.*.discount' => ['nullable', 'numeric', 'min:0'],
            'details.*.tax_rate_id' => ['nullable', 'integer', new TenantExists('tax_rates')],
            'payments' => ['required', 'array', 'min:1'],
            'payments.*.payment_method' => ['required', Rule::enum(PaymentMethod::class)],
            'payments.*.amount' => ['required', 'numeric', 'gt:0'],
            'payments.*.reference' => ['nullable', 'string', 'max:100'],
            'payments.*.notes' => ['nullable', 'string', 'max:255'],
        ];
    }
}
