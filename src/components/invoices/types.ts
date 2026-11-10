// Invoice Types for BudgetWise

export interface Client {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  tax_id?: string;
  stripe_customer_id?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItem {
  id?: string;
  invoice_id?: string;
  description: string;
  quantity: number;
  unit_price: number;
  amount: number;
  tax_rate: number;
  sort_order: number;
  created_at?: string;
}

export interface Invoice {
  id: string;
  user_id: string;
  client_id?: string;
  client?: Client;
  items?: InvoiceItem[];
  invoice_number: string;
  status: 'draft' | 'sent' | 'viewed' | 'paid' | 'overdue' | 'cancelled';
  issue_date: string;
  due_date: string;
  subtotal: number;
  tax_amount: number;
  discount_amount: number;
  total_amount: number;
  currency: string;
  notes?: string;
  terms?: string;
  payment_intent_id?: string;
  stripe_session_id?: string;
  paid_at?: string;
  payment_method?: string;
  reminder_count?: number;
  last_reminder_at?: string;
  created_at: string;
  updated_at: string;
}

export interface InvoiceStats {
  totalOutstanding: number;
  overdueAmount: number;
  paidThisMonth: number;
  totalReceived: number;
  totalDrafts: number;
  totalSent: number;
  totalOverdue: number;
}

export interface RecurringInvoice {
  id: string;
  user_id: string;
  client_id?: string;
  client?: Client;
  frequency: 'weekly' | 'monthly' | 'quarterly' | 'yearly';
  next_issue_date: string;
  active: boolean;
  invoice_template_id?: string;
  description?: string;
  default_amount: number;
  created_at: string;
  updated_at: string;
}

export interface Payment {
  id: string;
  invoice_id: string;
  user_id: string;
  amount: number;
  payment_method?: string;
  stripe_payment_intent_id?: string;
  status: 'pending' | 'succeeded' | 'failed';
  received_at: string;
  created_at: string;
}

// Form data type for creating/editing invoices
export interface InvoiceFormData {
  id?: string;
  clientId: string;
  client?: Client;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  items: InvoiceItem[];
  subtotal: number;
  taxTotal: number;
  discount: number;
  total: number;
  notes?: string;
  terms?: string;
}

// Status display info
export const INVOICE_STATUS_CONFIG: Record<Invoice['status'], { label: string; color: string; bgColor: string }> = {
  draft: { label: 'Draft', color: 'text-gray-600', bgColor: 'bg-gray-100' },
  sent: { label: 'Sent', color: 'text-blue-600', bgColor: 'bg-blue-100' },
  viewed: { label: 'Viewed', color: 'text-purple-600', bgColor: 'bg-purple-100' },
  paid: { label: 'Paid', color: 'text-emerald-600', bgColor: 'bg-emerald-100' },
  overdue: { label: 'Overdue', color: 'text-rose-600', bgColor: 'bg-rose-100' },
  cancelled: { label: 'Cancelled', color: 'text-stone-600', bgColor: 'bg-stone-100' },
};
