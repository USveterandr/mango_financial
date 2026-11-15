// Mango's Cloudflare Worker.
//
// Static files (the React app in ./dist) are served by Workers Static Assets.
// Only requests under /api/ reach this script (see "run_worker_first" in
// wrangler.jsonc). It runs the AI coach proxy and Stripe checkout, so the AI
// and Stripe keys stay on the server.
//
// Secrets are set in Cloudflare: Workers & Pages > mango-financial >
// Settings > Variables and Secrets. Never put them in a VITE_ variable or in git.

import Stripe from 'stripe';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

interface RateLimiter {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  AI_LIMITER?: RateLimiter;
  API_LIMITER?: RateLimiter;

  // Supabase (server side)
  SUPABASE_URL?: string;
  VITE_SUPABASE_URL?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;

  // AI
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  OPENROUTER_API_KEY?: string;
  OPENROUTER_MODEL?: string;

  // Stripe
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  STRIPE_PRICE_SOLO?: string;
  STRIPE_PRICE_FAMILY?: string;
  STRIPE_PRICE_STARTUP?: string;
  STRIPE_PRICE_ENTERPRISE?: string;
  // Optional: the Stripe coupon for adding a card. Defaults to CARD_COUPON_ID.
  STRIPE_COUPON_CARD?: string;

  // App
  BASE_URL?: string;
}

// gemini-2.0-flash was shut down by Google on June 1, 2026. Override with GEMINI_MODEL.
const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
// Taken from OpenRouter's public model list on Nov 12, 2026. Override with OPENROUTER_MODEL.
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-omni-1.2-flash';

// Free trial lengths shown on Mango's pricing page (src/config/plans.ts).
// Every plan starts with a 7-day free trial; no card is needed to start one.
const TRIAL_DAYS = 7;
// People who add a card (at checkout or any time in the trial) get 30% off
// their first 3 paid months. The coupon is made in Stripe on first use.
const CARD_COUPON_ID = 'mango_card_30_3mo';
const CARD_COUPON = {
  percent_off: 30,
  duration: 'repeating' as const,
  duration_in_months: 3,
  name: '30% off 3 months for adding a card',
};

const MAX_PROMPT_CHARS = 20_000;
const MAX_IMAGE_BASE64_CHARS = 8_000_000; // about 6 MB of image or PDF

// ---------- helpers ----------

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

