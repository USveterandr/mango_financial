export type InvoiceStatus = 'draft' | 'sent' | 'viewed' | 'paid' | 'overdue' | 'cancelled';

export interface Client {
    id: string;
    name: string;
    email: string;
    phone?: string;
    address_line1?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
    tax_id?: string;
    stripe_customer_id?: string;
}

export interface InvoiceItem {
    id: string;
    description: string;
    quantity: number;
    unit_price: number;
    amount: number;
    tax_rate: number;
}

export interface Invoice {
    id: string;
    client_id: string;
    invoice_number: string;
    status: InvoiceStatus;
    issue_date: string;
    due_date: string;
    subtotal: number;
    tax_amount: number;
    total_amount: number;
    currency: string;
    notes?: string;
    items: InvoiceItem[];
    payment_intent_id?: string;
    paid_at?: string;
}