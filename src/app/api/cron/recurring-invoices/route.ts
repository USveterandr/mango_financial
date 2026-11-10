import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const cronSecret = process.env.CRON_SECRET;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

interface RecurringInvoice {
  id: string;
  user_id: string;
  client_id: string;
  frequency: 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
  next_issue_date: string;
  active: boolean;
  auto_send: boolean;
  items: any[];
  currency: string;
  notes?: string;
  terms?: string;
  discount_amount: number;
  tax_rate: number;
  payment_terms: string;
  description?: string;
  default_amount: number;
  skip_weekends: boolean;
  max_amount?: number;
  client?: {
    id: string;
    name: string;
    email: string;
  };
}

interface LogEntry {
  run_id: string;
  timestamp: string;
  status: 'started' | 'completed' | 'failed';
  invoices_created: number;
  invoices_failed: number;
  errors: string[];
  duration_ms: number;
}

function addBusinessDays(date: Date, days: number): Date {
  const result = new Date(date);
  let added = 0;
  
  while (added < days) {
    result.setDate(result.getDate() + 1);
    const dayOfWeek = result.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) {
      added++;
    }
  }
  
  return result;
}

function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const targetMonth = result.getMonth() + months;
  result.setMonth(targetMonth);
  
  if (result.getDate() < date.getDate()) {
    result.setDate(0);
  }
  
  return result;
}

function calculateNextIssueDate(currentDate: Date, frequency: string, skipWeekends: boolean): Date {
  let nextDate: Date;
  
  switch (frequency) {
    case 'weekly':
      nextDate = new Date(currentDate);
      nextDate.setDate(nextDate.getDate() + 7);
      break;
    case 'biweekly':
      nextDate = new Date(currentDate);
      nextDate.setDate(nextDate.getDate() + 14);
      break;
    case 'monthly':
      nextDate = addMonths(currentDate, 1);
      break;
    case 'quarterly':
      nextDate = addMonths(currentDate, 3);
      break;
    case 'yearly':
      nextDate = new Date(currentDate);
      nextDate.setFullYear(nextDate.getFullYear() + 1);
      break;
    default:
      nextDate = addMonths(currentDate, 1);
  }
  
  if (skipWeekends) {
    const dayOfWeek = nextDate.getDay();
    if (dayOfWeek === 0) {
      nextDate.setDate(nextDate.getDate() + 1);
    } else if (dayOfWeek === 6) {
      nextDate.setDate(nextDate.getDate() + 2);
    }
  }
  
  return nextDate;
}

function getPaymentTermsDays(paymentTerms: string): number {
  const match = paymentTerms.match(/Net\s+(\d+)/i);
  return match ? parseInt(match[1]) : 30;
}

async function generateInvoiceNumber(userId: string): Promise<string> {
  try {
    const { data, error } = await supabase.rpc('get_next_invoice_number', { p_user_id: userId });
    if (data && !error) {
      return data;
    }
  } catch {}
  
  return `INV-${Date.now()}`;
}

async function processRecurringInvoice(recurring: RecurringInvoice, retryCount: number = 0): Promise<{ success: boolean; invoiceId?: string; error?: string }> {
  try {
    const today = new Date();
    const issueDate = today.toISOString().split('T')[0];
    const paymentDays = getPaymentTermsDays(recurring.payment_terms || 'Net 30');
    const dueDate = new Date(today);
    dueDate.setDate(dueDate.getDate() + paymentDays);
    const dueDateStr = dueDate.toISOString().split('T')[0];

    const invoiceNumber = await generateInvoiceNumber(recurring.user_id);

    let subtotal = 0;
    let taxTotal = 0;
    
    if (recurring.items && recurring.items.length > 0) {
      subtotal = recurring.items.reduce((sum: number, item: any) => {
        const amount = (item.quantity || 1) * (item.unit_price || 0);
        return sum + amount;
      }, 0);
      taxTotal = subtotal * ((recurring.tax_rate || 0) / 100);
    } else {
      subtotal = recurring.default_amount || 0;
    }
    
    const total = subtotal + taxTotal - (recurring.discount_amount || 0);

    if (recurring.max_amount && total > recurring.max_amount) {
      return { success: false, error: `Invoice amount $${total} exceeds max limit $${recurring.max_amount}` };
    }

    const { data: invoice, error: invoiceError } = await supabase
      .from('invoices')
      .insert({
        user_id: recurring.user_id,
        client_id: recurring.client_id,
        invoice_number: invoiceNumber,
        status: recurring.auto_send ? 'sent' : 'draft',
        issue_date: issueDate,
        due_date: dueDateStr,
        subtotal,
        tax_amount: taxTotal,
        discount_amount: recurring.discount_amount || 0,
        total_amount: total,
        currency: recurring.currency || 'USD',
        notes: recurring.notes,
        terms: recurring.terms,
      })
      .select()
      .single();

    if (invoiceError) throw invoiceError;

    if (recurring.items && recurring.items.length > 0) {
      const itemsToInsert = recurring.items.map((item: any, index: number) => ({
        invoice_id: invoice.id,
        description: item.description || '',
        quantity: item.quantity || 1,
        unit_price: item.unit_price || 0,
        amount: (item.quantity || 1) * (item.unit_price || 0),
        tax_rate: item.tax_rate || recurring.tax_rate || 0,
        sort_order: index,
      }));

      await supabase.from('invoice_items').insert(itemsToInsert);
    }

    const nextIssueDate = calculateNextIssueDate(today, recurring.frequency, recurring.skip_weekends || false);
    
    await supabase
      .from('recurring_invoices')
      .update({
        next_issue_date: nextIssueDate.toISOString().split('T')[0],
        last_issued_at: today.toISOString(),
      })
      .eq('id', recurring.id);

    return { success: true, invoiceId: invoice.id };

  } catch (error: any) {
    if (retryCount < 3 && isTransientError(error)) {
      await new Promise(resolve => setTimeout(resolve, 1000 * (retryCount + 1)));
      return processRecurringInvoice(recurring, retryCount + 1);
    }
    return { success: false, error: error.message || 'Unknown error' };
  }
}

