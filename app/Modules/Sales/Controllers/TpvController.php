<?php

namespace App\Modules\Sales\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Administration\Models\TaxRate;
use App\Modules\Administration\Resources\TaxRateResource;
use App\Modules\Cash\Models\CashSession;
use App\Modules\Payments\Enums\PaymentMethod;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TpvController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $session = CashSession::openForUser($request->user());

        return Inertia::render('Sales/Tpv/Index', [
            'shift' => $session === null ? null : [
                'id' => $session->id,
                'session_number' => $session->session_number,
                'status' => $session->status->value,
                'opening_balance' => $session->opening_balance,
                'opened_at' => $session->opened_at?->toIso8601String(),
            ],
            'taxRates' => TaxRateResource::collection(
                TaxRate::query()->active()->orderByDesc('rate')->get(),
            )->resolve(),
            'paymentMethods' => PaymentMethod::options(),
        ]);
    }
}
