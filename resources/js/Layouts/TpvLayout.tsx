import type { ReactNode } from 'react';
import { router, usePage } from '@inertiajs/react';
import { logout } from '@/routes';
import { formatMoney, setFormattingSettings } from '@/lib/format';

type TpvLayoutProps = {
    auth?: {
        user?: {
            name: string;
        } | null;
    } | null;
    tenant?: {
        id: number;
        name: string;
    } | null;
    locale?: string;
    currency?: string;
    timezone?: string;
    flash?: {
        success?: string | null;
        error?: string | null;
    } | null;
    shift?: {
        id: number;
        session_number: string;
        status: string;
        opening_balance: string;
        opened_at: string | null;
    } | null;
};

export default function TpvLayout({
    children,
}: {
    children: ReactNode;
}) {
    const page = usePage();
    const props = page.props as unknown as TpvLayoutProps;
    const user = props.auth?.user;
    const tenant = props.tenant;
    const shift = props.shift;
    const flash = props.flash;

    setFormattingSettings(
        props.locale ?? 'es',
        props.currency ?? 'MXN',
        props.timezone,
    );

    return (
        <div className="flex min-h-screen flex-col bg-slate-100">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
                <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold tracking-wide text-white">
                        TPV
                    </span>
                    <div className="leading-tight">
                        <p className="text-sm font-semibold text-slate-900">
                            {tenant?.name ?? 'Empresa'}
                        </p>
                        <p className="text-xs text-slate-500">
                            {user?.name ?? 'Cajero'}
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    {shift ? (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
                            <span className="font-semibold">
                                Turno {shift.session_number}
                            </span>
                            <span className="ml-2 text-emerald-700">
                                Inicial {formatMoney(shift.opening_balance)}
                            </span>
                        </div>
                    ) : (
                        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                            Sin turno abierto
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => router.post(logout.url())}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                        Cerrar sesión
                    </button>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-4 sm:p-6">
                {flash?.success && (
                    <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                        {flash.success}
                    </div>
                )}
                {flash?.error && (
                    <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {flash.error}
                    </div>
                )}
                {children}
            </main>
        </div>
    );
}
