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
  purchaseSubscription(options: { productId: string; basePlanId: string; userId?: string }): Promise<PlayBillingPurchase>;
  restorePurchases(): Promise<{ purchases: PlayBillingPurchase[] }>;
}

const PlayBilling = registerPlugin<PlayBillingPluginInterface>('PlayBilling');

// Google Play sells one subscription, mango_pro (Mango at Solo pricing), with
// two base plans. These ids must match Play Console exactly.
export const PLAY_PRODUCT_ID = 'mango_pro';
export const PLAY_BASE_PLANS = { monthly: 'monthly', annual: 'annual' } as const;
export type BillingPeriod = keyof typeof PLAY_BASE_PLANS;

export function isNativeAndroid(): boolean {
  if (typeof window === 'undefined') return false;
  if (Capacitor.isNativePlatform()) {
    return Capacitor.getPlatform() === 'android';
  }
  return window.location.protocol === 'capacitor:' && /android/i.test(navigator.userAgent);
}

/** mango_pro is Mango (the Solo plan). Anything else is not ours. */
export function planFromPlayProductId(productId: string): PlanId | null {
  return productId === PLAY_PRODUCT_ID ? 'solo' : null;
}

export async function queryGooglePlaySubscriptions(): Promise<PlayBillingProduct[]> {
  const res = await PlayBilling.querySubscriptions({ productIds: [PLAY_PRODUCT_ID] });
  return res.products || [];
}

export async function purchaseWithGooglePlay(
  billingPeriod: BillingPeriod,
  userId?: string,
): Promise<PlayBillingPurchase> {
  return await PlayBilling.purchaseSubscription({
    productId: PLAY_PRODUCT_ID,
    basePlanId: PLAY_BASE_PLANS[billingPeriod],
    userId,
  });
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