function supabaseFor(env: Env): SupabaseClient | null {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL || '';
  const key = env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Reads "Authorization: Bearer <Supabase access token>" and returns the signed-in
// user's id, or null. The browser never chooses whose account is used.
async function userIdFrom(request: Request, db: SupabaseClient | null): Promise<string | null> {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !db) return null;
  const { data, error } = await db.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

async function allowed(limiter: RateLimiter | undefined, key: string): Promise<boolean> {
  if (!limiter) return true;
  try {
    const { success } = await limiter.limit({ key });
    return success;
  } catch {
    return true;
  }
}

function priceIds(env: Env): Record<string, string> {
  return {
    solo: env.STRIPE_PRICE_SOLO || '',
    family: env.STRIPE_PRICE_FAMILY || '',
    startup: env.STRIPE_PRICE_STARTUP || '',
    enterprise: env.STRIPE_PRICE_ENTERPRISE || '',
  };
}

function stripeFor(env: Env): Stripe | null {
  if (!env.STRIPE_SECRET_KEY) return null;
  return new Stripe(env.STRIPE_SECRET_KEY, { httpClient: Stripe.createFetchHttpClient() });
}

function baseUrl(env: Env, request: Request): string {
  return (env.BASE_URL || new URL(request.url).origin).replace(/\/+$/, '');
}

async function readJson(request: Request): Promise<any> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// ---------- AI ----------

// Says why Gemini refused, in plain words, without passing on Google's own text.
function geminiErrorMessage(status: number, data: any): string {
  const reason = `${data?.error?.status || ''} ${JSON.stringify(data?.error?.details || '')}`;
  if (/API_KEY_INVALID|API key not valid/i.test(reason + (data?.error?.message || ''))) {
    return 'Google rejected the AI key. Check GEMINI_API_KEY.';
  }
  if (status === 403) return "Google refused the AI key. Its Google Cloud project may have billing turned off or the API disabled.";
  if (status === 429) return "The AI key's free quota is used up for now. Try again later.";
  if (status === 404) return 'The AI model was not found.';
  if (status === 400) return 'Google could not read this request.';
  return 'The AI service did not answer. Please try again.';
}

async function handleGemini(request: Request, env: Env, userId: string): Promise<Response> {
  if (!env.GEMINI_API_KEY) return json({ error: 'The AI coach is not set up yet.' }, 503);
  if (!(await allowed(env.AI_LIMITER, userId))) {
    return json({ error: 'Too many AI requests. Please try again in a minute.' }, 429);
  }

  const body = await readJson(request);
  const prompt = typeof body?.prompt === 'string' ? body.prompt : '';
  const systemPrompt = typeof body?.systemPrompt === 'string' ? body.systemPrompt : '';
  const multimodal = body?.multimodal;
  if (!prompt) return json({ error: 'prompt is required' }, 400);
  if (prompt.length + systemPrompt.length > MAX_PROMPT_CHARS) return json({ error: 'The request is too long.' }, 413);

  const parts: any[] = [];
  if (multimodal) {
    const data = typeof multimodal.data === 'string' ? multimodal.data : '';
    const mimeType = typeof multimodal.mimeType === 'string' ? multimodal.mimeType : '';
    if (!data || !/^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/.test(mimeType)) {
      return json({ error: 'Only JPEG, PNG, WebP, HEIC images or PDF files are supported.' }, 400);
    }
    if (data.length > MAX_IMAGE_BASE64_CHARS) return json({ error: 'The image is too large.' }, 413);
    parts.push({ inlineData: { mimeType, data } });
  }
  parts.push({ text: prompt });

  const model = env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
      }),
    },
  );

  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    console.error('Gemini error', upstream.status, data?.error?.status, data?.error?.message);
    return json({ error: geminiErrorMessage(upstream.status, data), aiStatus: upstream.status }, 502);
  }
  const text = (data?.candidates?.[0]?.content?.parts || [])
    .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
    .join('');
  return json({ text });
}

async function handleOpenRouter(request: Request, env: Env, userId: string): Promise<Response> {
  if (!env.OPENROUTER_API_KEY) return json({ error: 'The backup AI service is not set up yet.' }, 503);
  if (!(await allowed(env.AI_LIMITER, userId))) {
    return json({ error: 'Too many AI requests. Please try again in a minute.' }, 429);
  }

  const body = await readJson(request);
  const prompt = typeof body?.prompt === 'string' ? body.prompt : '';
  const systemPrompt = typeof body?.systemPrompt === 'string' ? body.systemPrompt : '';
  if (!prompt) return json({ error: 'prompt is required' }, 400);
  if (prompt.length + systemPrompt.length > MAX_PROMPT_CHARS) return json({ error: 'The request is too long.' }, 413);

  const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': baseUrl(env, request),
      'X-Title': 'Mango',
    },
    body: JSON.stringify({
      model: env.OPENROUTER_MODEL || DEFAULT_OPENROUTER_MODEL,
      messages: [
        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
        { role: 'user', content: prompt },
      ],
      max_tokens: 1000,
    }),
  });

  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok || data?.error) {
    console.error('OpenRouter error', upstream.status, data?.error?.message);
    return json({ error: 'The AI service did not answer. Please try again.' }, 502);
  }
  return json({ text: data?.choices?.[0]?.message?.content || '' });
}

// ---------- Stripe ----------

// Tags Mango's subscription checkouts in the Stripe Dashboard so this flow can
// be told apart from any other (API version 2026-03-25.dahlia and later).
const CHECKOUT_INTEGRATION_ID = 'mango_subscription_checkout_qmvtrzkp';

// A user who already pays (or is in a free trial) manages the plan in the
// Stripe customer portal instead of starting a second subscription.
const LIVE_STATUSES = new Set(['active', 'trialing', 'past_due']);

// 'test' or 'live' from the key's prefix (sk_test_, rk_live_ ...), never the key itself.
function stripeMode(env: Env): 'test' | 'live' | null {
  const key = env.STRIPE_SECRET_KEY || '';
  if (/^(sk|rk)_test_/.test(key)) return 'test';
  if (/^(sk|rk)_live_/.test(key)) return 'live';
  return null;
}

