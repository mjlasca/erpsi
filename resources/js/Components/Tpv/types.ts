export type TpvProductVariant = {
    id: number;
    name: string;
    sku: string;
    barcode: string | null;
    sale_price: string;
    stock: string | null;
};

export type TpvProduct = {
    id: number;
    name: string;
    sku: string;
    barcode: string | null;
    sale_price: string;
    is_inventory: boolean;
    track_lots: boolean;
    unit: string | null;
    stock: string | null;
    variant: TpvProductVariant | null;
};

export type CartLine = {
    key: string;
    productId: number;
    variantId: number | null;
    name: string;
    variantName: string | null;
    sku: string;
    unitPrice: string;
    quantity: string;
    stock: string | null;
};

export type PaymentLine = {
    payment_method: string;
    amount: string;
    reference: string;
};

export type TpvCustomer = {
    id: number;
    first_name: string;
    last_name: string;
    full_name: string;
    company_name: string | null;
    email: string | null;
    phone: string | null;
};

export type TaxRateOption = {
    id: number;
    name: string;
    rate: string;
};

export type PaymentMethodOption = {
    value: string;
    label: string;
};

export type ShiftSummary = {
    id: number;
    session_number: string;
    status: string;
    opening_balance: string;
    opened_at: string | null;
};
