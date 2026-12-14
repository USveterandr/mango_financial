import { supabase } from './supabase-auth';

export async function getUserProfile(userId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) {
    console.warn('getUserProfile error:', error);
    return null;
  }
  return data || null;
}

export async function createUserProfile(profile: {
  id: string;
  profession?: string;
  subscription?: string;
  is_early_bird?: boolean;
  currency?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_profiles')
    .insert({
      id: profile.id,
      profession: profile.profession || 'eco',
      subscription: profile.subscription || 'free',
      is_early_bird: profile.is_early_bird || false,
      currency: profile.currency || 'USD',
    })
    .select()
    .single();
  return data || null;
}

export async function updateUserProfile(userId: string, updates: Record<string, any>) {
  if (!supabase) return null;
  updates.updated_at = new Date().toISOString();
  const { data, error } = await supabase
    .from('user_profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  return data || null;
}

export async function getCategories(userId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', userId);
  return data || [];
}

export async function insertCategory(cat: {
  id: string;
  name: string;
  color: string;
  budget: number;
  user_id: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('categories')
    .insert(cat)
    .select()
    .single();
  if (error) throw error;
  return data || null;
}

export async function updateCategoryBudget(id: string, budget: number) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('categories')
    .update({ budget })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data || null;
}

export async function deleteCategory(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('categories').delete().eq('id', id);
  if (error) throw error;
}

export async function getTransactions(userId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('transactions')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false });
  return data || [];
}

export async function insertTransaction(tx: {
  id: string;
  amount: number;
  description: string;
  category: string;
  date: string;
  user_id: string;
  payment_method?: 'cash' | 'credit' | 'loan';
  paymentMethod?: 'cash' | 'credit' | 'loan';
  currency?: string;
}) {
  if (!supabase) throw new Error('Database not connected');
  const { currency, payment_method, paymentMethod, ...base } = tx;
  const resolvedPaymentMethod = payment_method ?? paymentMethod;
  const fullPayload = {
    ...base,
    ...(currency ? { currency } : {}),
    ...(resolvedPaymentMethod ? { payment_method: resolvedPaymentMethod } : {}),
  };
  let { data, error } = await supabase
    .from('transactions')
    .insert(fullPayload)
    .select()
    .single();
  // Until optional columns (currency / payment_method) exist in Supabase, fall back cleanly.
  if (error && error.code === 'PGRST204' && /(currency|payment_method)/i.test(error.message || '')) {
    const withoutPayment = currency ? { ...base, currency } : base;
    ({ data, error } = await supabase.from('transactions').insert(withoutPayment).select().single());
    if (error && error.code === 'PGRST204' && /currency/i.test(error.message || '')) {
      ({ data, error } = await supabase.from('transactions').insert(base).select().single());
    }
  }
  // Surface the failure so the app can tell the person it wasn't saved
  if (error) throw error;
  return data || null;
}

export async function insertTransactions(
  txs: Array<{
    id: string;
    amount: number;
    description: string;
    category: string;
    date: string;
    user_id: string;
    payment_method?: 'cash' | 'credit' | 'loan';
    paymentMethod?: 'cash' | 'credit' | 'loan';
    currency?: string;
  }>
) {
  if (!supabase) throw new Error('Database not connected');
  if (txs.length === 0) return [];
  const rows = txs.map(({ currency, payment_method, paymentMethod, ...base }) => {
    const resolvedPaymentMethod = payment_method ?? paymentMethod;
    return {
      ...base,
      ...(currency ? { currency } : {}),
      ...(resolvedPaymentMethod ? { payment_method: resolvedPaymentMethod } : {}),
    };
  });
  let { data, error } = await supabase.from('transactions').insert(rows).select();
  if (error && error.code === 'PGRST204' && /(currency|payment_method)/i.test(error.message || '')) {
    const withoutPayment = txs.map(({ currency, payment_method: _pm, paymentMethod: _pmCamel, ...base }) => (currency ? { ...base, currency } : base));
    ({ data, error } = await supabase.from('transactions').insert(withoutPayment).select());
    if (error && error.code === 'PGRST204' && /currency/i.test(error.message || '')) {
      const baseRows = txs.map(({ currency: _c, payment_method: _pm, paymentMethod: _pmCamel, ...base }) => base);
      ({ data, error } = await supabase.from('transactions').insert(baseRows).select());
    }
  }
  if (error) throw error;
  return data || [];
}

