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
  // Annual prices (30% off the 12-month total, already baked into the price).
  // Env override; when unset the hardcoded created Price IDs below are used.
  STRIPE_PRICE_SOLO_ANNUAL?: string;
  STRIPE_PRICE_FAMILY_ANNUAL?: string;
  STRIPE_PRICE_STARTUP_ANNUAL?: string;
  STRIPE_PRICE_ENTERPRISE_ANNUAL?: string;
  // 30% off the first bill, applied when the customer adds a card at checkout.
  STRIPE_COUPON_CARD30?: string;
  // MANGO12: 100% off any plan for 12 months, once per new subscriber.
  STRIPE_COUPON_MANGO12?: string;
  // MANGO5 / MANGO3: same offer for 5 or 3 months, first 99 people each
  // (Stripe enforces the 99 via the coupon's max_redemptions).
  STRIPE_COUPON_MANGO5?: string;
  STRIPE_COUPON_MANGO3?: string;

  // Trial-end emails (Resend). RESEND_API_KEY is a secret set in the
  // Cloudflare dashboard; RESEND_FROM is the sender shown on the emails.
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;

  // App
  BASE_URL?: string;

  // Google Play Billing (Android)
  GOOGLE_PLAY_SERVICE_ACCOUNT_JSON?: string;
  GOOGLE_PLAY_PACKAGE_NAME?: string;

  // Founding-offer launch override (ISO 8601 timestamp). When set, it wins
  // over FOUNDING_OFFER_START_ISO below. See the offer-schedule section.
  FOUNDING_OFFER_START?: string;

  // Offer-schedule overrides (ISO 8601 timestamps). When set, each wins
  // over its constant below. See the offer-schedule section.
  FOUNDING_OFFER_END?: string;
  MANGO12_PAUSE_START?: string;
  MANGO12_START?: string;

  // Apple in-app purchases (RevenueCat). REVENUECAT_SECRET_KEY is RevenueCat's
  // secret API key (sk_...), used to read a user's App Store subscription.
  // REVENUECAT_WEBHOOK_SECRET is the Authorization value set on the
  // RevenueCat webhook. Both are secrets in the Cloudflare dashboard.
  REVENUECAT_SECRET_KEY?: string;
  REVENUECAT_WEBHOOK_SECRET?: string;
}

// gemini-2.0-flash was shut down by Google on June 1, 2026. Override with GEMINI_MODEL.
const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash';
// Taken from OpenRouter's public model list on Nov 12, 2026. Override with OPENROUTER_MODEL.
const DEFAULT_OPENROUTER_MODEL = 'google/gemini-omni-1.2-flash';

// Free trial lengths shown on Mango's pricing page (src/config/plans.ts).
// Every plan gets the same 7-day trial.
const TRIAL_DAYS: Record<string, number> = { solo: 7, family: 7, startup: 7, enterprise: 7 };

// ---------- offer schedule (Isaac, Nov 18, 2026) ----------
// Founding offer (MANGO5 / MANGO3): 100% off any plan for 5 or 3 months,
// first 99 people each (Stripe enforces the 99 via each coupon's
// max_redemptions). Live from launch (Nov 18, 2026) through the end of
// Dec 6, 2026 — the first 18 days starting tomorrow (Nov 19 – Dec 6).
// The 24-hour window is PER USER: it starts when a new user signs up for
// the 7-day free trial, and that user has 24 hours from THEIR trial start
// to claim MANGO5 / MANGO3. A user is eligible only if BOTH their
// personal 24 hours have not passed AND the date is on or before Dec 6.
// (Edge case: a user who signs up late on Dec 6 gets less than 24 hours
// — the Dec 6 hard end wins over their personal clock.)
// MANGO12 (100% off any plan for 12 months, once per new subscriber):
// available uncapped on launch day (Nov 18), PAUSED Nov 19 – Dec 6 (the
// founding offer is the offer then), and active from Dec 7 with a REAL
// cap of 100 redemptions, enforced in the worker from Stripe's
// times_redeemed. The existing coupon's max_redemptions cannot be
// changed after creation, so the worker check is the enforcement —
// checkout rejects MANGO12 once 100 people have signed up with it.
// All boundaries are midnight America/Puerto_Rico (AST, UTC-4), written
// as UTC ISO timestamps so the phases are easy to adjust. Env overrides:
// set FOUNDING_OFFER_END, MANGO12_PAUSE_START or MANGO12_START in the
// Cloudflare dashboard to an ISO timestamp; when set, it wins over the
// constant below, so the schedule can move without a code change.
const FOUNDING_OFFER_START_ISO: string | null = '2026-11-18T14:00:00Z';
const FOUNDING_OFFER_END_ISO = '2026-12-07T04:00:00Z'; // end of Dec 6 AST
const MANGO12_PAUSE_START_ISO = '2026-11-19T04:00:00Z'; // start of Nov 19 AST
const MANGO12_START_ISO = '2026-12-07T04:00:00Z'; // start of Dec 7 AST
const MANGO12_CAP = 100;
const FOUNDING_OFFER_HOURS = 24;

// The launch timestamp in ms since epoch, or null when the offer has not
// launched yet.
function foundingOfferStartMs(env: Env): number | null {
  const raw = env.FOUNDING_OFFER_START || FOUNDING_OFFER_START_ISO;
  if (!raw) return null;
  const start = Date.parse(raw);
  return Number.isNaN(start) ? null : start;
}

// Whether the founding offer has launched (the launch moment has passed).
// MANGO5 / MANGO3 are only usable once the offer is live.
function foundingOfferLaunched(env: Env): boolean {
  const start = foundingOfferStartMs(env);
  return start !== null && Date.now() >= start;
}

// The founding-offer end in ms since epoch (end of Dec 6 AST).
function foundingOfferEndMs(env: Env): number {
  const raw = env.FOUNDING_OFFER_END || FOUNDING_OFFER_END_ISO;
  const end = Date.parse(raw);
  return Number.isNaN(end) ? Date.parse(FOUNDING_OFFER_END_ISO) : end;
}

// Whether the founding offer is live right now: launched AND before the
// Dec 6 hard end. MANGO5 / MANGO3 are only usable while this is true.
function foundingOfferActive(env: Env): boolean {
  const start = foundingOfferStartMs(env);
  return start !== null && Date.now() >= start && Date.now() < foundingOfferEndMs(env);
}

// MANGO12's pause start (start of Nov 19 AST) and start (start of Dec 7
// AST) in ms since epoch.
function mango12PauseStartMs(env: Env): number {
  const raw = env.MANGO12_PAUSE_START || MANGO12_PAUSE_START_ISO;
  const start = Date.parse(raw);
  return Number.isNaN(start) ? Date.parse(MANGO12_PAUSE_START_ISO) : start;
}

function mango12StartMs(env: Env): number {
  const raw = env.MANGO12_START || MANGO12_START_ISO;
  const start = Date.parse(raw);
  return Number.isNaN(start) ? Date.parse(MANGO12_START_ISO) : start;
}

// MANGO12's phase: 'available' on launch day (Nov 18, uncapped),
// 'paused' Nov 19 – Dec 6, 'active' from Dec 7 (capped at 100).
function mango12Phase(env: Env): 'available' | 'paused' | 'active' {
  const now = Date.now();
  if (now < mango12PauseStartMs(env)) return 'available';
  if (now < mango12StartMs(env)) return 'paused';
  return 'active';
}

// How many times a Stripe coupon has actually been redeemed
// (times_redeemed — the real number, never invented), or null when the
// coupon isn't configured or the lookup fails. Used for the MANGO12
// 100-cap check and the live counters in the status endpoint.
async function couponClaimed(stripe: Stripe | null, couponId: string | undefined): Promise<number | null> {
  if (!couponId || !stripe) return null;
  try {
    const coupon = await stripe.coupons.retrieve(couponId);
    return typeof coupon.times_redeemed === 'number' ? coupon.times_redeemed : null;
  } catch (err: any) {
    console.error('Coupon lookup failed', couponId, err?.message);
    return null;
  }
}

// A user's trial start in ms since epoch, read fresh from Stripe (no extra
// column needed). Uses the current subscription id on their profile, or
// falls back to their most recent subscription. Null when the user has no
// subscription or that subscription never trialed — i.e. their founding
// offer clock has not started yet.
async function userTrialStartMs(
  stripe: Stripe,
  db: SupabaseClient,
  userId: string,
): Promise<number | null> {
  const { data: rows } = await db
    .from('user_profiles')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('id', userId);
  const row = rows?.[0];
  if (row?.stripe_subscription_id) {
    try {
      const s = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
      if (s.trial_start) return s.trial_start * 1000;
    } catch {
      // fall through to the customer list
    }
  }
  if (row?.stripe_customer_id) {
    try {
      const list = await stripe.subscriptions.list({ customer: row.stripe_customer_id, limit: 1 });
      const s = list.data[0];
      if (s?.trial_start) return s.trial_start * 1000;
    } catch {
      // ignore — no trial start found
    }
  }
  return null;
}

// A user's personal founding-offer deadline: their trial start + 24 hours,
// or null when their clock has not started yet.
async function personalFoundingOfferEndsAt(
  stripe: Stripe,
  db: SupabaseClient,
  userId: string,
): Promise<number | null> {
  const trialStartMs = await userTrialStartMs(stripe, db, userId);
  if (trialStartMs === null) return null;
  return trialStartMs + FOUNDING_OFFER_HOURS * 3600 * 1000;
}

const MAX_PROMPT_CHARS = 20_000;
const MAX_IMAGE_BASE64_CHARS = 8_000_000; // about 6 MB of image or PDF

// ---------- helpers ----------

const ALLOWED_ORIGINS = new Set([
  'https://localhost',
  'http://localhost',
  'capacitor://localhost',
  'https://mango.isaac-trinidad.work',
  'https://mango-financial.isaactrinidadllc.workers.dev',
]);

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(), geolocation=()',
};

function corsHeadersFor(request: Request): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  if (!ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Vary': 'Origin',
  };
}