let cardCouponReady: string | null = null;

// Returns the card-discount coupon id, making the coupon in Stripe if it
// isn't there yet (needs Coupons: Write on the restricted key).
async function cardCoupon(stripe: Stripe, env: Env): Promise<string> {
  const id = env.STRIPE_COUPON_CARD || CARD_COUPON_ID;
  if (cardCouponReady === id) return id;
  try {
    await stripe.coupons.retrieve(id);
  } catch (err: any) {
    if (err?.code !== 'resource_missing') throw err;
    await stripe.coupons.create({ id, ...CARD_COUPON });
  }
  cardCouponReady = id;
  return id;
}

async function handleCheckout(request: Request, env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);

  const body = await readJson(request);
  const planId = typeof body?.planId === 'string' ? body.planId : '';
  const withCard = body?.withCard === true;
  const priceId = priceIds(env)[planId];
  if (!priceId) return json({ error: 'That plan is not available yet.' }, 400);

  const { data: rows, error } = await db
    .from('user_profiles')
    .select('stripe_customer_id, stripe_subscription_id, subscription_status')
    .eq('id', userId);
  if (error) {
    console.error('Profile lookup failed', error.message);
    return json({ error: 'Could not start checkout. Please try again.' }, 500);
  }
  const row = rows?.[0];
  if (row?.stripe_subscription_id && LIVE_STATUSES.has(row.subscription_status || '')) {
    return json(
      { error: 'You already have a subscription. Use Manage subscription to change your plan.', manage: true },
      409,
    );
  }

  let customerId: string | undefined = row?.stripe_customer_id || undefined;
  // The trial and the card discount are for a first subscription only.
  let firstSubscription = true;
  if (customerId) {
    const past = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 1 });
    firstSubscription = past.data.length === 0;
  } else {
    const customer = await stripe.customers.create({ metadata: { userId } });
    customerId = customer.id;
    await db
      .from('user_profiles')
      .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
      .eq('id', userId);
  }

  let discounts: { coupon: string }[] | undefined;
  if (withCard && firstSubscription) {
    try {
      discounts = [{ coupon: await cardCoupon(stripe, env) }];
    } catch (err: any) {
      console.error('Card discount coupon unavailable', err?.message);
      return json({ error: 'The card discount is not available right now. Please try again later.' }, 503);
    }
  }

  const base = baseUrl(env, request);
  // No payment_method_types: Stripe shows the methods turned on in the Dashboard.
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    // A trial with no card skips the card form; everything else collects one.
    payment_method_collection: firstSubscription && !withCard ? 'if_required' : 'always',
    ...(discounts ? { discounts } : {}),
    success_url: `${base}/?checkout=success&plan=${encodeURIComponent(planId)}`,
    cancel_url: `${base}/?checkout=cancel`,
    client_reference_id: userId,
    metadata: { userId, planId },
    integration_identifier: CHECKOUT_INTEGRATION_ID,
    subscription_data: {
      metadata: { userId, planId },
      ...(firstSubscription
        ? {
            trial_period_days: TRIAL_DAYS,
            // No card by the end of the trial: the subscription ends and the
            // webhook moves them back to the free plan. Nothing is charged.
            trial_settings: { end_behavior: { missing_payment_method: 'cancel' as const } },
          }
        : {}),
    },
  });

  return json({ url: session.url, sessionId: session.id });
}

// When a card is added during a trial (in the customer portal), the trial
// gets the card discount, once.
async function discountTrialsForCard(stripe: Stripe, env: Env, customerId: string): Promise<void> {
  const trials = await stripe.subscriptions.list({ customer: customerId, status: 'trialing', limit: 10 });
  for (const sub of trials.data) {
    const hasDiscount = (sub.discounts || []).length > 0;
    if (hasDiscount) continue;
    await stripe.subscriptions.update(sub.id, { discounts: [{ coupon: await cardCoupon(stripe, env) }] });
  }
}

