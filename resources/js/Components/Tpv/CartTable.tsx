import { Minus, Plus, Trash2 } from 'lucide-react';
import { formatMoney } from '@/lib/format';
import type { CartLine } from './types';

export default function CartTable({
    lines,
    onChangeQuantity,
    onRemove,
}: {
    lines: CartLine[];
    onChangeQuantity: (key: string, quantity: string) => void;
    onRemove: (key: string) => void;
}) {
    if (lines.length === 0) {
        return (
            <div className="flex h-full min-h-64 flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-white p-8 text-center">
                <p className="text-base font-medium text-slate-700">
                    El carrito está vacío
                </p>
                <p className="mt-1 text-sm text-slate-500">
                    Escanea un código de barras o busca el producto para
                    empezar.
                </p>
            </div>
        );
    }

    return (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-100 text-sm">
                <thead className="bg-slate-50">
                    <tr>
                        <th className="px-4 py-3 text-left text-xs font-semibold tracking-wide text-slate-500 uppercase">
                            Producto
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold tracking-wide text-slate-500 uppercase">
                            Precio
                        </th>
                        <th className="px-4 py-3 text-center text-xs font-semibold tracking-wide text-slate-500 uppercase">
                            Cantidad
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-semibold tracking-wide text-slate-500 uppercase">
                            Total
                        </th>
                        <th className="px-2 py-3" />
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {lines.map((line) => (
                        <tr key={line.key} className="align-middle">
                            <td className="px-4 py-3">
                                <p className="font-medium text-slate-900">
                                    {line.name}
                                </p>
                                <p className="text-xs text-slate-500">
                                    {line.variantName
                                        ? `${line.variantName} · `
                                        : ''}
                                    {line.sku}
                                </p>
                                {line.stock !== null && (
                                    <p className="text-xs text-slate-400">
                                        Existencia: {line.stock}
                                    </p>
                                )}
                            </td>
                            <td className="px-4 py-3 text-right tabular-nums text-slate-700">
                                {formatMoney(line.unitPrice)}
                            </td>
                            <td className="px-4 py-3">
                                <div className="mx-auto flex w-32 items-center justify-between rounded-lg border border-slate-300 bg-white">
                                    <button
                                        type="button"
                                        aria-label="Quitar una unidad"
                                        className="px-2 py-1.5 text-slate-600 hover:text-slate-900"
                                        onClick={() =>
                                            onChangeQuantity(
                                                line.key,
                                                String(
                                                    Math.max(
                                                        Number(line.quantity) -
                                                            1,
                                                        0,
                                                    ),
                                                ),
                                            )
                                        }
                                    >
                                        <Minus className="h-4 w-4" />
                                    </button>
                                    <input
                                        aria-label="Cantidad"
                                        value={line.quantity}
                                        onChange={(event) =>
                                            onChangeQuantity(
                                                line.key,
                                                event.target.value,
                                            )
                                        }
                                        inputMode="decimal"
                                        className="w-14 border-0 bg-transparent p-1 text-center tabular-nums focus:ring-0"
                                    />
                                    <button
                                        type="button"
                                        aria-label="Agregar una unidad"
                                        className="px-2 py-1.5 text-slate-600 hover:text-slate-900"
                                        onClick={() =>
                                            onChangeQuantity(
                                                line.key,
                                                String(
                                                    Number(line.quantity) + 1,
                                                ),
                                            )
                                        }
                                    >
                                        <Plus className="h-4 w-4" />
                                    </button>
                                </div>
                            </td>
                            <td className="px-4 py-3 text-right font-medium tabular-nums text-slate-900">
                                {formatMoney(
                                    Number(line.quantity || 0) *
                                        Number(line.unitPrice || 0),
                                )}
                            </td>
                            <td className="px-2 py-3">
                                <button
                                    type="button"
                                    aria-label={`Quitar ${line.name}`}
                                    className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                    onClick={() => onRemove(line.key)}
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
