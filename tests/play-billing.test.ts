import { describe, expect, it, vi } from 'vitest';

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => false, getPlatform: () => 'web' },
  registerPlugin: () => ({}),
}));

import { PLAY_BASE_PLANS, PLAY_PRODUCT_ID, planFromPlayProductId } from '../src/lib/play-billing';

describe('Google Play product', () => {
  it('sells exactly the product that exists in Play Console', () => {
    expect(PLAY_PRODUCT_ID).toBe('mango_pro');
    expect(PLAY_BASE_PLANS).toEqual({ monthly: 'monthly', annual: 'annual' });
  });
  it('maps mango_pro to Mango (solo) and nothing else', () => {
    expect(planFromPlayProductId('mango_pro')).toBe('solo');
    expect(planFromPlayProductId('mango_family_monthly')).toBeNull();
    expect(planFromPlayProductId('')).toBeNull();
  });
});
