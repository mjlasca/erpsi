import { useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Package,
    ShoppingCart,
    Receipt,
    Users,
    Settings,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    Boxes,
    CreditCard,
    Wallet,
    ScanBarcode,
    Shield,
    type LucideIcon,
} from 'lucide-react';
import { dashboard } from '@/routes';
import { index as tpvIndex } from '@/routes/tpv';
import { dashboard as platformDashboard } from '@/routes/platform';
import { useCan } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { index as productsIndex } from '@/routes/catalog/products';
import { index as categoriesIndex } from '@/routes/catalog/categories';
import { index as unitsIndex } from '@/routes/catalog/units';
import { index as variantsIndex } from '@/routes/catalog/variants';
import { index as attributesIndex } from '@/routes/catalog/attributes';
import { index as stockIndex } from '@/routes/inventory/stock';
import { index as movementsIndex } from '@/routes/inventory/movements';
import { index as lotsIndex } from '@/routes/inventory/lots';
import { index as warehousesIndex } from '@/routes/inventory/warehouses';
import { create as transferCreate } from '@/routes/inventory/transfers';
import { index as purchasesIndex } from '@/routes/purchasing/purchases';
import { index as purchaseReturnsIndex } from '@/routes/purchasing/returns';
import { index as suppliersIndex } from '@/routes/purchasing/suppliers';
import { index as salesIndex } from '@/routes/sales/sales';
import { index as saleReturnsIndex } from '@/routes/sales/returns';
import { index as customersIndex } from '@/routes/sales/customers';
import { index as paymentsIndex } from '@/routes/payments/payments';
import { index as cashSessionsIndex } from '@/routes/cash/sessions';
import { edit as settingsEdit } from '@/routes/admin/settings';
import { index as rolesIndex } from '@/routes/admin/roles';
import { index as usersIndex } from '@/routes/admin/users';
import { index as taxRatesIndex } from '@/routes/admin/tax-rates';
import { useTranslation } from '@/lib/i18n';

interface MenuItem {
    label: string;
    href?: string;
    icon?: LucideIcon;
    permission?: string;
    children?: MenuItem[];
}

const menuItems = (t: (key: string) => string): MenuItem[] => [
    {
        label: t('nav.tpv'),
        href: tpvIndex.url(),
        icon: ScanBarcode,
        permission: 'sales.tpv.access',
    },
    {
        label: t('nav.dashboard'),
        href: dashboard.url(),
        icon: LayoutDashboard,
    },
    {
        label: t('nav.catalog'),
        icon: Package,
        children: [
            {
                label: t('nav.products'),
                href: productsIndex.url(),
                permission: 'catalog.products.view',
            },
            {
                label: t('nav.categories'),
                href: categoriesIndex.url(),
                permission: 'catalog.categories.view',
            },
            {
                label: t('nav.units'),
                href: unitsIndex.url(),
                permission: 'catalog.units.view',
            },
            {
                label: t('nav.variants'),
                href: variantsIndex.url(),
                permission: 'catalog.variants.view',
            },
            {
                label: t('nav.attributes'),
                href: attributesIndex.url(),
                permission: 'catalog.attributes.view',
            },
        ],
    },
    {
        label: t('nav.inventory'),
        icon: Boxes,
        children: [
            {
                label: t('nav.stock'),
                href: stockIndex.url(),
                permission: 'inventory.stock.view',
            },
            {
                label: t('nav.movements'),
                href: movementsIndex.url(),
                permission: 'inventory.movements.view',
            },
            {
                label: t('nav.lots'),
                href: lotsIndex.url(),
                permission: 'inventory.lots.view',
            },
            {
                label: t('nav.transfers'),
                href: transferCreate.url(),
                permission: 'inventory.movements.create',
            },
            {
                label: t('nav.warehouses'),
                href: warehousesIndex.url(),
                permission: 'inventory.warehouses.view',
            },
        ],
    },
    {
        label: t('nav.purchasing'),
        icon: ShoppingCart,
        children: [
            {
                label: t('nav.purchasing'),
                href: purchasesIndex.url(),
                permission: 'purchasing.purchases.view',
            },
            {
                label: t('nav.purchaseReturns'),
                href: purchaseReturnsIndex.url(),
                permission: 'purchasing.returns.view',
            },
            {
                label: t('nav.suppliers'),
                href: suppliersIndex.url(),
                permission: 'purchasing.suppliers.view',
            },
        ],
    },
    {
        label: t('nav.sales'),
        icon: Receipt,
        children: [
            {
                label: t('nav.sales'),
                href: salesIndex.url(),
                permission: 'sales.sales.view',
            },
            {
                label: t('nav.saleReturns'),
                href: saleReturnsIndex.url(),
                permission: 'sales.returns.view',
            },
            {
                label: t('nav.customers'),
                href: customersIndex.url(),
                permission: 'sales.customers.view',
            },
        ],
    },
    {
        label: t('nav.payments'),
        href: paymentsIndex.url(),
        icon: CreditCard,
        permission: 'payments.payments.view',
    },
    {
        label: t('nav.cash'),
        href: cashSessionsIndex.url(),
        icon: Wallet,
        permission: 'cash.sessions.view',
    },
    {
        label: t('nav.administration'),
        icon: Settings,
        children: [
            {
                label: t('nav.users'),
                href: usersIndex.url(),
                permission: 'administration.users.view',
            },
            {
                label: t('nav.roles'),
                href: rolesIndex.url(),
                permission: 'administration.roles.view',
            },
            {
                label: t('nav.taxes'),
                href: taxRatesIndex.url(),
                permission: 'administration.tax_rates.view',
            },
            {
                label: t('nav.settings'),
                href: settingsEdit.url(),
                permission: 'administration.settings.view',
            },
        ],
    },
];