async function handlePortal(request: Request, env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);

  const body = await readJson(request);
  const addCard = body?.addCard === true;
  const { data: rows } = await db.from('user_profiles').select('stripe_customer_id').eq('id', userId);
  const customerId = rows?.[0]?.stripe_customer_id;
  if (!customerId) return json({ error: 'No subscription found for this account.' }, 400);

  const returnUrl = `${baseUrl(env, request)}/`;
  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: returnUrl,
    // "Add a card" opens the portal straight on the card form.
    ...(addCard
      ? {
          flow_data: {
            type: 'payment_method_update' as const,
            after_completion: { type: 'redirect' as const, redirect: { return_url: `${returnUrl}?card=added` } },
          },
        }
      : {}),
  });
  return json({ url: session.url });
}

function planForPrice(env: Env, priceId: string | undefined): string | null {
  if (!priceId) return null;
  for (const [plan, id] of Object.entries(priceIds(env))) {
    if (id && id === priceId) return plan;
  }
  return null;
}

function idOf(value: string | { id: string } | null | undefined): string | undefined {
  if (!value) return undefined;
  return typeof value === 'string' ? value : value.id;
}

// Finds the Mango user who owns a Stripe customer. The customer id saved at
// checkout is the link; the user id in metadata is only a fallback.
async function profileForCustomer(
  db: SupabaseClient,
  customerId: string | undefined,
  fallbackUserId?: string | null,
): Promise<string | null> {
  if (customerId) {
    const { data } = await db.from('user_profiles').select('id').eq('stripe_customer_id', customerId);
    if (data?.[0]?.id) return data[0].id;
  }
  return fallbackUserId || null;
}

// Reads the subscription fresh from Stripe and saves its state, so events that
// arrive late or out of order can't leave an old status behind.
async function syncSubscription(
  stripe: Stripe,
  env: Env,
  db: SupabaseClient,
  subscriptionId: string,
  fallbackUserId?: string | null,
): Promise<void> {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const customerId = idOf(subscription.customer);
  const profileId = await profileForCustomer(db, customerId, fallbackUserId ?? subscription.metadata?.userId);
  if (!profileId) {
    console.warn('No Mango profile for Stripe customer', customerId);
    return;
  }

  const status = subscription.status;
  const ended = status === 'canceled' || status === 'incomplete_expired';
  const update: Record<string, unknown> = {
    subscription_status: status,
    stripe_customer_id: customerId,
    stripe_subscription_id: ended ? null : subscription.id,
    updated_at: new Date().toISOString(),
  };
  if (status === 'active' || status === 'trialing') {
    const plan = planForPrice(env, subscription.items.data[0]?.price?.id);
    if (plan) update.subscription = plan;
  } else if (ended || status === 'unpaid') {
    update.subscription = 'free';
  }
  // past_due and incomplete keep the current plan while Stripe retries the card.
  const { error } = await db.from('user_profiles').update(update).eq('id', profileId);
  if (error) throw new Error(`Profile update failed: ${error.message}`);
}

function subscriptionOfInvoice(invoice: any): string | undefined {
  // Newer API versions move the subscription under parent.subscription_details.
  return idOf(invoice?.parent?.subscription_details?.subscription) || idOf(invoice?.subscription);
}

async function handleWebhook(request: Request, env: Env, db: SupabaseClient | null): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) return new Response('Stripe is not configured', { status: 503 });
  if (!db) return new Response('Database is not configured', { status: 503 });

  const signature = request.headers.get('stripe-signature') || '';
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch (err: any) {
    console.error('Webhook signature check failed', err?.message);
    return new Response('Invalid signature', { status: 400 });
  }

  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object as Stripe.Checkout.Session;
        const subscriptionId = idOf(session.subscription as any);
        if (session.mode === 'subscription' && subscriptionId) {
          await syncSubscription(stripe, env, db, subscriptionId, session.client_reference_id || session.metadata?.userId);
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
      case 'customer.subscription.paused':
      case 'customer.subscription.resumed': {
        const subscription = event.data.object as Stripe.Subscription;
        await syncSubscription(stripe, env, db, subscription.id);
        break;
      }

      case 'invoice.paid':
      case 'invoice.payment_failed': {
        const subscriptionId = subscriptionOfInvoice(event.data.object);
        if (subscriptionId) await syncSubscription(stripe, env, db, subscriptionId);
        break;
      }

      case 'payment_method.attached': {
        const pm = event.data.object as Stripe.PaymentMethod;
        const customerId = idOf(pm.customer as any);
        if (customerId) await discountTrialsForCard(stripe, env, customerId);
        break;
      }

      // Money at risk: logged so they show in Cloudflare's logs. Disputes and
      // fraud warnings are answered in the Stripe Dashboard.
      case 'charge.dispute.created':
      case 'charge.refunded':
      case 'radar.early_fraud_warning.created': {
        const obj = event.data.object as { id: string; customer?: unknown; charge?: unknown };
        console.warn('Stripe risk event', event.type, obj.id, idOf(obj.charge as any) || '', idOf(obj.customer as any) || '');
        break;
      }
    }
  } catch (err: any) {
    // A 500 makes Stripe retry the event later.
    console.error('Webhook handling failed', event.type, event.id, err?.message);
    return new Response('Webhook handling failed', { status: 500 });
  }

  return json({ received: true });
}

