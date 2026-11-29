// Supabase Edge Function: revenuecat-webhook
//
// RevenueCat calls this on every purchase / renewal / cancellation / expiry.
// We do NOT trust the event body to decide entitlements. The event only tells us WHICH customer
// changed; we then ask RevenueCat's REST API what that customer currently has and write the
// result to public.profiles with the service role. This is the only code path that may set a
// paid tier (the app's database role has no UPDATE right on those columns).
//
// Secrets (supabase secrets set ...):
//   REVENUECAT_WEBHOOK_AUTH  exact value of the "Authorization header" set in the RevenueCat webhook
//   REVENUECAT_SECRET_KEY    RevenueCat SECRET API key (sk_...), never the public SDK key
//   SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { resolveActiveTier, type RcSubscriberLike } from '../_shared/plans.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

async function fetchSubscriber(appUserId: string, secretKey: string): Promise<RcSubscriberLike> {
  const res = await fetch(
    `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(appUserId)}`,
    { headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' } }
  );
  if (!res.ok) throw new Error(`RevenueCat lookup failed (${res.status})`);
  const data = await res.json();
  return (data?.subscriber ?? {}) as RcSubscriberLike;
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' });

  const expected = Deno.env.get('REVENUECAT_WEBHOOK_AUTH') ?? '';
  const secretKey = Deno.env.get('REVENUECAT_SECRET_KEY') ?? '';
  if (!expected || !secretKey) return json(500, { error: 'Webhook secrets are not configured' });

  const provided = req.headers.get('Authorization') ?? '';
  if (!safeEqual(provided, expected)) return json(401, { error: 'Unauthorized' });

  let event: Record<string, unknown>;
  try {
    event = ((await req.json()) as { event?: Record<string, unknown> }).event ?? {};
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }

  if (event.type === 'TEST') return json(200, { ok: true, test: true });

  // Customers affected: the one in the event, plus both sides of a TRANSFER.
  const ids = new Set<string>();
  for (const key of ['app_user_id', 'original_app_user_id']) {
    if (typeof event[key] === 'string') ids.add(event[key] as string);
  }
  for (const key of ['transferred_from', 'transferred_to']) {
    const list = event[key];
    if (Array.isArray(list)) for (const v of list) if (typeof v === 'string') ids.add(v);
  }
  const userIds = [...ids].filter((id) => UUID_RE.test(id)); // ignore $RCAnonymousID:* etc.
  if (userIds.length === 0) return json(200, { ok: true, ignored: 'no Mango user id' });

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
  );

  try {
    const now = Date.now();
    for (const userId of userIds) {
      const plan = resolveActiveTier(await fetchSubscriber(userId, secretKey), now);
      const { error } = await supabase
        .from('profiles')
        .update({
          subscription_tier: plan.tier,
          subscription_expires_at: plan.expiresAt,
          subscription_is_trial: plan.isTrial,
          rc_app_user_id: userId,
        })
        .eq('id', userId);
      if (error) throw new Error(error.message);
    }
    return json(200, { ok: true, updated: userIds.length });
  } catch (err) {
    // 500 makes RevenueCat retry the webhook later.
    return json(500, { error: err instanceof Error ? err.message : 'Webhook failed' });
  }
});
