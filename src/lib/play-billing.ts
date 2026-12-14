import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PlanId } from '../config/plans';

export const GOOGLE_PLAY_PACKAGE_NAME = 'com.mangofinance.app';
export const GOOGLE_PLAY_SUBSCRIPTIONS_URL = `https://play.google.com/store/account/subscriptions?package=${GOOGLE_PLAY_PACKAGE_NAME}`;

export interface PlayBillingPurchase {
  purchaseToken: string;
  productId: string;
  orderId: string;
  purchaseState: number;
  acknowledged: boolean;
  purchaseTime?: number;
}

export interface PlayBillingProduct {
  productId: string;
  title: string;
  description: string;
  offerToken?: string;
  formattedPrice?: string;
  priceCurrencyCode?: string;
  priceAmountMicros?: number;
}

interface PlayBillingPluginInterface {
  isAvailable(): Promise<{ available: boolean; reason?: string }>;
  querySubscriptions(options: { productIds: string[] }): Promise<{ products: PlayBillingProduct[] }>;
  purchaseSubscription(options: { productId: string; userId?: string }): Promise<PlayBillingPurchase>;
  restorePurchases(): Promise<{ purchases: PlayBillingPurchase[] }>;
}

const PlayBilling = registerPlugin<PlayBillingPluginInterface>('PlayBilling');

const PLAN_TO_PLAY_PRODUCT: Record<string, { monthly: string; annual: string }> = {
  solo: { monthly: 'mango_solo_monthly', annual: 'mango_solo_annual' },
  family: { monthly: 'mango_family_monthly', annual: 'mango_family_annual' },
  startup: { monthly: 'mango_startup_monthly', annual: 'mango_startup_annual' },
  enterprise: { monthly: 'mango_enterprise_monthly', annual: 'mango_enterprise_annual' },
};

export const ALL_PLAY_PRODUCT_IDS: string[] = Object.values(PLAN_TO_PLAY_PRODUCT).flatMap((p) => [
  p.monthly,
  p.annual,
]);

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) {
    return Capacitor.getPlatform() === 'android';
  }
  return window.location.protocol === 'capacitor:' && /android/i.test(navigator.userAgent);
}

export function playProductIdFor(planId: string, billingPeriod: 'monthly' | 'annual'): string | null {
  const entry = PLAN_TO_PLAY_PRODUCT[planId];
  if (!entry) return null;
  return billingPeriod === 'annual' ? entry.annual : entry.monthly;
}

export function planFromPlayProductId(
  productId: string,
): { planId: PlanId; billingPeriod: 'monthly' | 'annual' } | null {
  for (const [planId, ids] of Object.entries(PLAN_TO_PLAY_PRODUCT)) {
    if (ids.monthly === productId) return { planId: planId as PlanId, billingPeriod: 'monthly' };
    if (ids.annual === productId) return { planId: planId as PlanId, billingPeriod: 'annual' };
  }
  return null;
}

export async function queryGooglePlaySubscriptions(): Promise<PlayBillingProduct[]> {
  const res = await PlayBilling.querySubscriptions({ productIds: ALL_PLAY_PRODUCT_IDS });
  return res.products || [];
}

export async function purchaseWithGooglePlay(
  planId: string,
  billingPeriod: 'monthly' | 'annual',
  userId?: string,
): Promise<PlayBillingPurchase> {
  const productId = playProductIdFor(planId, billingPeriod);
  if (!productId) {
    throw new Error(`No Google Play subscription configured for plan "${planId}".`);
  }
  return await PlayBilling.purchaseSubscription({ productId, userId });
}

export async function restoreGooglePlayPurchases(): Promise<PlayBillingPurchase[]> {
  const res = await PlayBilling.restorePurchases();
  return res.purchases || [];
}

export function openGooglePlaySubscriptions(): void {
  const win = window.open(GOOGLE_PLAY_SUBSCRIPTIONS_URL, '_blank', 'noopener,noreferrer');
  if (!win) {
    window.location.href = GOOGLE_PLAY_SUBSCRIPTIONS_URL;
  }
}
