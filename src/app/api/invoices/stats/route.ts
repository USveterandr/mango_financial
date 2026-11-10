import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

export async function GET(request: NextRequest) {
  try {
    const now = new Date();
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
    const today = now.toISOString().split('T')[0];

    const { data: allInvoices, error } = await supabase
      .from('invoices')
      .select('status, total_amount, due_date, created_at');

    if (error) {
      return NextResponse.json({ error: 'Failed to fetch invoices' }, { status: 500 });
    }

    let totalOutstanding = 0;
    let overdueAmount = 0;
    let paidThisMonth = 0;
    let totalReceived = 0;

    for (const invoice of allInvoices || []) {
      const isSent = invoice.status === 'sent' || invoice.status === 'viewed';
      const isOverdue = isSent && new Date(invoice.due_date) < now;
      const isPaid = invoice.status === 'paid';
      const isThisMonth = invoice.created_at && invoice.created_at >= firstDayOfMonth;

      if (isSent) {
        totalOutstanding += invoice.total_amount || 0;
      }

      if (isOverdue) {
        overdueAmount += invoice.total_amount || 0;
      }

      if (isPaid && isThisMonth) {
        paidThisMonth += invoice.total_amount || 0;
      }

      if (isPaid) {
        totalReceived += invoice.total_amount || 0;
      }
    }

    return NextResponse.json({
      totalOutstanding,
      overdueAmount,
      paidThisMonth,
      totalReceived
    });
  } catch (error) {
    console.error('Error fetching invoice stats:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}