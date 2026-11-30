import { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import {
    Button,
    Field,
    Input,
    Select,
    Spinner,
} from '@/Components/Ui/Primitives';
import { formatMoney } from '@/lib/format';
import type { PaymentLine, PaymentMethodOption } from './types';

const round2 = (value: number): number => Math.round(value * 100) / 100;

export default function PaymentDialog({
    total,
    methods,
    processing,
    error,
    onClose,
    onSubmit,
}: {
    total: number;
    methods: PaymentMethodOption[];
    processing: boolean;
    error?: string;
    onClose: () => void;
    onSubmit: (payments: PaymentLine[]) => void;
}) {
    const [lines, setLines] = useState<PaymentLine[]>([
        {
            payment_method: String(methods[0]?.value ?? 'CASH'),
            amount: total.toFixed(2),
            reference: '',
        },
    ]);
    const [cashReceived, setCashReceived] = useState('');

    const paid = round2(
        lines.reduce((sum, line) => sum + Number(line.amount || 0), 0),
    );
    const difference = round2(total - paid);
    const matches = Math.abs(difference) < 0.005;

    const cashTotal = round2(
        lines
            .filter((line) => line.payment_method === 'CASH')
            .reduce((sum, line) => sum + Number(line.amount || 0), 0),
    );

    const change =
        cashReceived.trim() === '' ? null : round2(Number(cashReceived) - cashTotal);

    const updateLine = (index: number, changes: Partial<PaymentLine>) => {
        setLines((current) =>
            current.map((line, position) =>
                position === index ? { ...line, ...changes } : line,
            ),
        );
    };

    const submit = (event: React.FormEvent) => {
        event.preventDefault();

        if (!matches) {
            return;
        }

        onSubmit(
            lines
                .filter((line) => Number(line.amount) > 0)
                .map((line) => ({
                    ...line,
                    amount: round2(Number(line.amount)).toFixed(2),
                })),
        );
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="tpv-payment-title"
                className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"
            >
                <div className="flex items-start justify-between gap-4">
                    <div>
                        <h2
                            id="tpv-payment-title"
                            className="text-lg font-semibold text-slate-900"
                        >
                            Cobrar
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                            Total a pagar:{' '}
                            <strong className="text-slate-900">
                                {formatMoney(total)}
                            </strong>
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label="Cerrar"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                        onClick={onClose}
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {error && (
                    <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {error}
                    </p>
                )}

                <form onSubmit={submit} className="mt-4 space-y-3">
                    {lines.map((line, index) => (
                        <div
                            key={index}
                            className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-[1.2fr_1fr_1.2fr_auto]"
                        >
                            <Field
                                label="Método"
                                htmlFor={`tpv-method-${index}`}
                                required
                            >
                                <Select
                                    id={`tpv-method-${index}`}
                                    value={line.payment_method}
                                    onChange={(event) =>
                                        updateLine(index, {
                                            payment_method: event.target.value,
                                        })
                                    }
                                >
                                    {methods.map((method) => (
                                        <option
                                            key={method.value}
                                            value={method.value}
                                        >
                                            {method.label}
                                        </option>
                                    ))}
                                </Select>
                            </Field>

                            <Field
                                label="Monto"
                                htmlFor={`tpv-amount-${index}`}
                                required
                            >
                                <Input
                                    id={`tpv-amount-${index}`}
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={line.amount}
                                    onChange={(event) =>
                                        updateLine(index, {
                                            amount: event.target.value,
                                        })
                                    }
                                />
                            </Field>

                            <Field
                                label="Referencia"
                                htmlFor={`tpv-reference-${index}`}
                            >
                                <Input
                                    id={`tpv-reference-${index}`}
                                    value={line.reference}
                                    onChange={(event) =>
                                        updateLine(index, {
                                            reference: event.target.value,
                                        })
                                    }
                                />
                            </Field>

                            <div className="flex items-end">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="text-red-600"
                                    disabled={lines.length === 1}
                                    onClick={() =>
                                        setLines((current) =>
                                            current.filter(
                                                (_, position) =>
                                                    position !== index,
                                            ),
                                        )
                                    }
                                >
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    ))}

                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() =>
                            setLines((current) => [
                                ...current,
                                {
                                    payment_method: String(
                                        methods[0]?.value ?? 'CASH',
                                    ),
                                    amount: difference > 0 ? difference.toFixed(2) : '0',
                                    reference: '',
                                },
                            ])
                        }
                    >
                        <Plus className="h-4 w-4" />
                        Agregar método
                    </Button>

                    <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-600">Total</span>
                            <span className="font-medium text-slate-900">
                                {formatMoney(total)}
                            </span>
                        </div>
                        <div className="mt-1 flex justify-between">
                            <span className="text-slate-600">Capturado</span>
                            <span className="font-medium text-slate-900">
                                {formatMoney(paid)}
                            </span>
                        </div>
                        <div className="mt-1 flex justify-between">
                            <span className="text-slate-600">Diferencia</span>
                            <span
                                className={
                                    matches
                                        ? 'font-medium text-emerald-700'
                                        : 'font-medium text-red-600'
                                }
                            >
                                {formatMoney(difference)}
                            </span>
                        </div>
                    </div>

                    {cashTotal > 0 && (
                        <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 p-4 sm:grid-cols-2">
                            <Field
                                label="Efectivo recibido"
                                htmlFor="tpv-cash-received"
                            >
                                <Input
                                    id="tpv-cash-received"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    value={cashReceived}
                                    onChange={(event) =>
                                        setCashReceived(event.target.value)
                                    }
                                    placeholder={cashTotal.toFixed(2)}
                                />
                            </Field>

                            <div className="flex flex-col justify-end">
                                <span className="text-xs font-medium text-slate-500">
                                    Cambio
                                </span>
                                <span className="text-lg font-semibold text-slate-900">
                                    {change === null
                                        ? '—'
                                        : formatMoney(Math.max(change, 0))}
                                </span>
                            </div>
                        </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-2">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={onClose}
                            disabled={processing}
                        >
                            Cancelar
                        </Button>
                        <Button type="submit" disabled={processing || !matches}>
                            {processing && <Spinner />}
                            Confirmar venta
                        </Button>
                    </div>
                </form>
            </div>
        </div>
    );
}
