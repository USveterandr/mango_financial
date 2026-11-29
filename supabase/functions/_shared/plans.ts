// Single source of truth for Mango's subscription tiers.
// Pure TypeScript with NO imports so it runs unchanged in the app (Metro/Jest)
// and in Supabase Edge Functions (Deno). Do not add imports or Deno/RN globals here.

export const TIERS = ['free', 'solo', 'family', 'startup', 'enterprise'] as const;
export type PlanTier = (typeof TIERS)[number];
export type PaidTier = Exclude<PlanTier, 'free'>;
export const PAID_TIERS: readonly PaidTier[] = ['solo', 'family', 'startup', 'enterprise'];

/** Free trial length configured on every store product (App Store Connect / Play Console). */
export const TRIAL_DAYS = 7;

/** Document scans allowed per calendar month. null = unlimited. */
export const SCAN_LIMITS: Record<PlanTier, number | null> = {
  free: 10,
  solo: 30,
  family: null,
  startup: null,
  enterprise: null,
};

/** RevenueCat entitlement identifiers: one per tier, same string as the tier id. */
export const ENTITLEMENT_IDS: Record<PaidTier, string> = {
  solo: 'solo',
  family: 'family',
  startup: 'startup',
  enterprise: 'enterprise',
};

/** Store product identifiers. Create these exact IDs in App Store Connect AND Google Play. */
export const PRODUCT_IDS: Record<PaidTier, string> = {
  solo: 'mango_solo_monthly',
  family: 'mango_family_monthly',
  startup: 'mango_startup_monthly',
  enterprise: 'mango_enterprise_monthly',
};

/** Extra days a paid tier is honoured after its recorded expiry, in case a webhook is late. */
export const EXPIRY_GRACE_DAYS = 3;

export function isPlanTier(value: unknown): value is PlanTier {
  return typeof value === 'string' && (TIERS as readonly string[]).includes(value);
}

export function isPaidTier(tier: PlanTier): tier is PaidTier {
  return tier !== 'free';
}

export function scanLimitFor(tier: PlanTier): number | null {
  return SCAN_LIMITS[tier];
}

export function canScan(tier: PlanTier, usedThisMonth: number): boolean {
  const limit = SCAN_LIMITS[tier];
  return limit === null || usedThisMonth < limit;
}

/** Scans left this month, or null when unlimited. */
export function scansRemaining(tier: PlanTier, usedThisMonth: number): number | null {
  const limit = SCAN_LIMITS[tier];
  return limit === null ? null : Math.max(0, limit - usedThisMonth);
}

/** Highest paid tier found in a list of active entitlement ids, else 'free'. */
export function tierFromEntitlementIds(ids: readonly string[]): PlanTier {
  let best: PlanTier = 'free';
  for (const tier of PAID_TIERS) {
    if (ids.includes(ENTITLEMENT_IDS[tier])) best = tier;
  }
  return best;
}

/** A paid tier whose recorded expiry (plus grace) has passed is treated as free. */
export function effectiveTier(
  tier: PlanTier,
  expiresAtIso: string | null | undefined,
  nowMs: number
): PlanTier {
  if (!isPaidTier(tier)) return 'free';
  if (!expiresAtIso) return tier; // lifetime / no expiry recorded
  const expiresMs = Date.parse(expiresAtIso);
  if (Number.isNaN(expiresMs)) return 'free';
  return nowMs <= expiresMs + EXPIRY_GRACE_DAYS * 86_400_000 ? tier : 'free';
}

/** Shape of the parts of a RevenueCat REST v1 `subscriber` object we read. */
export interface RcSubscriberLike {
  entitlements?: Record<string, { expires_date: string | null; product_identifier?: string } | undefined>;
  subscriptions?: Record<string, { period_type?: string; expires_date?: string | null } | undefined>;
}

export interface ResolvedPlan {
  tier: PlanTier;
  expiresAt: string | null;
  isTrial: boolean;
}

/** Work out what a customer currently has, from RevenueCat's own record of them. */
export function resolveActiveTier(subscriber: RcSubscriberLike | null | undefined, nowMs: number): ResolvedPlan {
  const active: { tier: PaidTier; expiresAt: string | null; productId?: string }[] = [];
  for (const tier of PAID_TIERS) {
    const ent = subscriber?.entitlements?.[ENTITLEMENT_IDS[tier]];
    if (!ent) continue;
    const expiresMs = ent.expires_date ? Date.parse(ent.expires_date) : Infinity;
    if (expiresMs > nowMs) active.push({ tier, expiresAt: ent.expires_date, productId: ent.product_identifier });
  }
  if (active.length === 0) return { tier: 'free', expiresAt: null, isTrial: false };
  const top = active[active.length - 1]; // PAID_TIERS is ordered low -> high
  const sub = top.productId ? subscriber?.subscriptions?.[top.productId] : undefined;
  return { tier: top.tier, expiresAt: top.expiresAt, isTrial: sub?.period_type === 'trial' };
}