// ---------- account data ----------

// Every table that holds a signed-in user's rows, children before parents so a
// delete never trips a foreign key. invoice_items and invoice_reminders go with
// their invoices (ON DELETE CASCADE) and are exported through them.
const USER_TABLES = [
  'payments',
  'invoices',
  'recurring_invoices',
  'clients',
  'invoice_sequences',
  'company_info',
  'employees',
  'documents',
  'device_tokens',
  'scheduled_notifications',
  'goals',
  'categories',
  'transactions',
] as const;

// Storage buckets where each user's files live under a folder named for their id.
const USER_BUCKETS = ['avatars', 'business-assets'] as const;

async function allRows(db: SupabaseClient, table: string, column: string, value: string | string[]): Promise<any[]> {
  const rows: any[] = [];
  const pageSize = 1000;
  for (let from = 0; ; from += pageSize) {
    let query = db.from(table).select('*');
    query = Array.isArray(value) ? query.in(column, value) : query.eq(column, value);
    const { data, error } = await query.range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
  }
}

async function userFiles(db: SupabaseClient, userId: string): Promise<{ bucket: string; path: string }[]> {
  const files: { bucket: string; path: string }[] = [];
  for (const bucket of USER_BUCKETS) {
    const folders = [userId];
    while (folders.length) {
      const folder = folders.pop()!;
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await db.storage.from(bucket).list(folder, { limit: 1000, offset });
        if (error) throw new Error(`${bucket}: ${error.message}`);
        for (const item of data || []) {
          const path = `${folder}/${item.name}`;
          // Folders come back without an id.
          if (item.id) files.push({ bucket, path });
          else folders.push(path);
        }
        if (!data || data.length < 1000) break;
      }
    }
  }
  return files;
}

// Everything Mango holds for this user, as one JSON file.
async function handleExport(env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  const { data: authData } = await db.auth.admin.getUserById(userId);
  const tables: Record<string, any[]> = {};
  tables.user_profiles = await allRows(db, 'user_profiles', 'id', userId);
  for (const table of USER_TABLES) tables[table] = await allRows(db, table, 'user_id', userId);
  const invoiceIds = tables.invoices.map((row) => row.id);
  tables.invoice_items = invoiceIds.length ? await allRows(db, 'invoice_items', 'invoice_id', invoiceIds) : [];
  tables.invoice_reminders = invoiceIds.length ? await allRows(db, 'invoice_reminders', 'invoice_id', invoiceIds) : [];

  const files = (await userFiles(db, userId)).map(({ bucket, path }) => ({
    bucket,
    path,
    url: db.storage.from(bucket).getPublicUrl(path).data.publicUrl,
  }));

  const body = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      app: 'Mango',
      account: {
        id: userId,
        email: authData?.user?.email || null,
        createdAt: authData?.user?.created_at || null,
      },
      data: tables,
      files,
    },
    null,
    2
  );
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="mango-data-${new Date().toISOString().slice(0, 10)}.json"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