function isTransientError(error: any): boolean {
  const transientCodes = ['23505', '23503', 'timeout', 'ETIMEDOUT', 'ECONNRESET'];
  return transientCodes.some(code => error.message?.includes(code) || error.code?.includes(code));
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const startTime = Date.now();
  const runId = `run_${Date.now()}`;
  const logEntry: LogEntry = {
    run_id: runId,
    timestamp: new Date().toISOString(),
    status: 'started',
    invoices_created: 0,
    invoices_failed: 0,
    errors: [],
    duration_ms: 0,
  };

  console.log(`[${runId}] Starting recurring invoice processing`);

  try {
    const today = new Date().toISOString().split('T')[0];

    const { data: recurringInvoices, error: fetchError } = await supabase
      .from('recurring_invoices')
      .select('*, client:clients(*)')
      .eq('active', true)
      .lte('next_issue_date', today)
      .limit(25);

    if (fetchError) throw fetchError;

    if (!recurringInvoices || recurringInvoices.length === 0) {
      logEntry.status = 'completed';
      logEntry.duration_ms = Date.now() - startTime;
      console.log(`[${runId}] No invoices to process. Duration: ${logEntry.duration_ms}ms`);
      
      return NextResponse.json({
        message: 'No invoices to process',
        run_id: runId,
        duration_ms: logEntry.duration_ms,
      });
    }

    console.log(`[${runId}] Found ${recurringInvoices.length} invoices to process`);

    const results = await Promise.allSettled(
      recurringInvoices.map(inv => processRecurringInvoice(inv as RecurringInvoice))
    );

    results.forEach((result, index) => {
      const recurring = recurringInvoices[index];
      
      if (result.status === 'fulfilled' && result.value.success) {
        logEntry.invoices_created++;
        console.log(`[${runId}] Created invoice for ${recurring.client?.name || recurring.client_id}`);
      } else {
        logEntry.invoices_failed++;
        const errorMsg = result.status === 'rejected' 
          ? result.reason?.message || 'Unknown error'
          : result.value?.error || 'Unknown error';
        logEntry.errors.push(`Invoice ${recurring.id}: ${errorMsg}`);
        console.error(`[${runId}] Failed to create invoice for ${recurring.id}: ${errorMsg}`);
      }
    });

    logEntry.status = logEntry.invoices_failed > recurringInvoices.length * 0.1 ? 'failed' : 'completed';
    logEntry.duration_ms = Date.now() - startTime;

    if (logEntry.invoices_failed > 0) {
      console.warn(`[${runId}] Completed with ${logEntry.invoices_failed} failures`);
    }

    return NextResponse.json({
      message: 'Recurring invoice processing completed',
      run_id: runId,
      total_processed: recurringInvoices.length,
      invoices_created: logEntry.invoices_created,
      invoices_failed: logEntry.invoices_failed,
      failure_rate: (logEntry.invoices_failed / recurringInvoices.length * 100).toFixed(1) + '%',
      duration_ms: logEntry.duration_ms,
      errors: logEntry.errors.length > 0 ? logEntry.errors : undefined,
      should_alert: logEntry.invoices_failed > recurringInvoices.length * 0.1,
    });

  } catch (error: any) {
    logEntry.status = 'failed';
    logEntry.duration_ms = Date.now() - startTime;
    logEntry.errors.push(`Fatal error: ${error.message}`);
    console.error(`[${runId}] Fatal error:`, error);

    return NextResponse.json({
      message: 'Recurring invoice processing failed',
      run_id: runId,
      error: error.message,
      duration_ms: logEntry.duration_ms,
    }, { status: 500 });
  }
}

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
