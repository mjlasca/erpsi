<?php

namespace App\Modules\Sales\Actions;

use App\Modules\Sales\Models\Sale;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Collection;

class GetSalesForDatesAction
{
    /**
     * @return Collection<int, Sale>
     */
    public function execute(
        string $startDate,
        string $endDate
    ): Collection {

        $start = CarbonImmutable::parse($startDate)->startOfDay();
        $end = CarbonImmutable::parse($endDate)->endOfDay();

        return Sale::query()
            ->whereBetween('sale_date', [$start, $end])
            ->get();
    }
}
