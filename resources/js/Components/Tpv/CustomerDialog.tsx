import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Search, UserPlus, X } from 'lucide-react';
import { Button, Field, Input, Spinner } from '@/Components/Ui/Primitives';
import { getJson, postJson, ValidationError } from '@/lib/http';
import { index as customersIndex, store as customersStore } from '@/routes/tpv/customers';
import type { TpvCustomer } from './types';

type Mode = 'search' | 'create';

const emptyForm = {
    first_name: '',
    last_name: '',
    company_name: '',
    phone: '',
    email: '',
    tax_id: '',
};

export default function CustomerDialog({
    onSelect,
    onClose,
}: {
    onSelect: (customer: TpvCustomer) => void;
    onClose: () => void;
}) {
    const [mode, setMode] = useState<Mode>('search');
    const [term, setTerm] = useState('');
    const [results, setResults] = useState<TpvCustomer[]>([]);
    const [searching, setSearching] = useState(false);
    const [form, setForm] = useState(emptyForm);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const searchRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (mode !== 'search') {
            return;
        }

        if (term.trim().length < 2) {
            setResults([]);

            return;
        }

        const timer = window.setTimeout(() => {
            setSearching(true);

            getJson<{ data: TpvCustomer[] }>(
                customersIndex.url({ query: { q: term.trim() } }),
            )
                .then((payload) => setResults(payload.data))
                .catch(() => setResults([]))
                .finally(() => setSearching(false));
        }, 250);

        return () => window.clearTimeout(timer);
    }, [term, mode]);

    useEffect(() => {
        if (mode === 'search') {
            searchRef.current?.focus();
        }
    }, [mode]);

    const setField = (field: keyof typeof emptyForm, value: string) => {
        setForm((current) => ({ ...current, [field]: value }));
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setErrors({});

        postJson<{ customer: TpvCustomer }>(customersStore.url(), form)
            .then((payload) => onSelect(payload.customer))
            .catch((error: unknown) => {
                if (error instanceof ValidationError) {
                    setErrors(
                        Object.fromEntries(
                            Object.entries(error.errors).map(
                                ([field, messages]) => [field, messages[0]],
                            ),
                        ),
                    );

                    return;
                }

                setErrors({ first_name: 'No se pudo guardar el cliente.' });
            })
            .finally(() => setSaving(false));
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="customer-dialog-title"
                className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
            >
                <div className="flex items-start justify-between gap-4">
                    <h2
                        id="customer-dialog-title"
                        className="text-lg font-semibold text-slate-900"
                    >
                        {mode === 'search' ? 'Buscar cliente' : 'Nuevo cliente'}
                    </h2>
                    <button
                        type="button"
                        aria-label="Cerrar"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        onClick={onClose}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {mode === 'search' ? (
                    <>
                        <div className="relative mt-4">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                ref={searchRef}
                                value={term}
                                onChange={(event) => setTerm(event.target.value)}
                                placeholder="Nombre, empresa, correo o identificación fiscal"
                                className="pl-9"
                                aria-label="Buscar cliente"
                            />
                        </div>

                        <div className="mt-4 space-y-1">
                            {searching && (
                                <p className="flex items-center gap-2 px-2 py-3 text-sm text-slate-500">
                                    <Spinner /> Buscando...
                                </p>
                            )}

                            {!searching && term.trim().length >= 2 && results.length === 0 && (
                                <p className="px-2 py-3 text-sm text-slate-500">
                                    Sin resultados para «{term.trim()}».
                                </p>
                            )}

                            {results.map((customer) => (
                                <button
                                    key={customer.id}
                                    type="button"
                                    onClick={() => onSelect(customer)}
                                    className="flex w-full items-center justify-between gap-4 rounded-lg border border-slate-200 px-3 py-2 text-left hover:border-blue-300 hover:bg-blue-50"
                                >
                                    <span>
                                        <span className="block text-sm font-medium text-slate-900">
                                            {customer.full_name}
                                        </span>
                                        <span className="block text-xs text-slate-500">
                                            {[
                                                customer.company_name,
                                                customer.email,
                                            ]
                                                .filter(Boolean)
                                                .join(' · ') || 'Sin datos de contacto'}
                                        </span>
                                    </span>
                                </button>
                            ))}
                        </div>

                        <div className="mt-6 flex justify-end">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => {
                                    setMode('create');
                                    setErrors({});
                                }}
                            >
                                <UserPlus className="h-4 w-4" />
                                Nuevo cliente
                            </Button>
                        </div>
                    </>
                ) : (
                    <form onSubmit={submit} className="mt-4 space-y-4">
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <Field
                                label="Nombre"
                                htmlFor="customer-first-name"
                                required
                                error={errors.first_name}
                            >
                                <Input
                                    id="customer-first-name"
                                    value={form.first_name}
                                    onChange={(event) =>
                                        setField('first_name', event.target.value)
                                    }
                                />
                            </Field>

                            <Field
                                label="Apellido"
                                htmlFor="customer-last-name"
                                required
                                error={errors.last_name}
                            >
                                <Input
                                    id="customer-last-name"
                                    value={form.last_name}
                                    onChange={(event) =>
                                        setField('last_name', event.target.value)
                                    }
                                />
                            </Field>

                            <Field
                                label="Teléfono"
                                htmlFor="customer-phone"
                                error={errors.phone}
                            >
                                <Input
                                    id="customer-phone"
                                    value={form.phone}
                                    onChange={(event) =>
                                        setField('phone', event.target.value)
                                    }
                                />
                            </Field>

                            <Field
                                label="Correo"
                                htmlFor="customer-email"
                                error={errors.email}
                            >
                                <Input
                                    id="customer-email"
                                    type="email"
                                    value={form.email}
                                    onChange={(event) =>
                                        setField('email', event.target.value)
                                    }
                                />
                            </Field>

                            <Field
                                label="Identificación fiscal"
                                htmlFor="customer-tax-id"
                                error={errors.tax_id}
                            >
                                <Input
                                    id="customer-tax-id"
                                    value={form.tax_id}
                                    onChange={(event) =>
                                        setField('tax_id', event.target.value)
                                    }
                                />
                            </Field>

                            <Field
                                label="Empresa"
                                htmlFor="customer-company"
                                error={errors.company_name}
                            >
                                <Input
                                    id="customer-company"
                                    value={form.company_name}
                                    onChange={(event) =>
                                        setField(
                                            'company_name',
                                            event.target.value,
                                        )
                                    }
                                />
                            </Field>
                        </div>

                        <div className="flex items-center justify-between">
                            <button
                                type="button"
                                className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-slate-900"
                                onClick={() => {
                                    setMode('search');
                                    setErrors({});
                                }}
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Volver a buscar
                            </button>

                            <Button type="submit" disabled={saving}>
                                {saving && <Spinner />}
                                Guardar cliente
                            </Button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
