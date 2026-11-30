<?php

namespace App\Modules\Sales\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Sales\Actions\CheckoutTpvSale;
use App\Modules\Sales\Requests\StoreTpvSaleRequest;
use Illuminate\Http\RedirectResponse;

class TpvCheckoutController extends Controller
{
    public function __invoke(StoreTpvSaleRequest $request, CheckoutTpvSale $checkout): RedirectResponse
    {
        $user = $request->user();

        if ($user === null) {
            abort(403);
        }

        $sale = $checkout->execute($request->validated(), $user);

        return redirect()
            ->route('tpv.index')
            ->with('success', "Venta {$sale->invoice_number} registrada.");
    }
}