// Deletes the account for good: cancels any Stripe subscription first, so nobody
// is billed for an account that no longer exists, then removes the user's rows,
// files and sign-in.
async function handleDeleteAccount(request: Request, env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  const body = await readJson(request);
  if (body?.confirm !== 'DELETE') return json({ error: 'Please confirm that you want to delete your account.' }, 400);

  const { data: profile, error: profileError } = await db
    .from('user_profiles')
    .select('stripe_customer_id')
    .eq('id', userId)
    .maybeSingle();
  if (profileError) return json({ error: 'Could not read your account. Nothing was deleted.' }, 500);

  const customerId = profile?.stripe_customer_id as string | undefined;
  if (customerId) {
    const stripe = stripeFor(env);
    if (!stripe) return json({ error: 'Billing is not set up on the server, so your subscription could not be cancelled. Nothing was deleted.' }, 503);
    try {
      const subscriptions = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 100 });
      for (const sub of subscriptions.data) {
        if (sub.status !== 'canceled' && sub.status !== 'incomplete_expired') {
          await stripe.subscriptions.cancel(sub.id);
        }
      }
    } catch (err: any) {
      if (err?.code !== 'resource_missing') {
        console.error('Delete account: Stripe cancel failed', err?.message);
        return json({ error: 'Your subscription could not be cancelled, so nothing was deleted. Please try again.' }, 502);
      }
    }
  }

  try {
    const files = await userFiles(db, userId);
    for (const bucket of USER_BUCKETS) {
      const paths = files.filter((f) => f.bucket === bucket).map((f) => f.path);
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await db.storage.from(bucket).remove(paths.slice(i, i + 100));
        if (error) throw new Error(`${bucket}: ${error.message}`);
      }
    }
    for (const table of USER_TABLES) {
      const { error } = await db.from(table).delete().eq('user_id', userId);
      if (error) throw new Error(`${table}: ${error.message}`);
    }
    const { error: profileDelete } = await db.from('user_profiles').delete().eq('id', userId);
    if (profileDelete) throw new Error(`user_profiles: ${profileDelete.message}`);
    const { error: authDelete } = await db.auth.admin.deleteUser(userId);
    if (authDelete) throw new Error(`auth: ${authDelete.message}`);
  } catch (err: any) {
    console.error('Delete account failed part way', userId, err?.message);
    return json({ error: 'Some of your data could not be deleted. Please try again, or email isaac@isaac-trinidad.com.' }, 500);
  }

  return json({ deleted: true });
}

// ---------- router ----------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (!path.startsWith('/api/')) return env.ASSETS.fetch(request);

    try {
      if (path === '/api/health' && request.method === 'GET') {
        return json({
          ok: true,
          database: Boolean((env.SUPABASE_URL || env.VITE_SUPABASE_URL) && env.SUPABASE_SERVICE_ROLE_KEY),
          gemini: Boolean(env.GEMINI_API_KEY),
          openrouter: Boolean(env.OPENROUTER_API_KEY),
          stripe: Boolean(env.STRIPE_SECRET_KEY),
          stripeMode: stripeMode(env),
          stripeWebhook: Boolean(env.STRIPE_WEBHOOK_SECRET),
          plans: Object.entries(priceIds(env))
            .filter(([, id]) => Boolean(id))
            .map(([plan]) => plan),
        });
      }

      const db = supabaseFor(env);

      // Stripe calls this one, signed with STRIPE_WEBHOOK_SECRET; no user token.
      if (path === '/api/stripe/webhook' && request.method === 'POST') {
        return await handleWebhook(request, env, db);
      }

      if (request.method !== 'POST') return json({ error: 'Not found' }, 404);

      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (!(await allowed(env.API_LIMITER, ip))) {
        return json({ error: 'Too many requests. Please try again in a minute.' }, 429);
      }

      if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
      const userId = await userIdFrom(request, db);
      if (!userId) return json({ error: 'Please sign in again.' }, 401);

      switch (path) {
        case '/api/ai/generate':
          return await handleGemini(request, env, userId);
        case '/api/ai/openrouter':
          return await handleOpenRouter(request, env, userId);
        case '/api/create-checkout-session':
          return await handleCheckout(request, env, db, userId);
        case '/api/create-portal-session':
          return await handlePortal(request, env, db, userId);
        case '/api/account/export':
          return await handleExport(env, db, userId);
        case '/api/account/delete':
          return await handleDeleteAccount(request, env, db, userId);
        default:
          return json({ error: 'Not found' }, 404);
      }
    } catch (err: any) {
      console.error('Unhandled API error', path, err?.message);
      return json({ error: 'Something went wrong. Please try again.' }, 500);
    }
  },
};