export async function updateTransaction(
  id: string,
  updates: {
    amount?: number;
    description?: string;
    category?: string;
    date?: string;
    payment_method?: 'cash' | 'credit' | 'loan';
    currency?: string;
  }
) {
  if (!supabase) return null;
  let { data, error } = await supabase
    .from('transactions')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  if (error && error.code === 'PGRST204' && /(currency|payment_method)/i.test(error.message || '')) {
    const { payment_method: _pm, currency: _curr, ...rest } = updates;
    const retryPayload =
      /payment_method/i.test(error.message || '') && !/currency/i.test(error.message || '') && updates.currency
        ? { ...rest, currency: updates.currency }
        : /currency/i.test(error.message || '') && !/payment_method/i.test(error.message || '') && updates.payment_method
        ? { ...rest, payment_method: updates.payment_method }
        : rest;
    ({ data, error } = await supabase.from('transactions').update(retryPayload).eq('id', id).select().single());
    if (error && error.code === 'PGRST204' && /(currency|payment_method)/i.test(error.message || '')) {
      ({ data, error } = await supabase.from('transactions').update(rest).eq('id', id).select().single());
    }
  }
  if (error) throw error;
  return data || null;
}

export async function deleteTransaction(id: string) {
  if (!supabase) throw new Error('Database not connected');
  const { error } = await supabase.from('transactions').delete().eq('id', id);
  if (error) throw error;
}

export async function getInvoices(userId: string, status?: string) {
  if (!supabase) return [];
  let query = supabase
    .from('invoices')
    .select('*, client:clients(*)')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (status) {
    query = query.eq('status', status);
  }
  const { data, error } = await query;
  return data || [];
}

export async function getInvoice(invoiceId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('invoices')
    .select('*, client:clients(*), items:invoice_items(*)')
    .eq('id', invoiceId)
    .single();
  return data || null;
}

