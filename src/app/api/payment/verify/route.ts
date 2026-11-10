import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get('session_id');
  const invoiceId = searchParams.get('invoice_id');

  if (!sessionId && !invoiceId) {
    return NextResponse.json({ error: 'Missing session_id or invoice_id' }, { status: 400 });
  }

  try {
    if (sessionId) {
      const { data: invoice, error } = await supabase
        .from('invoices')
        .select('*, client:clients(*)')
        .eq('stripe_session_id', sessionId)
        .single();

      if (error && error.code !== 'PGRST116') {
        return NextResponse.json({ error: 'Failed to fetch invoice' }, { status: 500 });
      }

      if (invoice) {
        return NextResponse.json({
          status: invoice.status === 'paid' ? 'succeeded' : 'pending',
          invoice: {
            id: invoice.id,
            invoice_number: invoice.invoice_number,
            total_amount: invoice.total_amount,
            client_name: invoice.client?.name,
          },
          amount: invoice.total_amount,
        });
      }
    }

    if (invoiceId) {
      const { data: invoice, error } = await supabase
        .from('invoices')
        .select('*, client:clients(*)')
        .eq('id', invoiceId)
        .single();

      if (error) {
        return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
      }

      return NextResponse.json({
        status: invoice.status === 'paid' ? 'succeeded' : 'pending',
        invoice: {
          id: invoice.id,
          invoice_number: invoice.invoice_number,
          total_amount: invoice.total_amount,
          client_name: invoice.client?.name,
        },
        amount: invoice.total_amount,
      });
    }

    return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
  } catch (error) {
    console.error('Payment verification error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
