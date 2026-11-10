import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || 'https://tblltpsyidnidyokbtoj.supabase.co';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

const supabase = createClient(supabaseUrl, supabaseServiceKey || '', {
  auth: { persistSession: false }
});

interface StripeWebhookEvent {
  id: string;
  type: string;
  data: {
    object: any;
  };
  created: number;
}

export async function POST(request: NextRequest) {
  const body = await request.text();
  const signature = request.headers.get('stripe-signature');

  if (!signature || !stripeWebhookSecret) {
    console.error('Missing stripe signature or webhook secret');
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  let event: StripeWebhookEvent;

  try {
    const crypto = await import('crypto');
    const timestamp = body.slice(0, body.indexOf('{'));
    const payload = body.slice(timestamp.length);
    
    const expectedSignature = crypto
      .createHmac('sha256', stripeWebhookSecret)
      .update(`${timestamp}.${payload}`)
      .digest('hex');
    
    if (signature !== `t=${timestamp},v1=${expectedSignature}`) {
      console.error('Invalid stripe signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
    }

    event = JSON.parse(body);
  } catch (error: any) {
    console.error('Webhook verification failed:', error.message);
    return NextResponse.json({ error: 'Webhook verification failed' }, { status: 400 });
  }

  console.log(`Processing webhook event: ${event.type}`);

  try {
    switch (event.type) {
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object;
        await handlePaymentIntentSucceeded(paymentIntent);
        break;
      }
      
      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object;
        await handlePaymentIntentFailed(paymentIntent);
        break;
      }
      
      case 'invoice.paid': {
        const invoice = event.data.object;
        await handleInvoicePaid(invoice);
        break;
      }
      
      case 'invoice.payment_failed': {
        const invoice = event.data.object;
        await handleInvoicePaymentFailed(invoice);
        break;
      }
      
      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object;
        await handleSubscriptionUpdate(subscription);
        break;
      }
      
      case 'customer.subscription.deleted': {
        const subscription = event.data.object;
        await handleSubscriptionDeleted(subscription);
        break;
      }
      
      case 'checkout.session.completed': {
        const session = event.data.object;
        await handleCheckoutSessionCompleted(session);
        break;
      }
      
      default:
        console.log(`Unhandled event type: ${event.type}`);
    }

    return NextResponse.json({ received: true });
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    return NextResponse.json(
      { error: 'Webhook processing failed', message: error.message },
      { status: 500 }
    );
  }
}

async function handlePaymentIntentSucceeded(paymentIntent: any) {
  const invoiceId = paymentIntent.metadata?.invoice_id;
  const userId = paymentIntent.metadata?.user_id;

  if (!invoiceId) {
    console.log('No invoice_id in payment intent metadata');
    return;
  }

  const now = new Date().toISOString();

  await supabase
    .from('invoices')
    .update({
      status: 'paid',
      paid_at: now,
      payment_intent_id: paymentIntent.id,
      payment_method: paymentIntent.charging_details?.payment_method || 'card',
    })
    .eq('id', invoiceId);

  await supabase.from('payments').insert({
    invoice_id: invoiceId,
    user_id: userId || paymentIntent.metadata?.user_id || '',
    amount: paymentIntent.amount / 100,
    payment_method: paymentIntent.charging_details?.payment_method || 'card',
    stripe_payment_intent_id: paymentIntent.id,
    status: 'succeeded',
    received_at: now,
  });

  console.log(`Invoice ${invoiceId} marked as paid`);
}

async function handlePaymentIntentFailed(paymentIntent: any) {
  const invoiceId = paymentIntent.metadata?.invoice_id;

  if (!invoiceId) return;

  await supabase
    .from('invoices')
    .update({
      status: 'sent',
    })
    .eq('id', invoiceId);

  console.log(`Payment failed for invoice ${invoiceId}`);
}

async function handleInvoicePaid(invoice: any) {
  const customerId = invoice.customer;
  const subscriptionId = invoice.subscription;

  if (customerId) {
    const { data: user } = await supabase
      .from('user_profiles')
      .select('id')
      .eq('stripe_customer_id', customerId)
      .single();

    if (user) {
      await supabase
        .from('user_profiles')
        .update({
          subscription_status: 'active',
        })
        .eq('id', user.id);
    }
  }

  console.log(`Invoice ${invoice.id} paid successfully`);
}

async function handleInvoicePaymentFailed(invoice: any) {
  console.log(`Payment failed for invoice ${invoice.id}`);
}

async function handleSubscriptionUpdate(subscription: any) {
  const customerId = subscription.customer;
  const status = subscription.status;
  const planId = subscription.metadata?.plan_id || subscription.items?.data?.[0]?.price?.metadata?.plan_id;

  if (!customerId) return;

  const { data: user } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .single();

  if (user) {
    await supabase
      .from('user_profiles')
      .update({
        subscription: planId || subscription.items?.data?.[0]?.price?.id,
        subscription_status: status,
        stripe_subscription_id: subscription.id,
      })
      .eq('id', user.id);
  }

  console.log(`Subscription ${subscription.id} updated for customer ${customerId}`);
}

async function handleSubscriptionDeleted(subscription: any) {
  const customerId = subscription.customer;

  if (!customerId) return;

  const { data: user } = await supabase
    .from('user_profiles')
    .select('id')
    .eq('stripe_customer_id', customerId)
    .single();

  if (user) {
    await supabase
      .from('user_profiles')
      .update({
        subscription: 'free',
        subscription_status: 'canceled',
        stripe_subscription_id: null,
      })
      .eq('id', user.id);
  }

  console.log(`Subscription ${subscription.id} deleted for customer ${customerId}`);
}

async function handleCheckoutSessionCompleted(session: any) {
  const invoiceId = session.metadata?.invoice_id;
  const userId = session.metadata?.user_id;
  const customerId = session.customer;

  if (customerId && userId) {
    await supabase
      .from('user_profiles')
      .update({
        stripe_customer_id: customerId,
      })
      .eq('id', userId);
  }

  if (invoiceId) {
    await supabase
      .from('invoices')
      .update({
        stripe_session_id: session.id,
      })
      .eq('id', invoiceId);
  }

  console.log(`Checkout session ${session.id} completed`);
}

export const dynamic = 'force-dynamic';
