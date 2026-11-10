import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getPaymentReminderEmailTemplate } from '@/lib/email/invoice-templates';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const { data: invoice, error: fetchError } = await supabase
      .from('invoices')
      .select('*, client:clients(*)')
      .eq('id', id)
      .single();

    if (fetchError || !invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    if (invoice.status === 'paid' || invoice.status === 'draft') {
      return NextResponse.json({ error: 'Cannot send reminder for this invoice' }, { status: 400 });
    }

    if (invoice.status !== 'sent' && invoice.status !== 'overdue') {
      return NextResponse.json({ error: 'Invoice has not been sent yet' }, { status: 400 });
    }

    const dueDate = new Date(invoice.due_date);
    const today = new Date();
    const daysOverdue = Math.floor((today.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));

    if (daysOverdue < 0) {
      return NextResponse.json({ error: 'Invoice is not yet overdue' }, { status: 400 });
    }

    const { count } = await supabase
      .from('invoice_reminders')
      .select('*', { count: 'exact', head: true })
      .eq('invoice_id', id);

    if (count && count >= 3) {
      return NextResponse.json({ error: 'Maximum reminder limit (3) reached' }, { status: 400 });
    }

    await supabase
      .from('invoice_reminders')
      .insert({
        invoice_id: id,
        sent_at: new Date().toISOString(),
        reminder_type: 'overdue'
      });

    if (invoice.client?.email) {
      try {
        const currencySymbol = invoice.currency === 'EUR' ? '€' : 
                                invoice.currency === 'GBP' ? '£' : 
                                invoice.currency === 'CAD' ? 'C$' : '$';

        const emailVars = {
          companyName: 'BudgetWise',
          clientName: invoice.client.name,
          invoiceNumber: invoice.invoice_number,
          invoiceAmount: `${currencySymbol}${invoice.total_amount.toFixed(2)}`,
          dueDate: dueDate.toLocaleDateString('en-US', { 
            month: 'long', day: 'numeric', year: 'numeric' 
          }),
          invoiceLink: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'}/invoices/${invoice.id}`,
          supportEmail: 'support@budgetwise.app',
          companyAddress: 'BudgetWise Inc.',
          daysOverdue
        };

        const emailTemplate = getPaymentReminderEmailTemplate(emailVars);
        
        console.log('Reminder email would be sent:', {
          to: invoice.client.email,
          subject: emailTemplate.subject,
        });

      } catch (emailError) {
        console.error('Failed to send reminder email:', emailError);
      }
    }

    return NextResponse.json({ success: true, reminderCount: (count || 0) + 1 });
  } catch (error) {
    console.error('Error sending reminder:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}