export async function insertInvoice(inv: {
  user_id: string;
  client_id?: string;
  invoice_number: string;
  status?: string;
  issue_date?: string;
  due_date?: string;
  subtotal?: number;
  tax_amount?: number;
  discount_amount?: number;
  total_amount: number;
  currency?: string;
  notes?: string;
  terms?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('invoices')
    .insert(inv)
    .select()
    .single();
  return data || null;
}

export async function updateInvoice(id: string, updates: Record<string, any>) {
  if (!supabase) return null;
  updates.updated_at = new Date().toISOString();
  const { data, error } = await supabase
    .from('invoices')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  return data || null;
}

export async function deleteInvoice(id: string) {
  if (!supabase) return;
  await supabase.from('invoices').delete().eq('id', id);
}

export async function getClients(userId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  return data || [];
}

export async function getClient(clientId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('clients')
    .select('*')
    .eq('id', clientId)
    .single();
  return data || null;
}

export async function insertClient(client: {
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
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('clients')
    .insert(client)
    .select()
    .single();
  return data || null;
}

export async function updateClient(id: string, updates: Record<string, any>) {
  if (!supabase) return null;
  updates.updated_at = new Date().toISOString();
  const { data, error } = await supabase
    .from('clients')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  return data || null;
}

export async function deleteClient(id: string) {
  if (!supabase) return;
  await supabase.from('clients').delete().eq('id', id);
}

export async function getInvoiceItems(invoiceId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('invoice_items')
    .select('*')
    .eq('invoice_id', invoiceId)
    .order('sort_order', { ascending: true });
  return data || [];
}

export async function insertInvoiceItem(item: {
  invoice_id: string;
  description: string;
  quantity?: number;
  unit_price: number;
  amount: number;
  tax_rate?: number;
  sort_order?: number;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('invoice_items')
    .insert(item)
    .select()
    .single();
  return data || null;
}

export async function updateInvoiceItem(id: string, updates: Record<string, any>) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('invoice_items')
    .update(updates)
    .eq('id', id)
    .select()
    .single();
  return data || null;
}

export async function deleteInvoiceItem(id: string) {
  if (!supabase) return;
  await supabase.from('invoice_items').delete().eq('id', id);
}

export async function deleteInvoiceItemsByInvoiceId(invoiceId: string) {
  if (!supabase) return;
  await supabase.from('invoice_items').delete().eq('invoice_id', invoiceId);
}

export async function getInvoiceCountThisMonth(userId: string): Promise<number> {
  if (!supabase) return 0;
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const { count, error } = await supabase
    .from('invoices')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .gte('created_at', startOfMonth);
  return count || 0;
}

export async function getEarlyBirdCount() {
  if (!supabase) return 0;
  // Profiles are private to each user, so the count comes from a database
  // function (supabase/migrations/20261112000004_security.sql).
  const { data, error } = await supabase.rpc('early_bird_count');
  if (error) console.warn('getEarlyBirdCount error:', error);
  return typeof data === 'number' ? data : 0;
}

export async function getEarlyBirdRemaining() {
  const count = await getEarlyBirdCount();
  return Math.max(0, 30 - count);
}

export async function claimEarlyBird(userId: string) {
  if (!supabase) return false;
  const count = await getEarlyBirdCount();
  if (count >= 30) return false;
  await supabase
    .from('user_profiles')
    .update({ is_early_bird: true, subscription: 'early-bird', updated_at: new Date().toISOString() })
    .eq('id', userId);
  return true;
}

export async function getStripeCustomerId(userId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('stripe_customer_id')
    .eq('id', userId)
    .single();
  return data?.stripe_customer_id || null;
}

export async function setStripeCustomerId(userId: string, customerId: string) {
  if (!supabase) return;
  await supabase
    .from('user_profiles')
    .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
    .eq('id', userId);
}

export async function findUserByStripeCustomerId(customerId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .single();
  return data?.id || null;
}

export async function updateSubscriptionFromStripe(userId: string, subscriptionId: string | null, planId: string) {
  if (!supabase) return;
  await supabase
    .from('user_profiles')
    .update({
      subscription: planId,
      stripe_subscription_id: subscriptionId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId);
}

export async function insertDocument(doc: {
  id: string;
  user_id: string;
  file_name: string;
  file_type: string;
  file_data: string;
  uploaded_at: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('documents')
    .insert(doc)
    .select()
    .single();
  if (error) {
    console.error('Error inserting document:', error);
    return null;
  }
  return data;
}

export async function getDocuments(userId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('documents')
    .select('*')
    .eq('user_id', userId)
    .order('uploaded_at', { ascending: false });
  if (error) {
    console.error('Error fetching documents:', error);
    return [];
  }
  return data || [];
}

export async function deleteDocument(docId: string) {
  if (!supabase) return false;
  const { error } = await supabase
    .from('documents')
    .delete()
    .eq('id', docId);
  if (error) {
    console.error('Error deleting document:', error);
    return false;
  }
  return true;
}

// =====================================================
// COMPANY INFO FUNCTIONS
// =====================================================
export async function getCompanyInfo(userId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('company_info')
    .select('*')
    .eq('user_id', userId)
    .single();
  if (error && error.code !== 'PGRST116') {
    console.error('Error fetching company info:', error);
  }
  return data || null;
}

export async function saveCompanyInfo(info: {
  user_id: string;
  company_name?: string;
  owner_name?: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  tax_id?: string;
  logo_data?: string;
  website?: string;
}) {
  if (!supabase) return null;
  
  const existing = await getCompanyInfo(info.user_id);
  
  if (existing) {
    const { data, error } = await supabase
      .from('company_info')
      .update({ ...info, updated_at: new Date().toISOString() })
      .eq('user_id', info.user_id)
      .select()
      .single();
    if (error) {
      console.error('Error updating company info:', error);
      return null;
    }
    return data;
  } else {
    const { data, error } = await supabase
      .from('company_info')
      .insert({ ...info })
      .select()
      .single();
    if (error) {
      console.error('Error inserting company info:', error);
      return null;
    }
    return data;
  }
}

// =====================================================
// EMPLOYEE FUNCTIONS
// =====================================================
export async function getEmployees(userId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) {
    console.error('Error fetching employees:', error);
    return [];
  }
  return data || [];
}

export async function getEmployee(userId: string, employeeId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .eq('id', employeeId)
    .eq('user_id', userId)
    .single();
  if (error) {
    console.error('Error fetching employee:', error);
    return null;
  }
  return data;
}

export async function createEmployee(employee: {
  user_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  date_of_birth?: string;
  position?: string;
  department?: string;
  employment_type?: string;
  status?: string;
  start_date?: string;
  salary?: number;
  pay_frequency?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  notes?: string;
  resume_data?: string;
  resume_name?: string;
  id_document_data?: string;
  id_document_name?: string;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('employees')
    .insert(employee)
    .select()
    .single();
  if (error) {
    console.error('Error creating employee:', error);
    return null;
  }
  return data;
}

export async function updateEmployee(employeeId: string, userId: string, updates: Partial<Employee>) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('employees')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', employeeId)
    .eq('user_id', userId)
    .select()
    .single();
  if (error) {
    console.error('Error updating employee:', error);
    return null;
  }
  return data;
}

export async function deleteEmployee(employeeId: string, userId: string) {
  if (!supabase) return false;
  const { error } = await supabase
    .from('employees')
    .delete()
    .eq('id', employeeId)
    .eq('user_id', userId);
  if (error) {
    console.error('Error deleting employee:', error);
    return false;
  }
  return true;
}

// Type for Employee
interface Employee {
  id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email?: string;
  phone?: string;
  address_line1?: string;
  address_line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
  date_of_birth?: string;
  position?: string;
  department?: string;
  employment_type?: string;
  status?: string;
  start_date?: string;
  end_date?: string;
  salary?: number;
  pay_frequency?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  notes?: string;
  resume_data?: string;
  resume_name?: string;
  id_document_data?: string;
  id_document_name?: string;
  created_at?: string;
  updated_at?: string;
}

export async function getGoals(userId: string) {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: true });
  if (error) {
    console.error('Error loading goals:', error);
    return [];
  }
  return data || [];
}

export async function insertGoal(goal: {
  user_id: string;
  name: string;
  target_amount: number;
  current_amount?: number;
  deadline?: string | null;
}) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('goals')
    .insert({ current_amount: 0, ...goal })
    .select()
    .single();
  if (error) {
    console.error('Error saving goal:', error);
    return null;
  }
  return data;
}

