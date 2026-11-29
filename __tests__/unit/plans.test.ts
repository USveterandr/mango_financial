import {
  PAID_TIERS,
  PRODUCT_IDS,
  SCAN_LIMITS,
  TRIAL_DAYS,
  canScan,
  effectiveTier,
  resolveActiveTier,
  scanLimitFor,
  scansRemaining,
  tierFromEntitlementIds,
} from '@/core/plans';

const NOW = Date.parse('2026-12-01T00:00:00Z');
const DAY = 86_400_000;
const iso = (offsetDays: number) => new Date(NOW + offsetDays * DAY).toISOString();

describe('plans', () => {
  test('trial is 7 days and every paid tier has a product id', () => {
    expect(TRIAL_DAYS).toBe(7);
    for (const t of PAID_TIERS) expect(PRODUCT_IDS[t]).toMatch(/^mango_/);
  });

  test('scan limits', () => {
    expect(scanLimitFor('free')).toBe(10);
    expect(scanLimitFor('solo')).toBe(30);
    expect(SCAN_LIMITS.enterprise).toBeNull();
    expect(canScan('free', 9)).toBe(true);
    expect(canScan('free', 10)).toBe(false);
    expect(canScan('enterprise', 100000)).toBe(true);
    expect(scansRemaining('solo', 5)).toBe(25);
    expect(scansRemaining('family', 5)).toBeNull();
  });

  test('effectiveTier downgrades only after expiry + grace', () => {
    expect(effectiveTier('solo', iso(1), NOW)).toBe('solo');
    expect(effectiveTier('solo', iso(-2), NOW)).toBe('solo'); // inside 3-day grace
    expect(effectiveTier('solo', iso(-4), NOW)).toBe('free');
    expect(effectiveTier('free', null, NOW)).toBe('free');
  });

  test('tierFromEntitlementIds picks the highest', () => {
    expect(tierFromEntitlementIds(['solo', 'startup'])).toBe('startup');
    expect(tierFromEntitlementIds([])).toBe('free');
  });

  test('resolveActiveTier reads RevenueCat subscriber data', () => {
    const sub = {
      entitlements: { family: { expires_date: iso(5), product_identifier: 'mango_family_monthly' } },
      subscriptions: { mango_family_monthly: { period_type: 'trial' } },
    };
    expect(resolveActiveTier(sub, NOW)).toEqual({ tier: 'family', expiresAt: iso(5), isTrial: true });

    const expired = { entitlements: { solo: { expires_date: iso(-1) } } };
    expect(resolveActiveTier(expired, NOW).tier).toBe('free');
    expect(resolveActiveTier(null, NOW).tier).toBe('free');
  });
});
