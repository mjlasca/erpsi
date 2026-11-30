import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    ScanBarcode,
    Search,
    UserRound,
    X,
} from 'lucide-react';
import TpvLayout from '@/Layouts/TpvLayout';
import CartTable from '@/Components/Tpv/CartTable';
import CustomerDialog from '@/Components/Tpv/CustomerDialog';
import PaymentDialog from '@/Components/Tpv/PaymentDialog';
import {
    Button,
    Card,
    Field,
    Input,
    PageHeader,
    Select,
    Spinner,
} from '@/Components/Ui/Primitives';
import { formatMoney } from '@/lib/format';
import { getJson } from '@/lib/http';
import { uuid } from '@/lib/uuid';
import { checkout as checkoutUrl } from '@/routes/tpv';
import {
    lookup as productLookup,
    search as productSearch,
} from '@/routes/tpv/products';
import { create as cashSessionCreate } from '@/routes/cash/sessions';
import type {
    CartLine,
    PaymentLine,
    PaymentMethodOption,
    ShiftSummary,
    TaxRateOption,
    TpvCustomer,
    TpvProduct,
} from '@/Components/Tpv/types';

const round2 = (value: number): number => Math.round(value * 100) / 100;

type CheckoutPayload = {
    client_transaction_id: string;
    customer_id: number | null;
    details: Array<{
        product_id: number;
        product_variant_id: number | null;
        quantity: string;
        unit_price: string;
        discount: string;
        tax_rate_id: number | null;
    }>;
    payments: Array<{
        payment_method: string;
        amount: string;
        reference: string | null;
    }>;
};

function lineTotals(line: CartLine, rate: number) {
    const gross = Number(line.quantity || 0) * Number(line.unitPrice || 0);
    const subtotal = Math.max(gross, 0);
    const tax = round2((subtotal * rate) / 100);

    return { subtotal, tax, total: round2(round2(subtotal) + tax) };
}

export default function TpvIndex({
    shift,
    taxRates,
    paymentMethods,
}: {
    shift: ShiftSummary | null;
    taxRates: TaxRateOption[];
    paymentMethods: PaymentMethodOption[];
}) {
    if (shift === null) {
        return (
            <TpvLayout>
                <div className="mx-auto max-w-2xl">
                    <Card className="p-6">
                        <h2 className="text-lg font-semibold text-slate-900">
                            No tienes un turno abierto
                        </h2>
                        <p className="mt-2 text-sm text-slate-600">
                            Para cobrar necesitas abrir un arqueo. Cada cajero
                            trabaja con su propio turno.
                        </p>
                        <Link
                            href={cashSessionCreate.url()}
                            className="mt-4 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                        >
                            Abrir turno
                        </Link>
                    </Card>
                </div>
            </TpvLayout>
        );
    }

    return (
        <TpvLayout>
            <Workspace
                shift={shift}
                taxRates={taxRates}
                paymentMethods={paymentMethods}
            />
        </TpvLayout>
    );
}