export async function deleteGoal(goalId: string) {
  if (!supabase) return false;
  const { error } = await supabase.from('goals').delete().eq('id', goalId);
  if (error) {
    console.error('Error deleting goal:', error);
    return false;
  }
  return true;
}

export async function updateGoal(goalId: string, updates: Record<string, any>) {
  if (!supabase) return null;
  updates.updated_at = new Date().toISOString();
  const { data, error } = await supabase
    .from('goals')
    .update(updates)
    .eq('id', goalId)
    .select()
    .single();
  return data || null;
}

// =====================================================
// SUBSCRIPTIONS FUNCTIONS
// =====================================================
function isMissingSubscriptionsTable(error: any): boolean {
  const msg = String(error?.message || '');
  return error?.code === '42P01' || error?.code === 'PGRST205' || (/subscriptions/i.test(msg) && /does not exist|schema cache/i.test(msg));
}

export async function getSubscriptions(userId: string) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) {
    if (!isMissingSubscriptionsTable(error)) console.warn('getSubscriptions error:', error);
    return null;
  }
  return data || [];
}

export async function upsertSubscription(sub: {
  id: string;
  user_id: string;
  name: string;
  amount: number;
  currency?: string;
  billing_cycle: 'weekly' | 'monthly' | 'yearly';
  next_billing_date: string;
  category: string;
  is_active: boolean;
  is_unused?: boolean;
  cancelled_at?: string | null;
}) {
  if (!supabase) return null;
  const payload = {
    ...sub,
    currency: sub.currency || 'USD',
    is_unused: Boolean(sub.is_unused),
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase
    .from('subscriptions')
    .upsert(payload, { onConflict: 'id' })
    .select()
    .single();
  if (error) {
    if (!isMissingSubscriptionsTable(error)) console.warn('upsertSubscription error:', error);
    return null;
  }
  return data || null;
}

export async function updateSubscription(id: string, updates: Record<string, any>) {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('subscriptions')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select()
    .single();
  if (error) {
    if (!isMissingSubscriptionsTable(error)) console.warn('updateSubscription error:', error);
    return null;
  }
  return data || null;
}

export async function deleteSubscription(id: string) {
  if (!supabase) return;
  const { error } = await supabase.from('subscriptions').delete().eq('id', id);
  if (error && !isMissingSubscriptionsTable(error)) {
    console.warn('deleteSubscription error:', error);
  }
}