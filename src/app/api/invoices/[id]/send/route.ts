import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import Stripe from 'stripe';
import { getInvoiceSentEmailTemplate } from '@/lib/email/invoice-templates';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '');

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { sendEmail = true } = body;

    const { data: invoice, error: fetchError } = await supabase
      .from('invoices')
      .select('*, client:clients(*), items:invoice_items(*)')
      .eq('id', id)
      .single();

    if (fetchError || !invoice) {
      return NextResponse.json({ error: 'Invoice not found' }, { status: 404 });
    }

    if (invoice.status === 'paid') {
      return NextResponse.json({ error: 'Invoice is already paid' }, { status: 400 });
    }

    const domain = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const successUrl = `${domain}/payment/callback?session_id={CHECKOUT_SESSION_ID}&status=success&invoice_id=${invoice.id}`;
    const cancelUrl = `${domain}/payment/callback?status=cancel&invoice_id=${invoice.id}`;

    const lineItems = invoice.items?.map((item: any) => ({
      price_data: {
        currency: invoice.currency?.toLowerCase() || 'usd',
        product_data: {
          name: item.description,
        },
        unit_amount: Math.round(item.unit_price * 100),
      },
      quantity: item.quantity,
    })) || [];

    if (invoice.discount_amount > 0) {
      lineItems.push({
        price_data: {
          currency: invoice.currency?.toLowerCase() || 'usd',
          product_data: {
            name: 'Discount',
          },
          unit_amount: -Math.round(invoice.discount_amount * 100),
        },
        quantity: 1,
      });
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: {
        invoice_id: invoice.id,
        invoice_number: invoice.invoice_number,
      },
    });

    await supabase
      .from('invoices')
      .update({ 
        status: 'sent',
        stripe_session_id: session.id,
        sent_at: new Date().toISOString()
      })
      .eq('id', id);

    if (sendEmail && invoice.client?.email) {
      try {
        const currencySymbol = invoice.currency === 'EUR' ? '€' : 
                                invoice.currency === 'GBP' ? '£' : 
                                invoice.currency === 'CAD' ? 'C$' : '$';

        const emailVars = {
          companyName: 'BudgetWise',
          clientName: invoice.client.name,
          invoiceNumber: invoice.invoice_number,
          invoiceAmount: `${currencySymbol}${invoice.total_amount.toFixed(2)}`,
          dueDate: new Date(invoice.due_date).toLocaleDateString('en-US', { 
            month: 'long', day: 'numeric', year: 'numeric' 
          }),
          invoiceLink: session.url || `${domain}/invoices/${invoice.id}`,
          supportEmail: 'support@budgetwise.app',
          companyAddress: 'BudgetWise Inc.',
          items: invoice.items?.map((item: any) => ({
            description: item.description,
            quantity: item.quantity,
            unitPrice: `${currencySymbol}${item.unit_price.toFixed(2)}`,
            amount: `${currencySymbol}${item.amount.toFixed(2)}`,
          })),
        };

        const emailTemplate = getInvoiceSentEmailTemplate(emailVars);
        
        console.log('Email would be sent:', {
          to: invoice.client.email,
          subject: emailTemplate.subject,
        });

      } catch (emailError) {
        console.error('Failed to send email:', emailError);
      }
    }

    return NextResponse.json({
      success: true,
      paymentLink: session.url,
      sessionId: session.id
    });
  } catch (error) {
    console.error('Error sending invoice:', error);
    return NextResponse.json({ error: 'Failed to send invoice' }, { status: 500 });
  }
}