function Workspace({
    shift,
    taxRates,
    paymentMethods,
}: {
    shift: ShiftSummary;
    taxRates: TaxRateOption[];
    paymentMethods: PaymentMethodOption[];
}) {
    const [cart, setCart] = useState<CartLine[]>([]);
    const [customer, setCustomer] = useState<TpvCustomer | null>(null);
    const [taxRateId, setTaxRateId] = useState(
        taxRates[0] ? String(taxRates[0].id) : '',
    );

    const [code, setCode] = useState('');
    const [scanning, setScanning] = useState(false);
    const [scanError, setScanError] = useState<string | null>(null);

    const [searchTerm, setSearchTerm] = useState('');
    const [results, setResults] = useState<TpvProduct[]>([]);
    const [searching, setSearching] = useState(false);

    const [customerOpen, setCustomerOpen] = useState(false);
    const [paymentOpen, setPaymentOpen] = useState(false);
    const [transactionId, setTransactionId] = useState(() => uuid());

    const scanRef = useRef<HTMLInputElement>(null);
    const searchRef = useRef<HTMLInputElement>(null);

    const checkout = useForm<CheckoutPayload>({
        client_transaction_id: '',
        customer_id: null,
        details: [],
        payments: [],
    });

    const taxRate = taxRates.find((rate) => String(rate.id) === taxRateId);
    const rate = Number(taxRate?.rate ?? 0);

    const totals = useMemo(() => {
        const subtotal = cart.reduce(
            (sum, line) => sum + lineTotals(line, rate).subtotal,
            0,
        );
        const tax = cart.reduce(
            (sum, line) => sum + lineTotals(line, rate).tax,
            0,
        );

        return {
            subtotal: round2(subtotal),
            tax: round2(tax),
            total: round2(subtotal + tax),
        };
    }, [cart, rate]);

    const addMatch = (match: TpvProduct) => {
        const variant = match.variant;
        const variantId = variant?.id ?? null;
        const key = `${match.id}-${variantId ?? 0}`;
        const unitPrice = variant ? variant.sale_price : match.sale_price;
        const stock = variant ? variant.stock : match.stock;

        setCart((current) => {
            const existing = current.find((line) => line.key === key);

            if (existing) {
                return current.map((line) =>
                    line.key === key
                        ? {
                              ...line,
                              quantity: String(Number(line.quantity) + 1),
                          }
                        : line,
                );
            }

            return [
                ...current,
                {
                    key,
                    productId: match.id,
                    variantId,
                    name: match.name,
                    variantName: variant?.name ?? null,
                    sku: variant?.sku ?? match.sku,
                    unitPrice,
                    quantity: '1',
                    stock,
                },
            ];
        });
    };

    const submitScan = () => {
        const trimmed = code.trim();

        if (trimmed === '' || scanning) {
            return;
        }

        setScanning(true);
        setScanError(null);

        getJson<{ match: TpvProduct | null }>(
            productLookup.url({ query: { code: trimmed } }),
        )
            .then((payload) => {
                if (payload.match === null) {
                    setScanError(`Sin coincidencias para «${trimmed}».`);
                } else {
                    addMatch(payload.match);
                    setCode('');
                }
            })
            .catch(() => setScanError('No se pudo consultar el producto.'))
            .finally(() => {
                setScanning(false);
                scanRef.current?.focus();
            });
    };

    useEffect(() => {
        if (searchTerm.trim().length < 2) {
            setResults([]);

            return;
        }

        const timer = window.setTimeout(() => {
            setSearching(true);

            getJson<{ results: TpvProduct[] }>(
                productSearch.url({ query: { q: searchTerm.trim() } }),
            )
                .then((payload) => setResults(payload.results))
                .catch(() => setResults([]))
                .finally(() => setSearching(false));
        }, 250);

        return () => window.clearTimeout(timer);
    }, [searchTerm]);

    useEffect(() => {
        const handler = (event: KeyboardEvent) => {
            if (event.key === 'F2') {
                event.preventDefault();
                searchRef.current?.focus();
            }

            if (event.key === 'F4') {
                event.preventDefault();

                if (cart.length > 0 && !paymentOpen) {
                    setPaymentOpen(true);
                }
            }
        };

        window.addEventListener('keydown', handler);

        return () => window.removeEventListener('keydown', handler);
    }, [cart.length, paymentOpen]);

    const changeQuantity = (key: string, quantity: string) => {
        if (quantity === '' || Number(quantity) <= 0) {
            setCart((current) => current.filter((line) => line.key !== key));

            return;
        }

        setCart((current) =>
            current.map((line) =>
                line.key === key ? { ...line, quantity } : line,
            ),
        );
    };

    const submitCheckout = (payments: PaymentLine[]) => {
        checkout.transform(() => ({
            client_transaction_id: transactionId,
            customer_id: customer?.id ?? null,
            details: cart.map((line) => ({
                product_id: line.productId,
                product_variant_id: line.variantId,
                quantity: line.quantity,
                unit_price: line.unitPrice,
                discount: '0',
                tax_rate_id: taxRateId === '' ? null : Number(taxRateId),
            })),
            payments: payments.map((payment) => ({
                payment_method: payment.payment_method,
                amount: payment.amount,
                reference: payment.reference || null,
            })),
        }));

        checkout.post(checkoutUrl.url(), {
            preserveScroll: true,
            onSuccess: (page) => {
                const errors = (page.props.errors ?? {}) as Record<
                    string,
                    string
                >;

                if (Object.keys(errors).length > 0) {
                    return;
                }

                setCart([]);
                setCustomer(null);
                setPaymentOpen(false);
                setTransactionId(uuid());
                scanRef.current?.focus();
            },
        });
    };

    const formError =
        (checkout.errors as Record<string, string>).shift ??
        (checkout.errors as Record<string, string>).payments ??
        Object.values(checkout.errors as Record<string, string>)[0] ??
        null;

    return (
        <div className="mx-auto max-w-7xl space-y-5">
            <Card className="p-4">
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                    <Field
                        label="Escanear código"
                        htmlFor="tpv-scan"
                        help="Compatible con lector de barras o QR tipo teclado."
                    >
                        <div className="relative">
                            <ScanBarcode className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="tpv-scan"
                                ref={scanRef}
                                autoFocus
                                value={code}
                                onChange={(event) => setCode(event.target.value)}
                                onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                        event.preventDefault();
                                        submitScan();
                                    }
                                }}
                                placeholder="Escanea o escribe el código y pulsa Enter"
                                className="pl-9 text-base"
                                autoComplete="off"
                            />
                        </div>
                    </Field>

                    <Field
                        label="Buscar producto (F2)"
                        htmlFor="tpv-search"
                        help="Nombre, SKU o código de barras."
                    >
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="tpv-search"
                                ref={searchRef}
                                value={searchTerm}
                                onChange={(event) =>
                                    setSearchTerm(event.target.value)
                                }
                                placeholder="Buscar producto..."
                                className="pl-9"
                                autoComplete="off"
                            />
                        </div>
                    </Field>
                </div>

                {scanError && (
                    <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-800">
                        {scanError}
                    </p>
                )}

                {scanning && (
                    <p className="mt-3 flex items-center gap-2 text-sm text-slate-500">
                        <Spinner /> Buscando producto...
                    </p>
                )}

                {searchTerm.trim().length >= 2 && (
                    <div className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
                        {searching && (
                            <p className="flex items-center gap-2 px-4 py-3 text-sm text-slate-500">
                                <Spinner /> Buscando...
                            </p>
                        )}

                        {!searching &&
                            results.length === 0 &&
                            searchTerm.trim().length >= 2 && (
                                <p className="px-4 py-3 text-sm text-slate-500">
                                    Sin resultados.
                                </p>
                            )}

                        {results.map((product) => (
                            <button
                                key={product.id}
                                type="button"
                                onClick={() => {
                                    addMatch(product);
                                    setSearchTerm('');
                                    setResults([]);
                                    scanRef.current?.focus();
                                }}
                                className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left hover:bg-slate-50"
                            >
                                <span>
                                    <span className="block text-sm font-medium text-slate-900">
                                        {product.name}
                                    </span>
                                    <span className="block text-xs text-slate-500">
                                        {product.sku}
                                        {product.stock !== null &&
                                            ` · Existencia ${product.stock}`}
                                    </span>
                                </span>
                                <span className="text-sm font-semibold tabular-nums text-slate-900">
                                    {formatMoney(product.sale_price)}
                                </span>
                            </button>
                        ))}
                    </div>
                )}
            </Card>

            {formError && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {String(formError)}
                </p>
            )}

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <CartTable
                    lines={cart}
                    onChangeQuantity={changeQuantity}
                    onRemove={(key) =>
                        setCart((current) =>
                            current.filter((line) => line.key !== key),
                        )
                    }
                />

                <div className="space-y-4">
                    <Card className="p-5">
                        <h2 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                            Cliente
                        </h2>

                        <div className="mt-3 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900">
                                    {customer
                                        ? customer.full_name
                                        : 'Consumidor final'}
                                </p>
                                <p className="truncate text-xs text-slate-500">
                                    {customer?.company_name ??
                                        'Sin datos de cliente'}
                                </p>
                            </div>

                            <div className="flex shrink-0 items-center gap-1">
                                {customer && (
                                    <button
                                        type="button"
                                        aria-label="Quitar cliente"
                                        className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                        onClick={() => setCustomer(null)}
                                    >
                                        <X className="h-4 w-4" />
                                    </button>
                                )}
                                <Button
                                    type="button"
                                    variant="secondary"
                                    onClick={() => setCustomerOpen(true)}
                                >
                                    <UserRound className="h-4 w-4" />
                                    {customer ? 'Cambiar' : 'Buscar'}
                                </Button>
                            </div>
                        </div>
                    </Card>

                    <Card className="space-y-3 p-5">
                        <div>
                            <label
                                htmlFor="tpv-tax-rate"
                                className="text-xs font-semibold tracking-wide text-slate-500 uppercase"
                            >
                                Impuesto
                            </label>
                            <Select
                                id="tpv-tax-rate"
                                className="mt-2"
                                value={taxRateId}
                                onChange={(event) =>
                                    setTaxRateId(event.target.value)
                                }
                                disabled={taxRates.length === 0}
                            >
                                {taxRates.length === 0 && (
                                    <option value="">Sin impuestos activos</option>
                                )}
                                {taxRates.map((option) => (
                                    <option
                                        key={option.id}
                                        value={String(option.id)}
                                    >
                                        {option.name} · {Number(option.rate)}%
                                    </option>
                                ))}
                            </Select>
                        </div>

                        <dl className="space-y-1 border-t border-slate-100 pt-3 text-sm">
                            <div className="flex justify-between">
                                <dt className="text-slate-500">Subtotal</dt>
                                <dd className="tabular-nums text-slate-900">
                                    {formatMoney(totals.subtotal)}
                                </dd>
                            </div>
                            <div className="flex justify-between">
                                <dt className="text-slate-500">Impuestos</dt>
                                <dd className="tabular-nums text-slate-900">
                                    {formatMoney(totals.tax)}
                                </dd>
                            </div>
                            <div className="flex justify-between border-t border-slate-100 pt-2 text-base">
                                <dt className="font-semibold text-slate-900">
                                    Total
                                </dt>
                                <dd className="font-semibold tabular-nums text-slate-900">
                                    {formatMoney(totals.total)}
                                </dd>
                            </div>
                        </dl>

                        <Button
                            type="button"
                            className="w-full justify-center py-3 text-base"
                            disabled={cart.length === 0 || checkout.processing}
                            onClick={() => setPaymentOpen(true)}
                        >
                            Cobrar (F4)
                        </Button>
                    </Card>
                </div>
            </div>

            {customerOpen && (
                <CustomerDialog
                    onSelect={(selected) => {
                        setCustomer(selected);
                        setCustomerOpen(false);
                        scanRef.current?.focus();
                    }}
                    onClose={() => setCustomerOpen(false)}
                />
            )}

            {paymentOpen && (
                <PaymentDialog
                    total={totals.total}
                    methods={paymentMethods}
                    processing={checkout.processing}
                    error={
                        (checkout.errors as Record<string, string>).payments
                    }
                    onClose={() => setPaymentOpen(false)}
                    onSubmit={submitCheckout}
                />
            )}
        </div>
    );
}
