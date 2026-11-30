<?php

namespace App\Modules\Sales\Models;

use App\Models\Concerns\BelongsToTenant;
use App\Modules\Payments\Models\Payment;
use App\Modules\Sales\Policies\CustomerPolicy;
use Database\Factories\CustomerFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Attributes\UsePolicy;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $first_name
 * @property string $last_name
 * @property string|null $company_name
 * @property string|null $email
 * @property string|null $phone
 * @property string|null $billing_address
 * @property string|null $shipping_address
 * @property string|null $tax_id
 * @property string|null $notes
 * @property bool $is_active
 * @property bool $is_default
 * @property-read string $full_name
 */
#[Fillable([
    'first_name',
    'last_name',
    'company_name',
    'email',
    'phone',
    'billing_address',
    'shipping_address',
    'tax_id',
    'notes',
    'is_active',
    'is_default',
])]
#[UseFactory(CustomerFactory::class)]
#[UsePolicy(CustomerPolicy::class)]
class Customer extends Model
{
    /** @use HasFactory<CustomerFactory> */
    use BelongsToTenant, HasFactory;

    protected $appends = ['full_name'];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
            'is_default' => 'boolean',
        ];
    }

    /**
     * The walk-in customer used when a sale carries no customer data.
     */
    public static function defaultFor(): self
    {
        return self::query()->firstOrCreate(
            ['is_default' => true],
            [
                'first_name' => 'Consumidor',
                'last_name' => 'Final',
                'is_active' => true,
            ],
        );
    }

    /** @return Attribute<string, never> */
    protected function fullName(): Attribute
    {
        return Attribute::get(
            fn (): string => trim($this->first_name.' '.$this->last_name),
        );
    }

    /** @return HasMany<Sale, $this> */
    public function sales(): HasMany
    {
        return $this->hasMany(Sale::class);
    }

    /** @return HasMany<Payment, $this> */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * @param  Builder<Customer>  $query
     * @return Builder<Customer>
     */
    #[Scope]
    protected function active(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
