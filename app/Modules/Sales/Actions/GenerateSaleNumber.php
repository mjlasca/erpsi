<?php

namespace App\Modules\Sales\Actions;

use App\Support\Tenancy\TenantContext;
use Illuminate\Support\Str;

class GenerateSaleNumber
{
    public function execute(string $prefixColumn = 'invoice_prefix', string $default = 'INV'): string
    {
        $tenant = app(TenantContext::class)->tenant();
        $prefix = $tenant === null ? $default : $tenant->{$prefixColumn};

        return $prefix.'-'.Str::upper((string) Str::ulid());
    }
}
