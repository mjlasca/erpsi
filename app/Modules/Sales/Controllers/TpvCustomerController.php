<?php

namespace App\Modules\Sales\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Models\Customer;
use App\Modules\Sales\Requests\StoreCustomerRequest;
use App\Modules\Sales\Resources\CustomerResource;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class TpvCustomerController extends Controller
{
    /**
     * Search customers to attach one to the current sale.
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $term = trim((string) $request->query('q', ''));

        $customers = Customer::query()
            ->active()
            ->when(mb_strlen($term) >= 2, function ($query) use ($term): void {
                $query->where(function ($query) use ($term): void {
                    $query->where('first_name', 'like', "%{$term}%")
                        ->orWhere('last_name', 'like', "%{$term}%")
                        ->orWhere('company_name', 'like', "%{$term}%")
                        ->orWhere('email', 'like', "%{$term}%")
                        ->orWhere('tax_id', 'like', "%{$term}%");
                });
            })
            ->when(mb_strlen($term) < 2, fn ($query) => $query->whereRaw('1 = 0'))
            ->orderBy('last_name')
            ->orderBy('first_name')
            ->limit(10)
            ->get();

        return CustomerResource::collection($customers);
    }

    /**
     * Create a customer from the TPV modal. Access is granted by the
     * "sales.tpv.access" route middleware instead of the customer policies.
     */
    public function store(StoreCustomerRequest $request): JsonResponse
    {
        $customer = Customer::query()->create($request->validated());

        return response()->json([
            'customer' => (new CustomerResource($customer))->resolve(),
        ], 201);
    }
}