function withHeaders(response: Response, request: Request, includeCors: boolean): Response {
  const next = new Response(response.body, response);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    next.headers.set(k, v);
  }
  if (includeCors) {
    for (const [k, v] of Object.entries(corsHeadersFor(request))) {
      next.headers.set(k, v);
    }
  }
  return next;
}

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
// user, or null. The browser never chooses whose account is used.
async function userFrom(request: Request, db: SupabaseClient | null): Promise<{ id: string; email?: string } | null> {
  const header = request.headers.get('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token || !db) return null;
  const { data, error } = await db.auth.getUser(token);
  return error || !data.user ? null : { id: data.user.id, email: data.user.email };
}

// Isaac's own accounts get Enterprise Edge free, forever, with nothing charged.
// Matched by the email on the Supabase account. Runs on every authenticated
// /api call; normal users never touch the database here.
const COMPED_EMAILS = new Set(['isaactrinidadllc@gmail.com', 'isaactrinidad1@gmail.com']);

async function ensureCompedPlan(db: SupabaseClient, userId: string, email: string | undefined): Promise<boolean> {
  if (!email || !COMPED_EMAILS.has(email.toLowerCase())) return false;
  const { data } = await db.from('user_profiles').select('subscription').eq('id', userId);
  if (data?.[0]?.subscription === 'enterprise') return true;
  await db
    .from('user_profiles')
    .update({ subscription: 'enterprise', subscription_status: 'active', updated_at: new Date().toISOString() })
    .eq('id', userId);
  return true;
}

// ---------- referrals ----------
// Every user gets a referral code, derived from their Supabase user id so no
// extra column is needed: "MANGO-" + base64url of the 16 UUID bytes (22 chars).
// The same encode lives in src/lib/referral.ts for the app to display it.
function referralCodeFor(userId: string): string | null {
  const hex = userId.replace(/-/g, '');
  if (!/^[0-9a-f]{32}$/i.test(hex)) return null;
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return `MANGO-${btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

function userIdFromReferralCode(code: string): string | null {
  const match = /^MANGO-([A-Za-z0-9_-]{22})$/.exec(code.trim());
  if (!match) return null;
  try {
    const bin = atob(match[1].replace(/-/g, '+').replace(/_/g, '/'));
    if (bin.length !== 16) return null;
    const hex = [...bin].map((c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  } catch {
    return null;
  }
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

// Annual prices, created Nov 18, 2026 on the live "Mango Budget Tracker"
// account: 30% off the 12-month total, already baked into the price
// (Solo $83.75, Family $142.55, Startup $251.75, Enterprise $671.75 per year).
// Env override wins when set; otherwise the created Price IDs below are the
// fallback, so no Cloudflare dashboard action is needed. These are Price IDs
// (public identifiers), not secrets.
const ANNUAL_PRICE_IDS: Record<string, string> = {
  solo: 'price_1Ud8zqAcLZep0bRk9BLNTk9D',
  family: 'price_1Ud8zqAcLZep0bRkglARtcc2',
  startup: 'price_1Ud8zrAcLZep0bRk20oryQVY',
  enterprise: 'price_1Ud8zsAcLZep0bRkGwZgu7a0',
};

function annualPriceIds(env: Env): Record<string, string> {
  return {
    solo: env.STRIPE_PRICE_SOLO_ANNUAL || ANNUAL_PRICE_IDS.solo,
    family: env.STRIPE_PRICE_FAMILY_ANNUAL || ANNUAL_PRICE_IDS.family,
    startup: env.STRIPE_PRICE_STARTUP_ANNUAL || ANNUAL_PRICE_IDS.startup,
    enterprise: env.STRIPE_PRICE_ENTERPRISE_ANNUAL || ANNUAL_PRICE_IDS.enterprise,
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

interface AiRequestPayload {
  prompt: string;
  systemPrompt: string;
  multimodal?: { data: string; mimeType: string };
  scan?: boolean;
}

function parseAiPayload(body: any): { payload?: AiRequestPayload; error?: Response } {
  const prompt = typeof body?.prompt === 'string' ? body.prompt : '';
  const systemPrompt = typeof body?.systemPrompt === 'string' ? body.systemPrompt : '';
  const scan = body?.scan === true;
  if (!prompt) return { error: json({ error: 'prompt is required' }, 400) };
  if (prompt.length + systemPrompt.length > MAX_PROMPT_CHARS) {
    return { error: json({ error: 'The request is too long.' }, 413) };
  }

  let multimodal: { data: string; mimeType: string } | undefined;
  if (body?.multimodal) {
    const data = typeof body.multimodal.data === 'string' ? body.multimodal.data : '';
    const mimeType = typeof body.multimodal.mimeType === 'string' ? body.multimodal.mimeType : '';
    if (!data || !/^(image\/(jpeg|png|webp|heic|heif)|application\/pdf)$/.test(mimeType)) {
      return { error: json({ error: 'Only JPEG, PNG, WebP, HEIC images or PDF files are supported.' }, 400) };
    }
    if (data.length > MAX_IMAGE_BASE64_CHARS) {
      return { error: json({ error: 'The image is too large.' }, 413) };
    }
    multimodal = { data, mimeType };
  }

  return { payload: { prompt, systemPrompt, multimodal, scan } };
}

async function callOpenRouter(request: Request, env: Env, payload: AiRequestPayload): Promise<Response> {
  if (!env.OPENROUTER_API_KEY) return json({ error: 'The backup AI service is not set up yet.' }, 503);

  const { prompt, systemPrompt, multimodal, scan } = payload;
  const userContent: any = multimodal
    ? [
        { type: 'text', text: prompt },
        multimodal.mimeType === 'application/pdf'
          ? {
              type: 'file',
              file: {
                filename: 'document.pdf',
                file_data: `data:application/pdf;base64,${multimodal.data}`,
              },
            }
          : {
              type: 'image_url',
              image_url: { url: `data:${multimodal.mimeType};base64,${multimodal.data}` },
            },
      ]
    : prompt;

  const isStructured = Boolean(multimodal || scan);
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
        { role: 'user', content: userContent },
      ],
      max_tokens: isStructured ? 4096 : 1000,
      ...(multimodal ? { temperature: 0.1, response_format: { type: 'json_object' } } : {}),
    }),
  });

  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok || data?.error) {
    console.error('OpenRouter error', upstream.status, data?.error?.message);
    return json({ error: 'The AI service did not answer. Please try again.' }, 502);
  }
  const choice = data?.choices?.[0];
  const rawContent = choice?.message?.content;
  const text = Array.isArray(rawContent)
    ? rawContent.map((p: any) => (typeof p?.text === 'string' ? p.text : '')).join('')
    : typeof rawContent === 'string'
      ? rawContent
      : '';
  return json({ text, truncated: choice?.finish_reason === 'length' });
}

async function handleGemini(request: Request, env: Env, userId: string): Promise<Response> {
  if (!env.GEMINI_API_KEY && !env.OPENROUTER_API_KEY) {
    return json({ error: 'The AI coach is not set up yet.' }, 503);
  }
  if (!(await allowed(env.AI_LIMITER, userId))) {
    return json({ error: 'Too many AI requests. Please try again in a minute.' }, 429);
  }

  const parsed = parseAiPayload(await readJson(request));
  if (parsed.error || !parsed.payload) return parsed.error!;
  const payload = parsed.payload;

  // If Gemini is not configured, go straight to OpenRouter.
  if (!env.GEMINI_API_KEY) {
    return await callOpenRouter(request, env, payload);
  }

  const { prompt, systemPrompt, multimodal, scan } = payload;
  const parts: any[] = [];
  if (multimodal) {
    parts.push({ inlineData: { mimeType: multimodal.mimeType, data: multimodal.data } });
  }
  parts.push({ text: prompt });

  const model = env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  let upstream: Response;
  try {
    upstream = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
          generationConfig: multimodal
            ? { temperature: 0.1, maxOutputTokens: 4096, responseMimeType: 'application/json' }
            : scan
              ? { temperature: 0.1, maxOutputTokens: 4096 }
              : { temperature: 0.7, maxOutputTokens: 2048 },
        }),
      },
    );
  } catch (err: any) {
    console.error('Gemini fetch error', err?.message);
    if (env.OPENROUTER_API_KEY) {
      console.warn('Falling back to OpenRouter after Gemini network error');
      return await callOpenRouter(request, env, payload);
    }
    return json({ error: 'The AI service did not answer. Please try again.' }, 502);
  }

  const data: any = await upstream.json().catch(() => ({}));
  if (!upstream.ok) {
    console.error('Gemini error', upstream.status, data?.error?.status, data?.error?.message);
    const shouldFallback =
      Boolean(env.OPENROUTER_API_KEY) &&
      (upstream.status === 429 || upstream.status === 403 || upstream.status === 404 || upstream.status >= 500);
    if (shouldFallback) {
      console.warn('Falling back to OpenRouter after Gemini status', upstream.status);
      return await callOpenRouter(request, env, payload);
    }
    return json({ error: geminiErrorMessage(upstream.status, data), aiStatus: upstream.status }, 502);
  }
  const candidate = data?.candidates?.[0];
  const text = (candidate?.content?.parts || [])
    .map((p: any) => (typeof p?.text === 'string' ? p.text : ''))
    .join('');
  return json({ text, truncated: candidate?.finishReason === 'MAX_TOKENS' });
}

async function handleOpenRouter(request: Request, env: Env, userId: string): Promise<Response> {
  if (!env.OPENROUTER_API_KEY) return json({ error: 'The backup AI service is not set up yet.' }, 503);
  if (!(await allowed(env.AI_LIMITER, userId))) {
    return json({ error: 'Too many AI requests. Please try again in a minute.' }, 429);
  }

  const parsed = parseAiPayload(await readJson(request));
  if (parsed.error || !parsed.payload) return parsed.error!;
  return await callOpenRouter(request, env, parsed.payload);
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

async function handleCheckout(request: Request, env: Env, db: SupabaseClient, userId: string, isComped = false): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);

  const body = await readJson(request);
  const planId = typeof body?.planId === 'string' ? body.planId : '';
  // noCard: start the 7-day trial without collecting a card. No discount —
  // the 30% off the first bill is a one-time offer for card signups only.
  const noCard = body?.noCard === true;
  // Promo codes (MANGO12 / MANGO5 / MANGO3) are entered in the app, not in
  // Stripe Checkout: Stripe refuses a session with both discounts and
  // allow_promotion_codes, so the app applies the coupon directly. 100% off
  // any plan for 12, 5 or 3 months, once per new subscriber. Offer
  // schedule (Isaac, Nov 18): the founding offer (MANGO5 / MANGO3) runs
  // through Dec 6, 2026 — first 99 people each (Stripe enforces the 99
  // via the coupon's max_redemptions) and only within 24 hours of THAT
  // user's trial start (see personalFoundingOfferEndsAt). MANGO12 is
  // uncapped on launch day (Nov 18), paused Nov 19 – Dec 6, and from
  // Dec 7 capped at 100 redemptions (enforced below from Stripe's
  // times_redeemed).
  const promoCode = typeof body?.promoCode === 'string' ? body.promoCode.trim().toUpperCase() : '';
  const promoCoupons: Record<string, string | undefined> = {
    MANGO12: env.STRIPE_COUPON_MANGO12,
    MANGO5: env.STRIPE_COUPON_MANGO5,
    MANGO3: env.STRIPE_COUPON_MANGO3,
  };
  // Referral code from the ?ref= link the new user arrived on (localStorage).
  const referralCode = typeof body?.referralCode === 'string' ? body.referralCode.trim() : '';
  // Annual billing: the yearly price is already 30% off the 12-month total,
  // so the card30 30%-off-first-bill coupon must NOT apply to it — that
  // would discount twice. A promo code still wins when given (MANGO12 on an
  // annual price means the first year free, which is correct).
  const billingPeriod: 'monthly' | 'annual' = body?.billingPeriod === 'annual' ? 'annual' : 'monthly';
  const priceId = billingPeriod === 'annual' ? annualPriceIds(env)[planId] : priceIds(env)[planId];
  if (!priceId) return json({ error: 'That plan is not available yet.' }, 400);
  if (isComped) return json({ error: 'Your Enterprise plan is complimentary — there is nothing to pay.' }, 400);
  if (promoCode && !(promoCode in promoCoupons)) return json({ error: 'That promo code is not recognized.' }, 400);
  if (promoCode && !promoCoupons[promoCode]) return json({ error: 'That promo code is not available yet.' }, 400);
  // Offer schedule: MANGO5 / MANGO3 are only usable while the founding
  // offer is live (launched Nov 18, 2026, through Dec 6). MANGO12 is
  // uncapped on launch day (Nov 18), paused Nov 19 – Dec 6, and from
  // Dec 7 capped at 100 redemptions.
  if (promoCode === 'MANGO5' || promoCode === 'MANGO3') {
    if (!foundingOfferActive(env)) {
      return json({
        error: Date.now() >= foundingOfferEndMs(env)
          ? 'The founding offer has ended. MANGO12 (12 months free) is now available.'
          : 'The founding offer has not started yet.',
      }, 400);
    }
  }
  if (promoCode === 'MANGO12') {
    const phase = mango12Phase(env);
    if (phase === 'paused') {
      return json({ error: 'MANGO12 starts Dec 7, after the founding offer ends.' }, 400);
    }
    if (phase === 'active') {
      const claimed = await couponClaimed(stripe, env.STRIPE_COUPON_MANGO12);
      if (claimed === null) {
        return json({ error: 'Could not verify MANGO12 availability. Please try again.' }, 500);
      }
      if (claimed >= MANGO12_CAP) {
        return json({ error: 'MANGO12 has been fully claimed — 100 people signed up with it.' }, 400);
      }
    }
    // phase 'available' (launch day, Nov 18): uncapped, no check.
  }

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
  if (!customerId) {
    const customer = await stripe.customers.create({ metadata: { userId } });
    customerId = customer.id;
    await db
      .from('user_profiles')
      .update({ stripe_customer_id: customerId, updated_at: new Date().toISOString() })
      .eq('id', userId);
  }

  // Founding-offer deadline (per user): MANGO5 / MANGO3 are for new
  // subscribers within 24 hours of their trial start. A user with no
  // trial/subscription record has no clock yet — their window starts at
  // this checkout, so they are not blocked. MANGO12 is not
  // deadline-limited.
  if (promoCode === 'MANGO5' || promoCode === 'MANGO3') {
    const personalEndsAt = await personalFoundingOfferEndsAt(stripe, db, userId);
    if (personalEndsAt !== null && Date.now() > personalEndsAt) {
      const mango12Note = mango12Phase(env) === 'paused'
        ? 'MANGO12 (12 months free) starts Dec 7.'
        : 'MANGO12 (12 months free) is still available.';
      return json({ error: `This founding offer has ended for you. ${mango12Note}` }, 400);
    }
  }

  // A promo code is once per new subscriber: anyone who ever had a
  // subscription — live, canceled, or incomplete — has already used it.
  if (promoCode) {
    const prior = await stripe.subscriptions.list({ customer: customerId, limit: 1 });
    if (prior.data.length > 0) return json({ error: `${promoCode} is for new subscribers only.` }, 400);
  }

  // Referral attribution: the code decodes to the referrer's user id. A code
  // that doesn't decode, or the buyer's own code, is ignored — checkout still
  // goes through, just without a referrer attached.
  const referredByUserId = referralCode ? userIdFromReferralCode(referralCode) : null;
  const referredBy = referredByUserId && referredByUserId !== userId ? { referredByUserId, referredByCode: referralCode } : null;

  const base = baseUrl(env, request);
  // No payment_method_types: Stripe shows the methods turned on in the Dashboard.
  // One discount per subscription (Stripe's rule): a promo code wins over the
  // 30% card discount when entered. Card path: checkout always collects a
  // card, and a card on file earns 30% off the first bill (coupon
  // STRIPE_COUPON_CARD30, duration once) — monthly only. Annual is already
  // 30% off the year, so no card30 there. No-card path: 'if_required' lets
  // the trial start with no card, and no coupon — the discount is a one-time
  // offer for card signups only.
  const coupon = promoCode ? promoCoupons[promoCode] : billingPeriod === 'annual' ? undefined : !noCard ? env.STRIPE_COUPON_CARD30 : undefined;
  const session = await stripe.checkout.sessions.create({
    customer: customerId,
    mode: 'subscription',
    line_items: [{ price: priceId, quantity: 1 }],
    success_url: `${base}/?checkout=success&plan=${encodeURIComponent(planId)}`,
    cancel_url: `${base}/?checkout=cancel`,
    client_reference_id: userId,
    metadata: { userId, planId, billingPeriod },
    integration_identifier: CHECKOUT_INTEGRATION_ID,
    payment_method_collection: noCard ? 'if_required' : 'always',
    ...(coupon ? { discounts: [{ coupon }] } : {}),
    subscription_data: {
      metadata: { userId, planId, billingPeriod, ...(referredBy ? { referred_by_code: referredBy.referredByCode, referred_by_userId: referredBy.referredByUserId, referral_months_paid: '0' } : {}) },
      ...(TRIAL_DAYS[planId] ? { trial_period_days: TRIAL_DAYS[planId] } : {}),
    },
  });

  return json({ url: session.url, sessionId: session.id });
}

async function handlePortal(request: Request, env: Env, db: SupabaseClient, userId: string, isComped = false): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);

  const { data: rows } = await db.from('user_profiles').select('stripe_customer_id').eq('id', userId);
  const customerId = rows?.[0]?.stripe_customer_id;
  if (!customerId) {
    if (isComped) return json({ error: 'Your Enterprise plan is complimentary — there is nothing to manage.' }, 400);
    return json({ error: 'No subscription found for this account.' }, 400);
  }

  const session = await stripe.billingPortal.sessions.create({
    customer: customerId,
    return_url: `${baseUrl(env, request)}/`,
  });
  return json({ url: session.url });
}

function planForPrice(env: Env, priceId: string | undefined): string | null {
  if (!priceId) return null;
  for (const [plan, id] of Object.entries(priceIds(env))) {
    if (id && id === priceId) return plan;
  }
  // Annual prices map to the same plan as their monthly price.
  for (const [plan, id] of Object.entries(annualPriceIds(env))) {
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
    // A plan paid through the App Store or Google Play stays; the store's own events manage it.
    const { data: current } = await db.from('user_profiles').select('billing_provider').eq('id', profileId).maybeSingle();
    if (!STORE_PROVIDERS.has(current?.billing_provider || '')) update.subscription = 'free';
  }
  // past_due and incomplete keep the current plan while Stripe retries the card.
  const { error } = await db.from('user_profiles').update(update).eq('id', profileId);
  if (error) throw new Error(`Profile update failed: ${error.message}`);
}

// The trial ended and the first real charge failed: this account never paid
// for a bill, so it drops to the free plan right away instead of keeping the
// paid plan while Stripe retries. A renewal failure on an account that HAS
// paid keeps the plan (Smart Retries + the portal), so this only fires when
// no invoice over $0 was ever paid.
async function downgradeTrialEndedUnpaid(stripe: Stripe, db: SupabaseClient, invoice: Stripe.Invoice): Promise<void> {
  const subscriptionId = subscriptionOfInvoice(invoice);
  if (!subscriptionId) return;
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  if (!subscription.trial_end || subscription.trial_end * 1000 > Date.now()) return;
  const customerId = idOf(subscription.customer);
  const paid = await stripe.invoices.list({ customer: customerId, status: 'paid', limit: 1 });
  if (paid.data.some((inv) => (inv.amount_paid || 0) > 0)) return;
  const profileId = await profileForCustomer(db, customerId, subscription.metadata?.userId);
  if (!profileId) return;
  const { data: current } = await db.from('user_profiles').select('billing_provider').eq('id', profileId).maybeSingle();
  if (STORE_PROVIDERS.has(current?.billing_provider || '')) return;
  const { error } = await db
    .from('user_profiles')
    .update({ subscription: 'free', subscription_status: subscription.status, updated_at: new Date().toISOString() })
    .eq('id', profileId);
  if (error) throw new Error(`Profile update failed: ${error.message}`);
  console.log('Trial ended unpaid — profile set to free', profileId);
}

// ---------- trial-end emails (Resend, daily cron) ----------
// When a 7-day trial ends without payment, Mango sends a short series:
// day 6 (trial ends tomorrow), day 8 (trial ended — pick a plan), day 11 and
// day 15 (reminders). Sent flags live on the subscription metadata, so a
// retried cron run never sends the same email twice. The emails are bilingual
// (English, then Spanish) and link back to the app, where the day-8 paywall
// opens on its own. Needs RESEND_API_KEY (a secret, set in the Cloudflare
// dashboard) and a verified sending domain for RESEND_FROM; without the key
// nothing sends and the cron just logs it.

function trialEmailContent(step: string, appUrl: string): { subject: string; html: string } {
  const link = `<p><a href="${appUrl}">Open Mango to pick your plan</a> / <a href="${appUrl}">Abre Mango para elegir tu plan</a></p>`;
  const freeNote = `Your data is safe and you can still read everything. The free plan lets you add 9 transactions a month, by hand — no scanning or uploading documents.<br><br>Tus datos están seguros y puedes seguir viendo todo. El plan gratis te deja agregar 9 transacciones al mes, a mano — sin escanear ni subir documentos.`;
  switch (step) {
    case 'day6':
      return {
        subject: 'Your Mango trial ends tomorrow',
        html: `<p>Hi — your 7-day Mango trial ends tomorrow. Pick a plan to keep everything working, or your account moves to the free plan: read-only, 9 transactions a month, added by hand.</p><p>Hola — tu prueba gratis de Mango termina mañana. Elige un plan para seguir con todo, o tu cuenta pasa al plan gratis: solo lectura, 9 transacciones al mes, agregadas a mano.</p>${link}`,
      };
    case 'day8':
      return {
        subject: 'Your Mango trial ended — pick a plan',
        html: `<p>Your 7-day Mango trial ended. ${freeNote}</p>${link}`,
      };
    case 'day11':
      return {
        subject: 'Still thinking it over? Your Mango data is waiting',
        html: `<p>It has been a few days since your Mango trial ended. ${freeNote}</p>${link}`,
      };
    default:
      return {
        subject: 'Last call — keep Mango working for you',
        html: `<p>This is the last reminder: your Mango trial ended and your account is on the free plan. ${freeNote}</p>${link}`,
      };
  }
}

async function sendEmail(env: Env, to: string, subject: string, html: string): Promise<boolean> {
  if (!env.RESEND_API_KEY) return false;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env.RESEND_FROM || 'Mango <hello@mango.isaac-trinidad.work>',
      to,
      subject,
      html,
    }),
  });
  if (!res.ok) console.error('Resend send failed', res.status, await res.text());
  return res.ok;
}

async function runTrialEmailSeries(env: Env, db: SupabaseClient): Promise<void> {
  const stripe = stripeFor(env);
  if (!stripe) return;
  if (!env.RESEND_API_KEY) {
    console.warn('Trial email series skipped: RESEND_API_KEY is not set');
    return;
  }
  const appUrl = env.BASE_URL || 'https://mango.isaac-trinidad.work';
  const now = Date.now();
  const dayMs = 24 * 3600 * 1000;

  const sendForSubscription = async (sub: Stripe.Subscription): Promise<void> => {
    const userId = sub.metadata?.userId;
    if (!userId) return;
    const trialEnd = sub.trial_end ? sub.trial_end * 1000 : 0;
    if (!trialEnd) return;
    const daysSince = Math.floor((now - trialEnd) / dayMs);
    let step: string | null = null;
    if (sub.status === 'trialing') {
      // Trial ends within the next 24 hours.
      if (trialEnd > now && trialEnd - now <= dayMs) step = 'day6';
    } else if (sub.status === 'past_due' || sub.status === 'incomplete') {
      if (daysSince >= 8) step = 'day15';
      else if (daysSince >= 4) step = 'day11';
      else if (daysSince >= 1) step = 'day8';
    }
    if (!step) return;
    const flag = `trial_email_${step}`;
    if (sub.metadata?.[flag] === 'true') return;
    // Day 8/11/15 go only to accounts that never paid a real bill; a renewal
    // failure on a paying account is Stripe dunning, not this series.
    if (step !== 'day6') {
      const customerId = idOf(sub.customer);
      const paid = await stripe.invoices.list({ customer: customerId, status: 'paid', limit: 1 });
      if (paid.data.some((inv) => (inv.amount_paid || 0) > 0)) return;
    }
    const { data } = await db.auth.admin.getUserById(userId);
    const email = data?.user?.email;
    if (!email) return;
    const content = trialEmailContent(step, appUrl);
    const sent = await sendEmail(env, email, content.subject, content.html);
    if (sent) {
      await stripe.subscriptions.update(sub.id, { metadata: { ...sub.metadata, [flag]: 'true' } });
      console.log('Trial email sent', step, email);
    }
  };

  const trialing = await stripe.subscriptions.list({ status: 'trialing', limit: 100 });
  for (const sub of trialing.data) await sendForSubscription(sub);
  for (const status of ['past_due', 'incomplete'] as const) {
    const list = await stripe.subscriptions.list({ status, limit: 100 });
    for (const sub of list.data) await sendForSubscription(sub);
  }
}

// ---------- founding-offer emails (Resend, hourly cron) ----------
// The founding offer (MANGO5 / MANGO3) gives each new user 24 hours from
// THEIR trial start to claim it, so the emails go to trialing users who
// never paid a real bill, in up to three steps picked from the time
// remaining in THAT user's own 24-hour window on each hourly cron run:
//   > 12h left: "live" — your 24-hour clock just started, 24 hours to claim it.
//   4–12h left: "12h" — reminder, about 12 hours left on your window.
//   0–4h left: "lastcall" — about 4 hours left on your window.
// Timing design, stated honestly: the cron runs hourly, so a step lands
// within an hour of its window opening — the "12h" email may arrive when
// 11–12 hours remain, the "last call" when 3–4 hours remain. A step is
// never sent twice: sent flags live on the subscription metadata, same as
// the trial series. A user who already claimed a founding offer is never
// emailed again. Free users who never started a trial have no
// subscription metadata to flag on and no clock running, so they are not
// emailed. The series only runs while the founding offer is live (through
// Dec 6); after that the offer is over and no reminders go out. The
// "after that" line in the email is phase-aware: MANGO12 is paused
// Nov 19 – Dec 6 and starts Dec 7, so the email says so instead of
// claiming it is available. Like the trial series, nothing sends without
// RESEND_API_KEY; the sequence is built ready to send once Isaac provides
// the key and a verified sending domain.

function foundingEmailContent(step: string, appUrl: string, endsAt: Date, mango12: 'available' | 'paused' | 'active'): { subject: string; html: string } {
  const endText = endsAt.toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
  const link = `<p><a href="${appUrl}">Open Mango to claim it</a> / <a href="${appUrl}">Abre Mango para reclamarlo</a></p>`;
  const mango12NoteEn = mango12 === 'paused'
    ? 'After that, MANGO12 (12 months free) starts Dec 7.'
    : 'After that, MANGO12 (12 months free) is still available.';
  const mango12NoteEs = mango12 === 'paused'
    ? 'Después, MANGO12 (12 meses gratis) empieza el 7 de diciembre.'
    : 'Después, MANGO12 (12 meses gratis) seguirá disponible.';
  const offer = `Use code MANGO5 for 5 months free or MANGO3 for 3 months free — 100% off any plan, for the first 99 people each. Your offer ends ${endText} Eastern. ${mango12NoteEn}<br><br>Usa el código MANGO5 para 5 meses gratis o MANGO3 para 3 meses gratis — 100% de descuento en cualquier plan, para las primeras 99 personas con cada código. Tu oferta termina el ${endText}, hora del Este. ${mango12NoteEs}`;
  switch (step) {
    case '12h':
      return {
        subject: 'About 12 hours left on your Mango founding offer',
        html: `<p>Hi — about 12 hours are left on your founding offer. ${offer}</p>${link}`,
      };
    case 'lastcall':
      return {
        subject: 'Last call: your Mango founding offer ends in about 4 hours',
        html: `<p>Hi — your founding offer ends in about 4 hours. ${offer}</p>${link}`,
      };
    default:
      return {
        subject: 'Your Mango founding offer: 5 or 3 months free — your 24 hours start now',
        html: `<p>Hi — your 24-hour founding offer clock started when you began your free trial. ${offer}</p>${link}`,
      };
  }
}

async function runFoundingOfferEmailSeries(env: Env, db: SupabaseClient): Promise<void> {
  if (!foundingOfferActive(env)) return; // not in the founding window (not launched, or past Dec 6)
  const stripe = stripeFor(env);
  if (!stripe) return;
  if (!env.RESEND_API_KEY) {
    console.warn('Founding-offer email series skipped: RESEND_API_KEY is not set');
    return;
  }
  const appUrl = env.BASE_URL || 'https://mango.isaac-trinidad.work';
  const hourMs = 3600 * 1000;

  const sendForSubscription = async (sub: Stripe.Subscription): Promise<void> => {
    const userId = sub.metadata?.userId;
    if (!userId) return;
    // No trial start means no founding-offer clock for this user.
    if (!sub.trial_start) return;
    const personalEndsAtMs = sub.trial_start * 1000 + FOUNDING_OFFER_HOURS * hourMs;
    const remainingMs = personalEndsAtMs - Date.now();
    if (remainingMs <= 0) return; // this user's window has closed
    const step = remainingMs > 12 * hourMs ? 'live' : remainingMs > 4 * hourMs ? '12h' : 'lastcall';
    const flag = `founding_email_${step}`;
    if (sub.metadata?.[flag] === 'true') return;
    // Already claimed a founding offer — nothing left to remind them about.
    if ((sub.discounts && sub.discounts.length > 0) || sub.metadata?.founding_offer_claimed) return;
    // Only accounts that never paid a real bill; a renewal failure on a
    // paying account is Stripe dunning, not this series.
    const customerId = idOf(sub.customer);
    const paid = await stripe.invoices.list({ customer: customerId, status: 'paid', limit: 1 });
    if (paid.data.some((inv) => (inv.amount_paid || 0) > 0)) return;
    const { data } = await db.auth.admin.getUserById(userId);
    const email = data?.user?.email;
    if (!email) return;
    const content = foundingEmailContent(step, appUrl, new Date(personalEndsAtMs), mango12Phase(env));
    const sent = await sendEmail(env, email, content.subject, content.html);
    if (sent) {
      await stripe.subscriptions.update(sub.id, { metadata: { ...sub.metadata, [flag]: 'true' } });
      console.log('Founding-offer email sent', step, email);
    }
  };

  // Only trialing subscriptions have a running 24-hour clock. Trial-ended
  // users are past their personal window, so they are not emailed.
  const trialing = await stripe.subscriptions.list({ status: 'trialing', limit: 100 });
  for (const sub of trialing.data) await sendForSubscription(sub);
}

function subscriptionOfInvoice(invoice: any): string | undefined {
  // Newer API versions move the subscription under parent.subscription_details.
  return idOf(invoice?.parent?.subscription_details?.subscription) || idOf(invoice?.subscription);
}

// Referrals: the referrer gets $6 only after the referred subscriber has PAID
// for 3 months (3 monthly invoices with an amount actually paid). Each paid
// invoice bumps referral_months_paid on the subscription — Stripe is the
// record — and at 3 the $6 lands as Stripe customer credit on the referrer's
// next bill. One $6 per referral, no cap. $0 invoices (trials, MANGO12's free
// year) don't count, and a subscription canceled before month 3 earns nothing.
// referral_last_invoice keeps a retried webhook delivery from counting twice.
async function maybeGrantReferralReward(stripe: Stripe, db: SupabaseClient, invoice: Stripe.Invoice): Promise<void> {
  if ((invoice.amount_paid || 0) <= 0) return;
  const subscriptionId = subscriptionOfInvoice(invoice);
  if (!subscriptionId) return;
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const referredByUserId = subscription.metadata?.referred_by_userId;
  if (!referredByUserId) return;
  if (subscription.metadata?.referral_reward_granted === 'true') return;
  if (subscription.metadata?.referral_last_invoice === invoice.id) return;
  const monthsPaid = (parseInt(subscription.metadata?.referral_months_paid || '0', 10) || 0) + 1;
  const update: Record<string, string> = {
    ...subscription.metadata,
    referral_months_paid: String(monthsPaid),
    referral_last_invoice: invoice.id,
  };
  if (monthsPaid >= 3) {
    const { data } = await db.from('user_profiles').select('stripe_customer_id').eq('id', referredByUserId);
    const referrerCustomerId = data?.[0]?.stripe_customer_id;
    if (referrerCustomerId) {
      await stripe.customers.createBalanceTransaction(referrerCustomerId, {
        amount: -600,
        currency: 'usd',
        description: 'Referral reward — $6 credit',
      });
      update.referral_reward_granted = 'true';
      console.log('Referral reward granted: $6 credit to', referrerCustomerId);
    } else {
      console.warn('Referral reward skipped: referrer has no Stripe customer', referredByUserId);
    }
  }
  await stripe.subscriptions.update(subscriptionId, { metadata: update });
}

// Claim MANGO5 / MANGO3 on an existing trialing subscription, within the
// user's own 24-hour window (trial start + 24h) and while the founding
// offer is live (through Dec 6). This is the path for a user who started
// their free trial without a promo code and comes back to claim the
// founding offer before their personal clock runs out. MANGO12 is not
// claimed here — it is applied at checkout instead (uncapped Nov 18,
// paused Nov 19 – Dec 6, capped at 100 from Dec 7).
async function handleClaimFoundingOffer(
  request: Request,
  env: Env,
  db: SupabaseClient,
  userId: string,
): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);
  if (!foundingOfferActive(env)) {
    return json({
      error: Date.now() >= foundingOfferEndMs(env)
        ? 'The founding offer has ended. MANGO12 (12 months free) is now available.'
        : 'The founding offer has not started yet.',
    }, 400);
  }
  const body = await readJson(request);
  const promoCode = typeof body?.promoCode === 'string' ? body.promoCode.trim().toUpperCase() : '';
  if (promoCode !== 'MANGO5' && promoCode !== 'MANGO3') {
    return json({ error: 'That code is not part of the founding offer.' }, 400);
  }
  const couponId = promoCode === 'MANGO5' ? env.STRIPE_COUPON_MANGO5 : env.STRIPE_COUPON_MANGO3;
  if (!couponId) return json({ error: 'That promo code is not available yet.' }, 400);

  // The user's current subscription — the one their trial started on.
  const { data: rows } = await db
    .from('user_profiles')
    .select('stripe_customer_id, stripe_subscription_id')
    .eq('id', userId);
  const row = rows?.[0];
  const subscriptionId = row?.stripe_subscription_id;
  if (!subscriptionId) {
    return json({ error: 'Start your free trial first, then claim the founding offer.' }, 400);
  }
  let sub: Stripe.Subscription;
  try {
    sub = await stripe.subscriptions.retrieve(subscriptionId);
  } catch {
    return json({ error: 'Could not find your subscription. Please try again.' }, 500);
  }
  // The founding offer is for a new subscriber's first trial. If this
  // customer already had another subscription, they are not new.
  const customerId = idOf(sub.customer);
  if (customerId) {
    const list = await stripe.subscriptions.list({ customer: customerId, limit: 2 });
    if (list.data.length > 1) return json({ error: `${promoCode} is for new subscribers only.` }, 400);
  }
  // Already claimed? A discount on the subscription, or the claim flag.
  if ((sub.discounts && sub.discounts.length > 0) || sub.metadata?.founding_offer_claimed) {
    return json({ error: 'You have already claimed a founding offer.' }, 400);
  }
  // Personal deadline: trial start + 24 hours. No trial_start means this
  // subscription never trialed, so there is no founding-offer clock.
  if (!sub.trial_start) return json({ error: 'This offer is for new trial users.' }, 400);
  const personalEndsAt = sub.trial_start * 1000 + FOUNDING_OFFER_HOURS * 3600 * 1000;
  if (Date.now() > personalEndsAt) {
    const mango12Note = mango12Phase(env) === 'paused'
      ? 'MANGO12 (12 months free) starts Dec 7.'
      : 'MANGO12 (12 months free) is still available.';
    return json({ error: `This founding offer has ended for you. ${mango12Note}` }, 400);
  }
  // The 99 cap: Stripe enforces max_redemptions, but check first so the
  // error is clean instead of a Stripe failure.
  let coupon: Stripe.Coupon;
  try {
    coupon = await stripe.coupons.retrieve(couponId);
  } catch {
    return json({ error: 'That promo code is not available yet.' }, 400);
  }
  const maxRedemptions = typeof coupon.max_redemptions === 'number' ? coupon.max_redemptions : 99;
  const claimed = typeof coupon.times_redeemed === 'number' ? coupon.times_redeemed : 0;
  if (claimed >= maxRedemptions) return json({ error: 'This code has been fully claimed.' }, 400);
  // Apply the coupon to the trialing subscription. A 100%-off coupon on a
  // trial means the first months after the trial are free.
  try {
    await stripe.subscriptions.update(sub.id, {
      discounts: [{ coupon: couponId }],
      metadata: {
        ...sub.metadata,
        founding_offer_claimed: promoCode,
        founding_offer_claimed_at: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error('Claim founding offer failed', err?.message);
    return json({ error: 'Could not apply that code. Please try again.' }, 500);
  }
  return json({ ok: true, promoCode, months: promoCode === 'MANGO5' ? 5 : 3 });
}

// Founding-offer status (GET, public): the current offer phase, the
// requesting user's PERSONAL deadline (their trial start + 24h), and how
// many redemptions Stripe has actually counted (times_redeemed — the real
// number, never invented). Phase is 'founding' while the founding offer
// is the offer (Nov 18 – Dec 6) and 'mango12' from Dec 7. MANGO12's own
// status is 'available' on launch day (Nov 18, uncapped), 'paused'
// Nov 19 – Dec 6, 'active' from Dec 7 while under the 100 cap, and
// 'ended' once 100 people have signed up with it. The deadline is per
// user: a visitor, or a user who has not started a trial, gets
// personalEndsAt null and no personal timer. A coupon that isn't
// configured, or a Stripe call that fails, reports claimed: null and the
// app hides that counter. This endpoint never throws a 500: on any failure
// it answers with nulls.
async function handleFoundingOfferStatus(
  request: Request,
  env: Env,
  db: SupabaseClient | null,
): Promise<Response> {
  const launched = foundingOfferLaunched(env);
  const stripe = stripeFor(env);
  const [mango5, mango3, mango12Claimed] = await Promise.all([
    couponClaimed(stripe, env.STRIPE_COUPON_MANGO5),
    couponClaimed(stripe, env.STRIPE_COUPON_MANGO3),
    couponClaimed(stripe, env.STRIPE_COUPON_MANGO12),
  ]);
  // Offer phase (Isaac, Nov 18): 'founding' while the founding offer is
  // the offer (Nov 18 – Dec 6), 'mango12' from Dec 7.
  const now = Date.now();
  const phase = now < foundingOfferEndMs(env) ? 'founding' : 'mango12';
  const mango12PhaseNow = mango12Phase(env);
  const mango12Status = mango12PhaseNow === 'active' && mango12Claimed !== null && mango12Claimed >= MANGO12_CAP
    ? 'ended'
    : mango12PhaseNow;
  // Per-user deadline: if the request carries a signed-in user, return
  // THEIR personal deadline (trial start + 24h). Visitors and users who
  // have not started a trial get personalEndsAt null.
  let personalEndsAt: string | null = null;
  let personalStarted = false;
  if (db && stripe) {
    try {
      const authed = await userFrom(request, db);
      if (authed) {
        const personalEndsAtMs = await personalFoundingOfferEndsAt(stripe, db, authed.id);
        if (personalEndsAtMs !== null) {
          personalStarted = true;
          personalEndsAt = new Date(personalEndsAtMs).toISOString();
        }
      }
    } catch (err: any) {
      console.error('Founding-offer personal deadline lookup failed', err?.message);
    }
  }
  return json({
    launched,
    phase,
    foundingEndsAt: new Date(foundingOfferEndMs(env)).toISOString(),
    mango12StartsAt: new Date(mango12StartMs(env)).toISOString(),
    mango12: { status: mango12Status, claimed: mango12Claimed, total: MANGO12_CAP },
    personalEndsAt,
    personalStarted,
    mango5: { claimed: mango5, total: 99 },
    mango3: { claimed: mango3, total: 99 },
  });
}

// Trial countdown + cancel: what the app shows for the signed-in user's
// subscription, read fresh from Stripe (no extra column needed). trialEndsAt
// is when the 7-day trial ends and the first charge would happen.
async function handleSubscription(request: Request, env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);
  const { data: rows } = await db
    .from('user_profiles')
    .select('subscription, stripe_subscription_id')
    .eq('id', userId);
  const row = rows?.[0];
  if (!row?.stripe_subscription_id) {
    return json({ hasSubscription: false, plan: row?.subscription || 'free' });
  }
  const s = await stripe.subscriptions.retrieve(row.stripe_subscription_id);
  return json({
    hasSubscription: true,
    plan: planForPrice(env, s.items.data[0]?.price?.id) || row.subscription,
    status: s.status,
    trialEndsAt: s.trial_end ? new Date(s.trial_end * 1000).toISOString() : null,
    currentPeriodEnd: s.items.data[0]?.current_period_end
      ? new Date(s.items.data[0].current_period_end * 1000).toISOString()
      : null,
    cancelAtPeriodEnd: s.cancel_at_period_end || false,
  });
}

// Cancel before being charged: sets the subscription to end at the period end
// instead of renewing — a trialing user keeps the rest of their trial and is
// never charged; a paying user keeps access until the period ends. Resume
// clears the flag again.
async function handleCancelSubscription(request: Request, env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);
  const body = await readJson(request);
  const resume = body?.resume === true;
  const { data: rows } = await db.from('user_profiles').select('stripe_subscription_id').eq('id', userId);
  const subscriptionId = rows?.[0]?.stripe_subscription_id;
  if (!subscriptionId) return json({ error: 'No subscription found for this account.' }, 400);
  const s = await stripe.subscriptions.retrieve(subscriptionId);
  if (!LIVE_STATUSES.has(s.status)) {
    return json({ error: 'This subscription is not active.' }, 400);
  }
  const updated = await stripe.subscriptions.update(subscriptionId, { cancel_at_period_end: !resume });
  return json({
    status: updated.status,
    cancelAtPeriodEnd: updated.cancel_at_period_end || false,
    currentPeriodEnd: updated.items.data[0]?.current_period_end
      ? new Date(updated.items.data[0].current_period_end * 1000).toISOString()
      : null,
  });
}

// ---------- Google Play Billing (Android) ----------
const DEFAULT_GOOGLE_PLAY_PACKAGE = 'com.mangofinance.app';
const GOOGLE_PLAY_PRODUCT_TO_PLAN: Record<string, string> = {
  mango_solo_monthly: 'solo',
  mango_solo_annual: 'solo',
  mango_family_monthly: 'family',
  mango_family_annual: 'family',
  mango_startup_monthly: 'startup',
  mango_startup_annual: 'startup',
  mango_enterprise_monthly: 'enterprise',
  mango_enterprise_annual: 'enterprise',
};
const PLAY_PLAN_RANK: Record<string, number> = {
  free: 0,
  solo: 1,
  family: 2,
  startup: 3,
  enterprise: 4,
};

function base64UrlEncode(input: Uint8Array | string): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const raw = atob(body);
  const buf = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) buf[i] = raw.charCodeAt(i);
  return buf.buffer;
}

async function getGooglePlayAccessToken(serviceAccountJson: string): Promise<string> {
  const creds = JSON.parse(serviceAccountJson) as {
    client_email?: string;
    private_key?: string;
    token_uri?: string;
  };
  if (!creds.client_email || !creds.private_key) {
    throw new Error('Invalid GOOGLE_PLAY_SERVICE_ACCOUNT_JSON configuration.');
  }
  const now = Math.floor(Date.now() / 1000);
  const tokenUri = creds.token_uri || 'https://oauth2.googleapis.com/token';
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64UrlEncode(JSON.stringify({
    iss: creds.client_email,
    scope: 'https://www.googleapis.com/auth/androidpublisher',
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = `${header}.${payload}`;
  const key = await crypto.subtle.importKey(
    'pkcs8',
    pemToArrayBuffer(creds.private_key),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned));
  const assertion = `${unsigned}.${base64UrlEncode(new Uint8Array(sig))}`;

  const res = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });
  const data = (await res.json()) as { access_token?: string; error_description?: string };
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Could not authenticate with Google Play Developer API.');
  }
  return data.access_token;
}

async function handleGooglePlayVerify(
  request: Request,
  env: Env,
  db: SupabaseClient,
  userId: string,
  isComped: boolean,
): Promise<Response> {
  if (!env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON) {
    return json({ error: 'Google Play billing verification is not configured on the server yet.' }, 503);
  }

  const body = await readJson(request);
  const inputs: Array<{ purchaseToken: string; productId?: string }> = [];
  if (Array.isArray(body?.purchases)) {
    for (const p of body.purchases) {
      if (typeof p?.purchaseToken === 'string' && p.purchaseToken) {
        inputs.push({ purchaseToken: p.purchaseToken, productId: typeof p?.productId === 'string' ? p.productId : undefined });
      }
    }
  } else if (typeof body?.purchaseToken === 'string' && body.purchaseToken) {
    inputs.push({
      purchaseToken: body.purchaseToken,
      productId: typeof body?.productId === 'string' ? body.productId : undefined,
    });
  }

  if (inputs.length === 0) {
    return json({ error: 'purchaseToken is required.' }, 400);
  }

  const packageName = env.GOOGLE_PLAY_PACKAGE_NAME || DEFAULT_GOOGLE_PLAY_PACKAGE;
  let accessToken: string;
  try {
    accessToken = await getGooglePlayAccessToken(env.GOOGLE_PLAY_SERVICE_ACCOUNT_JSON);
  } catch (err: any) {
    console.error('Google Play OAuth failed', err?.message);
    return json({ error: 'Could not verify purchase with Google Play.' }, 502);
  }

  let bestPlan: string | null = null;
  let bestStatus = 'active';

  for (const item of inputs) {
    const verifyUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/purchases/subscriptionsv2/tokens/${encodeURIComponent(item.purchaseToken)}`;
    const res = await fetch(verifyUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) {
      console.error('Google Play subscriptionsv2.get failed', res.status);
      continue;
    }
    const sub = (await res.json()) as {
      subscriptionState?: string;
      acknowledgementState?: string;
      lineItems?: Array<{ productId?: string; expiryTime?: string }>;
    };

    const state = sub.subscriptionState || '';
    const lineItem = sub.lineItems?.[0];
    const expiryMs = lineItem?.expiryTime ? Date.parse(lineItem.expiryTime) : 0;
    const isEntitled =
      state === 'SUBSCRIPTION_STATE_ACTIVE' ||
      state === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD' ||
      (state === 'SUBSCRIPTION_STATE_CANCELED' && expiryMs > Date.now());

    if (!isEntitled) continue;

    const resolvedProductId = lineItem?.productId || item.productId || '';
    const mappedPlan = GOOGLE_PLAY_PRODUCT_TO_PLAN[resolvedProductId];
    if (!mappedPlan) continue;

    if (sub.acknowledgementState === 'ACKNOWLEDGEMENT_STATE_PENDING' && resolvedProductId) {
      const ackUrl = `https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${encodeURIComponent(packageName)}/purchases/subscriptions/${encodeURIComponent(resolvedProductId)}/tokens/${encodeURIComponent(item.purchaseToken)}:acknowledge`;
      await fetch(ackUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({}),
      }).catch(() => {});
    }

    if (!bestPlan || (PLAY_PLAN_RANK[mappedPlan] || 0) > (PLAY_PLAN_RANK[bestPlan] || 0)) {
      bestPlan = mappedPlan;
      bestStatus = state === 'SUBSCRIPTION_STATE_IN_GRACE_PERIOD' ? 'past_due' : 'active';
    }
  }

  if (!bestPlan) {
    return json({ error: 'No active Google Play subscription found for this purchase.' }, 400);
  }

  if (!isComped) {
    const { error } = await db
      .from('user_profiles')
      .update({
        subscription: bestPlan,
        subscription_status: bestStatus,
        // Marks Play billing so Stripe events and admin plan changes leave it alone.
        billing_provider: 'google',
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (error) {
      console.error('Supabase user_profiles update failed after Google Play verify', error.message);
      return json({ error: 'Purchase verified, but failed to update your profile. Please tap Restore Purchases.' }, 500);
    }
  }

  return json({ ok: true, plan: isComped ? 'enterprise' : bestPlan, status: bestStatus });
}

// The referrer's "clock": how many people they referred, how much $6 credit
// they earned and have coming, and when each pending credit lands. Stripe is
// the record: referred subscriptions carry referred_by_userId and
// referral_months_paid in their metadata.
async function handleReferrals(request: Request, env: Env, userId: string): Promise<Response> {
  const stripe = stripeFor(env);
  if (!stripe) return json({ error: 'Payments are not set up yet.' }, 503);
  const code = referralCodeFor(userId);
  // Stripe can't filter subscriptions by metadata, so list (limit 100) and
  // keep the ones this user referred. Fine at Mango's scale.
  const list = await stripe.subscriptions.list({ limit: 100 });
  const mine = list.data.filter((s) => s.metadata?.referred_by_userId === userId);
  const items = mine.map((s) => {
    const monthsPaid = parseInt(s.metadata?.referral_months_paid || '0', 10) || 0;
    const granted = s.metadata?.referral_reward_granted === 'true';
    const ended = s.status === 'canceled' || s.status === 'incomplete_expired' || s.status === 'unpaid';
    const periodEnd = ((s.items.data[0]?.current_period_end || 0)) * 1000;
    // The credit lands when the 3rd monthly invoice is paid: the current
    // period ends with the next invoice, then one more month per month still
    // owed. Only a date, never a promise — a missed payment moves it.
    let creditDate: string | null = null;
    if (!granted && !ended && monthsPaid < 3 && periodEnd > 0) {
      const monthsLeft = 3 - monthsPaid;
      const d = new Date(periodEnd);
      d.setMonth(d.getMonth() + (monthsLeft - 1));
      creditDate = d.toISOString().slice(0, 10);
    }
    return {
      status: s.status,
      monthsPaid,
      creditGranted: granted,
      creditDate,
      state: granted ? 'earned' : ended ? 'ended' : 'pending',
    };
  });
  const earned = items.filter((i) => i.state === 'earned').length;
  const pending = items.filter((i) => i.state === 'pending');
  const nextCreditDate = pending
    .map((i) => i.creditDate)
    .filter((d): d is string => Boolean(d))
    .sort()[0] || null;
  return json({
    referralCode: code,
    totalReferred: items.length,
    creditsEarnedDollars: earned * 6,
    creditsPendingDollars: pending.length * 6,
    nextCreditDate,
    referrals: items,
  });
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

      case 'invoice.paid': {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = subscriptionOfInvoice(invoice);
        if (subscriptionId) await syncSubscription(stripe, env, db, subscriptionId);
        await maybeGrantReferralReward(stripe, db, invoice);
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const subscriptionId = subscriptionOfInvoice(invoice);
        if (subscriptionId) await syncSubscription(stripe, env, db, subscriptionId);
        // Trial ended and the first charge failed: drop to the free plan now.
        await downgradeTrialEndedUnpaid(stripe, db, invoice);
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

// ---------- admin (Isaac only) ----------
// The admin panel is for Isaac alone: he can see how many users signed up,
// who is on which plan, and add a user. The check is the same email list
// that comps his accounts to Enterprise free (COMPED_EMAILS above:
// isaactrinidadllc@gmail.com and isaactrinidad1@gmail.com). It is enforced
// HERE, in the Worker, on every admin endpoint — hiding the tile in the app
// is only cosmetic, and a non-admin who calls these endpoints directly gets
// a 403. To give someone else admin access, add their email to
// COMPED_EMAILS (and to ADMIN_EMAILS in src/lib/admin.ts, which only
// decides whether the tile shows).
function isAdminEmail(email: string | undefined): boolean {
  return !!email && COMPED_EMAILS.has(email.toLowerCase());
}

// Returns the signed-in admin user, or a Response to return (503/401/403).
async function adminUser(
  request: Request,
  db: SupabaseClient | null,
): Promise<{ id: string; email?: string } | Response> {
  if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
  const authed = await userFrom(request, db);
  if (!authed) return json({ error: 'Please sign in again.' }, 401);
  if (!isAdminEmail(authed.email)) return json({ error: 'Admin access only.' }, 403);
  return authed;
}

// All auth users (the source of truth for signups) plus all profile rows.
// Paginated on both sides; fine at Mango's scale (a few thousand users at
// most) and capped so a runaway list can never hang the request.
interface AdminProfileRow {
  id: string;
  subscription: string;
  subscription_status: string | null;
  created_at: string;
  last_seen_at?: string | null;
  stripe_subscription_id?: string | null;
}

async function fetchAdminData(db: SupabaseClient): Promise<{
  authUsers: Array<{ id: string; email?: string; created_at: string; last_sign_in_at?: string | null }>;
  profiles: AdminProfileRow[];
}> {
  const authUsers: Array<{ id: string; email?: string; created_at: string; last_sign_in_at?: string | null }> = [];
  let page = 1;
  for (;;) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Could not list users: ${error.message}`);
    const users = data?.users ?? [];
    authUsers.push(...users.map((u: any) => ({
      id: u.id,
      email: u.email,
      created_at: u.created_at,
      last_sign_in_at: u.last_sign_in_at ?? null,
    })));
    if (users.length < 1000 || page >= 10) break;
    page++;
  }
  const profiles: AdminProfileRow[] = [];
  let from = 0;
  const PAGE = 1000;
  for (;;) {
    // last_seen_at comes from migration 20261213000001; until it is applied,
    // fall back to the columns every database has.
    let { data, error }: { data: any[] | null; error: { message?: string } | null } = await db
      .from('user_profiles')
      .select('id, subscription, subscription_status, created_at, last_seen_at')
      .range(from, from + PAGE - 1);
    if (error && /last_seen_at/.test(error.message || '')) {
      ({ data, error } = await db
        .from('user_profiles')
        .select('id, subscription, subscription_status, created_at')
        .range(from, from + PAGE - 1));
    }
    if (error) throw new Error(`Could not list profiles: ${error.message}`);
    profiles.push(...((data ?? []) as AdminProfileRow[]));
    if (!data || data.length < PAGE || from >= 9000) break;
    from += PAGE;
  }
  return { authUsers, profiles };
}

// Counts, all from real data. "Deleted users" are profile rows whose
// sign-in was removed: Mango has no soft-delete and no account-deletion
// screen, so when an auth user is deleted (here or in the Supabase
// dashboard) their profile row stays behind as the record. That orphaned
// row is what this counts — it is never invented. Plan/status breakdowns
// cover live users only, so they add up to totalUsers.
async function handleAdminOverview(_request: Request, _env: Env, db: SupabaseClient): Promise<Response> {
  let data;
  try {
    data = await fetchAdminData(db);
  } catch (err: any) {
    console.error('Admin overview failed', err?.message);
    return json({ error: 'Could not load user counts. Please try again.' }, 500);
  }
  const { authUsers, profiles } = data;
  const profileById = new Map<string, AdminProfileRow>(profiles.map((p) => [p.id, p]));
  const authIds = new Set(authUsers.map((u) => u.id));
  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 3600 * 1000;
  let activeUsers30d = 0;
  let neverSignedIn = 0;
  for (const u of authUsers) {
    if (!u.last_sign_in_at) {
      neverSignedIn++;
    } else if (Date.parse(u.last_sign_in_at) > now - thirtyDaysMs) {
      activeUsers30d++;
    }
  }
  const deletedUsers = profiles.filter((p) => !authIds.has(p.id)).length;
  const byPlan: Record<string, number> = {
    free: 0, 'early-bird': 0, solo: 0, family: 0, startup: 0, enterprise: 0, noProfile: 0,
  };
  const byStatus: Record<string, number> = {};
  for (const u of authUsers) {
    const p = profileById.get(u.id);
    const plan = p?.subscription || 'noProfile';
    byPlan[plan] = (byPlan[plan] ?? 0) + 1;
    const status = p?.subscription_status || 'none';
    byStatus[status] = (byStatus[status] ?? 0) + 1;
  }
  return json({ totalUsers: authUsers.length, activeUsers30d, neverSignedIn, deletedUsers, byPlan, byStatus });
}

export interface AdminUserRow {
  id: string;
  email: string | null;
  plan: string;
  status: string;
  signupDate: string | null;
  lastSignIn: string | null;
  /** Last time the app was open (heartbeat every few minutes), or null. */
  lastSeen: string | null;
  deleted: boolean;
}

// The user list: live users plus deleted ones (profile rows with no auth
// user — email is gone with the sign-in, so it shows as null). Search
// matches email or user id; plan/status filter the rows; deleted=include
// shows deleted rows too, deleted=only shows just them.
async function handleAdminUsers(request: Request, _env: Env, db: SupabaseClient): Promise<Response> {
  const url = new URL(request.url);
  const search = (url.searchParams.get('search') || '').trim().toLowerCase();
  const planFilter = url.searchParams.get('plan') || '';
  const statusFilter = url.searchParams.get('status') || '';
  const deletedParam = url.searchParams.get('deleted') || 'exclude';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(url.searchParams.get('pageSize') || '25', 10) || 25));
  let data;
  try {
    data = await fetchAdminData(db);
  } catch (err: any) {
    console.error('Admin users failed', err?.message);
    return json({ error: 'Could not load users. Please try again.' }, 500);
  }
  const { authUsers, profiles } = data;
  const profileById = new Map<string, AdminProfileRow>(profiles.map((p) => [p.id, p]));
  const authIds = new Set(authUsers.map((u) => u.id));
  const rows: AdminUserRow[] = [];
  for (const u of authUsers) {
    const p = profileById.get(u.id);
    rows.push({
      id: u.id,
      email: u.email ?? null,
      plan: p?.subscription || 'noProfile',
      status: p?.subscription_status || 'none',
      signupDate: u.created_at || null,
      lastSignIn: u.last_sign_in_at ?? null,
      lastSeen: p?.last_seen_at ?? null,
      deleted: false,
    });
  }
  for (const p of profiles) {
    if (authIds.has(p.id)) continue;
    rows.push({
      id: p.id,
      email: null,
      plan: p.subscription || 'free',
      status: p.subscription_status || 'none',
      signupDate: p.created_at || null,
      lastSignIn: null,
      lastSeen: null,
      deleted: true,
    });
  }
  let filtered = rows;
  if (deletedParam === 'exclude') filtered = filtered.filter((r) => !r.deleted);
  if (deletedParam === 'only') filtered = filtered.filter((r) => r.deleted);
  if (search) {
    filtered = filtered.filter(
      (r) => (r.email || '').toLowerCase().includes(search) || r.id.toLowerCase().includes(search),
    );
  }
  if (planFilter) filtered = filtered.filter((r) => r.plan === planFilter);
  if (statusFilter) {
    filtered = filtered.filter((r) => (statusFilter === 'deleted' ? r.deleted : r.status === statusFilter));
  }
  filtered.sort((a, b) => (b.signupDate || '').localeCompare(a.signupDate || ''));
  const total = filtered.length;
  const users = filtered.slice((page - 1) * pageSize, page * pageSize);
  return json({ users, total, page, pageSize });
}

const ADMIN_PLANS = new Set(['free', 'early-bird', 'solo', 'family', 'startup', 'enterprise']);

// Create an account for someone: an auth user (email confirmed, so they can
// sign in right away with the password) plus a profile on the chosen plan.
// The plan is granted directly — no charge and no Stripe subscription — the
// same way Isaac's own accounts are comped to Enterprise. If the profile
// cannot be saved, the auth user is removed again so a retry starts clean.
// Runs on the service-role key, which the billing-guard trigger leaves
// alone, so a paid plan can be set here even though the app itself cannot.
async function handleAdminCreateUser(request: Request, _env: Env, db: SupabaseClient): Promise<Response> {
  const body = await readJson(request);
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  const plan = typeof body?.plan === 'string' ? body.plan : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
  if (password.length < 8) return json({ error: 'The password needs at least 8 characters.' }, 400);
  if (!ADMIN_PLANS.has(plan)) return json({ error: 'Pick a plan for the new account.' }, 400);
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data?.user) {
    const already = /already/i.test(error?.message || '');
    return json(
      { error: already ? 'A user with this email already exists.' : 'Could not create that account. Please try again.' },
      already ? 409 : 500,
    );
  }
  const userId = data.user.id;
  const { error: profileError } = await db.from('user_profiles').insert({
    id: userId,
    profession: 'eco',
    subscription: plan,
    subscription_status: plan === 'free' ? null : 'active',
    is_early_bird: plan === 'early-bird',
    currency: 'USD',
  });
  if (profileError) {
    await db.auth.admin.deleteUser(userId);
    console.error('Admin create-user profile insert failed', profileError.message);
    return json({ error: 'The account was created but its profile could not be saved. Please try again.' }, 500);
  }
  return json({ ok: true, userId, email, plan });
}

// Change a user's plan by hand (comp or downgrade). Refused for accounts
// that pay through Stripe or Apple, since their billing would overwrite the
// change on the next webhook; those are changed in Stripe or App Store
// Connect instead. Admin accounts are always left on Enterprise.
async function handleAdminUpdatePlan(request: Request, _env: Env, db: SupabaseClient): Promise<Response> {
  const body = await readJson(request);
  const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
  const plan = typeof body?.plan === 'string' ? body.plan : '';
  if (!userId) return json({ error: 'Pick a user.' }, 400);
  if (!ADMIN_PLANS.has(plan)) return json({ error: 'Pick a plan.' }, 400);
  const { data: target } = await db.auth.admin.getUserById(userId);
  if (target?.user?.email && isAdminEmail(target.user.email)) {
    return json({ error: 'Admin accounts always stay on Enterprise.' }, 400);
  }
  const { data: rows, error: readError } = await db
    .from('user_profiles')
    .select('stripe_subscription_id, subscription_status')
    .eq('id', userId);
  if (readError) return json({ error: 'Could not read that user. Please try again.' }, 500);
  if (!rows?.length) return json({ error: 'That user has no profile yet.' }, 404);
  const row = rows[0] as { stripe_subscription_id: string | null; subscription_status: string | null };
  if (row.stripe_subscription_id && LIVE_STATUSES.has(row.subscription_status || '')) {
    return json({ error: 'This user pays through Stripe. Change or cancel their plan in Stripe instead.' }, 409);
  }
  // Store-billed plans follow the App Store or Google Play; a manual change would be undone.
  const { data: storeRows } = await db.from('user_profiles').select('billing_provider').eq('id', userId);
  const storeProvider = (storeRows?.[0] as { billing_provider?: string | null } | undefined)?.billing_provider;
  if (storeProvider === 'apple' || storeProvider === 'google') {
    const where = storeProvider === 'apple' ? 'the App Store' : 'Google Play';
    return json({ error: `This user pays through ${where}. Their plan changes there.` }, 409);
  }
  const { error } = await db
    .from('user_profiles')
    .update({ subscription: plan, subscription_status: plan === 'free' ? null : 'active', is_early_bird: plan === 'early-bird' })
    .eq('id', userId);
  if (error) {
    console.error('Admin update-plan failed', error.message);
    return json({ error: 'Could not change the plan. Please try again.' }, 500);
  }
  return json({ ok: true, userId, plan });
}

// Delete an account: cancel any live Stripe subscription first, so a
// deleted account is never charged again — if the cancel fails, the user
// is NOT deleted. Then remove the auth user. The profile row stays on
// purpose: it is the record that this account existed, so the "deleted
// users" count stays real. Isaac's own accounts can never be deleted here.
async function handleAdminDeleteUser(request: Request, env: Env, db: SupabaseClient): Promise<Response> {
  const body = await readJson(request);
  const userId = typeof body?.userId === 'string' ? body.userId.trim() : '';
  if (!userId) return json({ error: 'Pick a user to delete.' }, 400);
  const { data: target } = await db.auth.admin.getUserById(userId);
  if (target?.user?.email && isAdminEmail(target.user.email)) {
    return json({ error: 'Admin accounts cannot be deleted.' }, 400);
  }
  const { data: rows } = await db.from('user_profiles').select('stripe_subscription_id').eq('id', userId);
  const subscriptionId = rows?.[0]?.stripe_subscription_id;
  if (subscriptionId) {
    const stripe = stripeFor(env);
    if (stripe) {
      try {
        const sub = await stripe.subscriptions.retrieve(subscriptionId);
        if (LIVE_STATUSES.has(sub.status)) {
          await stripe.subscriptions.cancel(subscriptionId);
        }
      } catch (err: any) {
        console.error('Admin delete-user Stripe cancel failed', err?.message);
        return json({ error: 'Could not cancel the subscription. The user was not deleted.' }, 500);
      }
    }
  }
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) {
    console.error('Admin delete-user failed', error.message);
    return json({ error: 'Could not delete that user. Please try again.' }, 500);
  }
  return json({ ok: true, deleted: userId });
}

// ---------- Apple in-app purchases (RevenueCat) ----------
// The iPhone app sells plans with Apple in-app purchase (App Store rules).
// RevenueCat validates the receipts; this server never trusts the app's word
// for a plan. On every webhook, and when the app asks after a purchase, it
// reads the user's subscriber record from RevenueCat and sets
// user_profiles.subscription from what is actually active.
//
// Product IDs (see src/lib/iap.ts):
//   App Store: mango.<plan>.<monthly|annual>
// Google Play does not go through RevenueCat: see handleGooglePlayVerify.

const APPLE_PLANS = new Set(['solo', 'family', 'startup', 'enterprise']);
// Higher plan wins when someone somehow holds two at once.
const PLAN_RANK: Record<string, number> = { solo: 1, family: 2, startup: 3, enterprise: 4 };
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function planForStoreProduct(productId: string | undefined): string | null {
  const m = /^mango\.([a-z]+)\.(monthly|annual)$/.exec(productId || '');
  return m && APPLE_PLANS.has(m[1]) ? m[1] : null;
}

// billing_provider values for plans billed by a phone store; Stripe leaves these alone.
type StoreProvider = 'apple';
const STORE_PROVIDERS = new Set<string>(['apple', 'google']);
function providerForStore(store: unknown): StoreProvider | null {
  return store === 'app_store' || store === 'mac_app_store' ? 'apple' : null;
}

function safeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const x = enc.encode(a);
  const y = enc.encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

interface AppleState {
  plan: string | null;
  provider: StoreProvider | null;
  productId: string | null;
  expiresAt: string | null;
  status: 'active' | 'trialing' | 'expired';
}

// Reads the user's App Store subscriptions from RevenueCat.
async function appleStateFor(env: Env, userId: string): Promise<AppleState> {
  const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
    headers: { Authorization: `Bearer ${env.REVENUECAT_SECRET_KEY}`, 'Content-Type': 'application/json' },
  });
  if (!res.ok) throw new Error(`RevenueCat lookup failed (${res.status})`);
  const body: any = await res.json();
  const subs: Record<string, any> = body?.subscriber?.subscriptions || {};
  const now = Date.now();
  let best: AppleState = { plan: null, provider: null, productId: null, expiresAt: null, status: 'expired' };
  for (const [productId, sub] of Object.entries(subs)) {
    const plan = planForStoreProduct(productId);
    const provider = providerForStore(sub?.store);
    if (!plan || !provider) continue;
    const expires = sub?.expires_date ? Date.parse(sub.expires_date) : NaN;
    // Billing retry: both stores keep the plan during their grace period.
    const grace = sub?.grace_period_expires_date ? Date.parse(sub.grace_period_expires_date) : NaN;
    const active = (Number.isFinite(expires) && expires > now) || (Number.isFinite(grace) && grace > now);
    if (!active || sub?.refunded_at) continue;
    if (!best.plan || PLAN_RANK[plan] > PLAN_RANK[best.plan]) {
      best = {
        plan,
        provider,
        productId,
        expiresAt: sub.expires_date || null,
        status: sub?.period_type === 'trial' ? 'trialing' : 'active',
      };
    }
  }
  return best;
}

// Applies the App Store state to the profile. An active Apple plan sets the
// plan; a lapsed one drops to free only if Apple was the account's billing
// source, so Stripe (web) and Google Play subscribers are never downgraded by this.
async function applyAppleState(db: SupabaseClient, userId: string, state: AppleState): Promise<string | null> {
  const { data: profile, error: readErr } = await db
    .from('user_profiles')
    .select('id, subscription, billing_provider, stripe_subscription_id, subscription_status')
    .eq('id', userId)
    .maybeSingle();
  if (readErr) throw new Error(`Profile read failed: ${readErr.message}`);
  if (!profile) return null;

  const now = new Date().toISOString();
  if (state.plan) {
    const update: Record<string, unknown> = {
      subscription: state.plan,
      billing_provider: state.provider,
      apple_product_id: state.productId,
      apple_expires_at: state.expiresAt,
      updated_at: now,
    };
    // Keep a live Stripe subscription's status visible; otherwise show the store's.
    if (!profile.stripe_subscription_id) update.subscription_status = state.status;
    const { error } = await db.from('user_profiles').update(update).eq('id', userId);
    if (error) throw new Error(`Profile update failed: ${error.message}`);
    return state.plan;
  }

  if (profile.billing_provider === 'apple') {
    const stripeLive = Boolean(profile.stripe_subscription_id) &&
      ['active', 'trialing', 'past_due'].includes(profile.subscription_status || '');
    const update: Record<string, unknown> = {
      billing_provider: stripeLive ? 'stripe' : null,
      apple_product_id: null,
      apple_expires_at: null,
      updated_at: now,
    };
    if (!stripeLive) {
      update.subscription = 'free';
      update.subscription_status = 'expired';
    }
    const { error } = await db.from('user_profiles').update(update).eq('id', userId);
    if (error) throw new Error(`Profile update failed: ${error.message}`);
    return stripeLive ? profile.subscription : 'free';
  }
  return profile.subscription;
}

// RevenueCat → POST /api/revenuecat/webhook, with the Authorization header
// set to REVENUECAT_WEBHOOK_SECRET in RevenueCat's webhook settings.
async function handleRevenueCatWebhook(request: Request, env: Env, db: SupabaseClient | null): Promise<Response> {
  if (!env.REVENUECAT_WEBHOOK_SECRET || !env.REVENUECAT_SECRET_KEY) return new Response('RevenueCat is not configured', { status: 503 });
  if (!db) return new Response('Database is not configured', { status: 503 });
  const auth = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!safeEqual(auth, env.REVENUECAT_WEBHOOK_SECRET.replace(/^Bearer\s+/i, ''))) {
    return new Response('Unauthorized', { status: 401 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const event = body?.event || {};
  if (event.type === 'TEST') return json({ received: true });

  // The Mango user id is the RevenueCat app user id (set at configure/logIn).
  // Anonymous ids ($RCAnonymousID:...) are skipped; aliases may carry the real one.
  const ids: string[] = [event.app_user_id, event.original_app_user_id, ...(event.aliases || [])]
    .filter((id: unknown): id is string => typeof id === 'string' && UUID_RE.test(id));
  const userIds = [...new Set(ids)];
  if (event.type === 'TRANSFER') userIds.push(...((event.transferred_to || []) as string[]).filter((id) => UUID_RE.test(id)), ...((event.transferred_from || []) as string[]).filter((id) => UUID_RE.test(id)));

  try {
    for (const userId of new Set(userIds)) {
      const state = await appleStateFor(env, userId);
      await applyAppleState(db, userId, state);
    }
  } catch (err: any) {
    // A 500 makes RevenueCat retry later.
    console.error('RevenueCat webhook failed', event.type, event.id, err?.message);
    return new Response('Webhook handling failed', { status: 500 });
  }
  return json({ received: true });
}

// The app calls this right after a purchase or restore, so the new plan
// shows at once instead of waiting for the webhook.
async function handleRevenueCatSync(env: Env, db: SupabaseClient, userId: string): Promise<Response> {
  if (!env.REVENUECAT_SECRET_KEY) return json({ error: 'In-app purchases are not set up on the server yet.' }, 503);
  try {
    const state = await appleStateFor(env, userId);
    const plan = await applyAppleState(db, userId, state);
    return json({ plan });
  } catch (err: any) {
    console.error('RevenueCat sync failed', err?.message);
    return json({ error: 'Mango could not confirm your App Store purchase yet. Please try Restore Purchases in a minute.' }, 502);
  }
}

// ---------- router ----------

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    if (!path.startsWith('/api/')) {
      return withHeaders(await env.ASSETS.fetch(request), request, false);
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...SECURITY_HEADERS, ...corsHeadersFor(request) },
      });
    }

    const handleApi = async (): Promise<Response> => {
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

      // RevenueCat calls this one with REVENUECAT_WEBHOOK_SECRET; no user token.
      if (path === '/api/revenuecat/webhook' && request.method === 'POST') {
        return await handleRevenueCatWebhook(request, env, db);
      }

      // Stripe calls this one, signed with STRIPE_WEBHOOK_SECRET; no user token.
      if (path === '/api/stripe/webhook' && request.method === 'POST') {
        return await handleWebhook(request, env, db);
      }

      // Referral clock (GET, signed in): counts and credit dates, from Stripe.
      if (path === '/api/referrals' && request.method === 'GET') {
        if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
        const authed = await userFrom(request, db);
        if (!authed) return json({ error: 'Please sign in again.' }, 401);
        return await handleReferrals(request, env, authed.id);
      }

      // Founding-offer status (GET, public): per-user countdown + real claim counts.
      if (path === '/api/founding-offer-status' && request.method === 'GET') {
        return await handleFoundingOfferStatus(request, env, db);
      }

      // Admin (GET, Isaac only): user counts and the user list. The gate is
      // in adminUser — a non-admin gets a 403 here, never the data.
      if (path === '/api/admin/overview' && request.method === 'GET') {
        if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
        const admin = await adminUser(request, db);
        if (admin instanceof Response) return admin;
        return await handleAdminOverview(request, env, db);
      }
      if (path === '/api/admin/users' && request.method === 'GET') {
        if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
        const admin = await adminUser(request, db);
        if (admin instanceof Response) return admin;
        return await handleAdminUsers(request, env, db);
      }

      // Trial countdown (GET) and cancel/resume (POST), signed in.
      if (path === '/api/subscription' && request.method === 'GET') {
        if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
        const authed = await userFrom(request, db);
        if (!authed) return json({ error: 'Please sign in again.' }, 401);
        return await handleSubscription(request, env, db, authed.id);
      }
      if (path === '/api/cancel-subscription' && request.method === 'POST') {
        if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
        const authed = await userFrom(request, db);
        if (!authed) return json({ error: 'Please sign in again.' }, 401);
        return await handleCancelSubscription(request, env, db, authed.id);
      }

      if (request.method !== 'POST') return json({ error: 'Not found' }, 404);

      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      if (!(await allowed(env.API_LIMITER, ip))) {
        return json({ error: 'Too many requests. Please try again in a minute.' }, 429);
      }

      if (!db) return json({ error: 'The server is not connected to the database yet.' }, 503);
      const authed = await userFrom(request, db);
      if (!authed) return json({ error: 'Please sign in again.' }, 401);
      const userId = authed.id;
      const isComped = await ensureCompedPlan(db, userId, authed.email);

      switch (path) {
        case '/api/ai/generate':
          return await handleGemini(request, env, userId);
        case '/api/ai/openrouter':
          return await handleOpenRouter(request, env, userId);
        case '/api/create-checkout-session':
          return await handleCheckout(request, env, db, userId, isComped);
        case '/api/create-portal-session':
          return await handlePortal(request, env, db, userId, isComped);
        case '/api/revenuecat/sync':
          return await handleRevenueCatSync(env, db, userId);
        case '/api/google-play/verify':
          return await handleGooglePlayVerify(request, env, db, userId, isComped);
        case '/api/claim-founding-offer':
          return await handleClaimFoundingOffer(request, env, db, userId);
        case '/api/admin/create-user':
          if (!isAdminEmail(authed.email)) return json({ error: 'Admin access only.' }, 403);
          return await handleAdminCreateUser(request, env, db);
        case '/api/admin/update-plan':
          if (!isAdminEmail(authed.email)) return json({ error: 'Admin access only.' }, 403);
          return await handleAdminUpdatePlan(request, env, db);
        case '/api/admin/delete-user':
          if (!isAdminEmail(authed.email)) return json({ error: 'Admin access only.' }, 403);
          return await handleAdminDeleteUser(request, env, db);
        default:
          return json({ error: 'Not found' }, 404);
      }
    };

    try {
      return withHeaders(await handleApi(), request, true);
    } catch (err: any) {
      console.error('Unhandled API error', path, err?.message);
      return withHeaders(json({ error: 'Something went wrong. Please try again.' }, 500), request, true);
    }
  },

  // Hourly cron (see wrangler.jsonc triggers): the trial-end email series
  // plus the founding-offer series. The trial series is idempotent via its
  // subscription-metadata flags, so running it hourly instead of daily never
  // re-sends an email — each step's flag is checked before sending. The
  // founding-offer series picks its step from the time remaining on each
  // run, which is why the cron has to be hourly: a daily cron could not hit
  // the +12h and +20h marks inside a 24-hour offer.
  async scheduled(_event: unknown, env: Env): Promise<void> {
    const db = supabaseFor(env);
    if (!db) {
      console.warn('Email series skipped: database is not configured');
      return;
    }
    await runTrialEmailSeries(env, db);
    await runFoundingOfferEmailSeries(env, db);
  },
};