function filterMenu(
    items: MenuItem[],
    can: (permission: string) => boolean,
): MenuItem[] {
    return items.flatMap((item) => {
        const children = item.children
            ? filterMenu(item.children, can)
            : undefined;

        if (item.permission && !can(item.permission)) {
            return [];
        }

        if (item.children && !children?.length) {
            return [];
        }

        return [{ ...item, children }];
    });
}

interface SidebarMenuItemProps {
    item: MenuItem;
    currentUrl: string;
    collapsed: boolean;
    onNavigate: () => void;
}

function SidebarMenuItem({
    item,
    currentUrl,
    collapsed,
    onNavigate,
}: SidebarMenuItemProps) {
    const hasChildren = !!item.children?.length;

    const childIsActive =
        item.children?.some(
            (child) => child.href && currentUrl.startsWith(child.href),
        ) ?? false;

    const isActive = item.href
        ? currentUrl === item.href || currentUrl.startsWith(`${item.href}/`)
        : childIsActive;

    const [isOpen, setIsOpen] = useState(childIsActive);

    const Icon = item.icon;

    if (collapsed) {
        if (!hasChildren && item.href) {
            return (
                <Link
                    href={item.href}
                    onClick={onNavigate}
                    title={item.label}
                    aria-label={item.label}
                    className={cn(
                        'flex justify-center rounded-lg p-2.5 transition-colors',
                        isActive
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
                    )}
                >
                    {Icon && <Icon size={20} strokeWidth={1.8} />}
                </Link>
            );
        }

        return (
            <div className="group relative flex justify-center">
                <button
                    type="button"
                    onClick={() => setIsOpen(!isOpen)}
                    title={item.label}
                    aria-label={item.label}
                    className={cn(
                        'rounded-lg p-2.5 transition-colors',
                        isActive
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900',
                    )}
                >
                    {Icon && <Icon size={20} strokeWidth={1.8} />}
                </button>

                {isOpen && (
                    <div className="absolute top-0 left-full z-50 ml-2 w-56 rounded-lg border border-gray-200 bg-white py-2 shadow-lg">
                        <p className="px-4 pb-2 text-xs font-semibold tracking-wide text-gray-400 uppercase">
                            {item.label}
                        </p>
                        <div className="space-y-1 px-2">
                            {item.children?.map((child) => {
                                const active = child.href
                                    ? currentUrl === child.href ||
                                      currentUrl.startsWith(`${child.href}/`)
                                    : false;

                                return (
                                    <Link
                                        key={child.href}
                                        href={child.href ?? '#'}
                                        onClick={() => {
                                            setIsOpen(false);
                                            onNavigate();
                                        }}
                                        className={cn(
                                            'block rounded-md px-3 py-2 text-sm transition-colors',
                                            active
                                                ? 'font-medium text-blue-700'
                                                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900',
                                        )}
                                    >
                                        {child.label}
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        );
    }

    if (!hasChildren && item.href) {
        return (
            <Link
                href={item.href}
                onClick={onNavigate}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    isActive
                        ? 'bg-blue-50 font-semibold text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
            >
                {Icon && <Icon size={19} strokeWidth={1.8} />}
                <span>{item.label}</span>
            </Link>
        );
    }

    return (
        <div>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm transition-colors ${
                    isActive
                        ? 'font-semibold text-blue-700'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`}
            >
                <span className="flex items-center gap-3">
                    {Icon && <Icon size={19} strokeWidth={1.8} />}
                    {item.label}
                </span>

                <ChevronDown
                    size={16}
                    className={`transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                    }`}
                />
            </button>

            {isOpen && (
                <div className="mt-1 ml-6 space-y-1 border-l border-gray-200 pl-3">
                    {item.children?.map((child) => {
                        const active = child.href
                            ? currentUrl === child.href ||
                              currentUrl.startsWith(`${child.href}/`)
                            : false;

                        return (
                            <Link
                                key={child.href}
                                href={child.href ?? '#'}
                                onClick={onNavigate}
                                className={`block rounded-md px-3 py-2 text-sm transition-colors ${
                                    active
                                        ? 'font-medium text-blue-700'
                                        : 'text-gray-500 hover:bg-gray-100 hover:text-gray-900'
                                }`}
                            >
                                {child.label}
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}

export default function AppSidebar({
    mobileOpen,
    collapsed,
    onClose,
    onToggleCollapsed,
}: {
    mobileOpen: boolean;
    collapsed: boolean;
    onClose: () => void;
    onToggleCollapsed: () => void;
}) {
    const page = usePage();
    const { url } = page;
    const can = useCan();
    const { t } = useTranslation();
    const isPlatformAdmin = Boolean(
        (
            page.props as unknown as {
                auth?: { user?: { is_platform_admin?: boolean } | null };
            }
        ).auth?.user?.is_platform_admin,
    );
    const items = menuItems(t);

    if (isPlatformAdmin) {
        items.push({
            label: t('nav.platform'),
            href: platformDashboard.url(),
            icon: Shield,
            permission: undefined,
        });
    }

    const visibleItems = filterMenu(items, can);
    const isCollapsed = collapsed && !mobileOpen;

    return (
        <>
            {mobileOpen && (
                <button
                    type="button"
                    aria-label="Cerrar menú"
                    className="fixed inset-0 z-30 bg-gray-900/30 lg:hidden"
                    onClick={onClose}
                />
            )}

            <aside
                className={cn(
                    'fixed inset-y-0 left-0 z-40 flex h-screen w-64 shrink-0 flex-col border-r border-gray-200 bg-white transition-all duration-200 lg:static lg:translate-x-0',
                    isCollapsed ? 'lg:w-20' : 'lg:w-64',
                    mobileOpen ? 'translate-x-0' : '-translate-x-full',
                )}
            >
                {/* Logo */}
                <div
                    className={cn(
                        'flex h-16 items-center justify-between border-b border-gray-100',
                        isCollapsed ? 'px-2' : 'gap-3 px-6',
                    )}
                >
                    <div className="flex items-center gap-3 pt-5">
                        <div className="mx-auto mb-4 flex max-w-[40px] items-center justify-center">
                            <img src="/erpsimple.svg" alt="Logo ErpSi1" />
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onToggleCollapsed}
                        aria-label={
                            isCollapsed ? 'Expandir menú' : 'Contraer menú'
                        }
                        title={isCollapsed ? 'Expandir menú' : 'Contraer menú'}
                        className="hidden rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900 lg:flex"
                    >
                        {isCollapsed ? (
                            <ChevronRight className="h-4 w-4" />
                        ) : (
                            <ChevronLeft className="h-4 w-4" />
                        )}
                    </button>
                </div>

                {/* Navigation */}
                <nav
                    className={cn(
                        'flex-1 space-y-1 py-5',
                        isCollapsed
                            ? 'overflow-visible px-2'
                            : 'overflow-y-auto px-3',
                    )}
                >
                    <p
                        className={cn(
                            'mb-3 px-3 text-xs font-semibold tracking-wider text-gray-400 uppercase',
                            isCollapsed && 'lg:hidden',
                        )}
                    >
                        {t('nav.main')}
                    </p>

                    {visibleItems.map((item) => (
                        <SidebarMenuItem
                            key={item.label}
                            item={item}
                            currentUrl={url}
                            collapsed={isCollapsed}
                            onNavigate={onClose}
                        />
                    ))}
                </nav>

                {/* Footer */}
                <div
                    className={cn(
                        'border-t border-gray-100',
                        isCollapsed ? 'p-2' : 'p-4',
                    )}
                >
                    <div
                        className={cn(
                            'flex items-center gap-3 rounded-lg p-2',
                            isCollapsed && 'justify-center',
                        )}
                    >
                        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-gray-600">
                            <Users size={18} />
                        </div>

                        <div className={cn(isCollapsed && 'lg:hidden')}>
                            <p className="text-xs font-medium text-gray-700">
                                ERPsi
                            </p>
                            <p className="text-xs text-gray-400">
                                Versión 1.0.0
                            </p>
                        </div>
                    </div>
                </div>
            </aside>
        </>
    );
}
