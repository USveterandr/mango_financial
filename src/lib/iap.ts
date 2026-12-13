import { apiPost } from './api';
import { isAndroidApp, isIOSApp } from './native-auth';

// In-app purchases for the phone apps, through RevenueCat.
//
// Store rules: inside the iPhone app paid plans are sold only with Apple
// in-app purchase, and inside the Android app only with Google Play billing.
// The web keeps Stripe checkout. All three end up in the same place: Mango's
// server sets user_profiles.subscription (the RevenueCat webhook and
// /api/revenuecat/sync for the stores, the Stripe webhook for the web), so a
// plan bought anywhere works everywhere.
//
// App Store Connect product IDs, one per plan and billing period:
//   mango.solo.monthly       mango.solo.annual
//   mango.family.monthly     mango.family.annual
//   mango.startup.monthly    mango.startup.annual
//   mango.enterprise.monthly mango.enterprise.annual
//
// Google Play: one subscription per plan (mango.solo, mango.family,
// mango.startup, mango.enterprise), each with two base plans, "monthly" and
// "annual". RevenueCat names those products mango.solo:monthly and so on.
//
// The worker maps both kinds back to plans (planForStoreProduct in worker/index.ts).

export type BillingPeriod = 'monthly' | 'annual';
export type AppStoreKind = 'apple' | 'google';

/** Which phone store bills plans here, or null on the web (Stripe). */
export function storeBilling(): AppStoreKind | null {
  if (isIOSApp()) return 'apple';
  if (isAndroidApp()) return 'google';
  return null;
}

/** True in the phone apps, where plans must be bought through the store. */
export function usesStorePurchases(): boolean {
  return storeBilling() !== null;
}

export function storeProductId(planId: string, period: BillingPeriod): string {
  return storeBilling() === 'google' ? `mango.${planId}:${period}` : `mango.${planId}.${period}`;
}

const IOS_KEY: string = import.meta.env.VITE_REVENUECAT_IOS_KEY || '';
const ANDROID_KEY: string = import.meta.env.VITE_REVENUECAT_ANDROID_KEY || '';

function storeName(): string {
  return storeBilling() === 'google' ? 'Google Play' : 'the App Store';
}

let configuredFor: string | null = null;

async function purchases() {
  const mod = await import('@revenuecat/purchases-capacitor');
  return mod.Purchases;
}

/** Links purchases to the signed-in Mango user. Call after sign-in. */
export async function initStorePurchases(userId: string): Promise<void> {
  const store = storeBilling();
  if (!store) return;
  const apiKey = store === 'google' ? ANDROID_KEY : IOS_KEY;
  if (!apiKey) {
    const name = store === 'google' ? 'VITE_REVENUECAT_ANDROID_KEY' : 'VITE_REVENUECAT_IOS_KEY';
    console.error(`Mango: ${name} is not set, so in-app purchases are off.`);
    return;
  }
  const Purchases = await purchases();
  if (configuredFor === null) {
    await Purchases.configure({ apiKey, appUserID: userId });
  } else if (configuredFor !== userId) {
    await Purchases.logIn({ appUserID: userId });
  }
  configuredFor = userId;
}

/** Call on sign-out so the next person on this phone gets their own purchases. */
export async function resetStorePurchases(): Promise<void> {
  if (!usesStorePurchases() || configuredFor === null) return;
  try {
    const Purchases = await purchases();
    await Purchases.logOut();
  } catch {
    // Already anonymous: nothing to do.
  }
  configuredFor = null;
}

/** Store prices for each product, in the shopper's own currency. */
export async function storePrices(): Promise<Record<string, string>> {
  if (!usesStorePurchases() || configuredFor === null) return {};
  const Purchases = await purchases();
  const offerings = await Purchases.getOfferings();
  const prices: Record<string, string> = {};
  for (const offering of Object.values(offerings.all || {})) {
    for (const pkg of offering.availablePackages) {
      prices[pkg.product.identifier] = pkg.product.priceString;
    }
  }
  return prices;
}

export type PurchaseOutcome = 'purchased' | 'cancelled';

/** Buys a plan through the phone's store, then has the server confirm it with RevenueCat. */
export async function buyPlanInStore(planId: string, period: BillingPeriod): Promise<PurchaseOutcome> {
  if (configuredFor === null) throw new Error('In-app purchases are not ready yet. Please try again in a moment.');
  const Purchases = await purchases();
  const productId = storeProductId(planId, period);
  const offerings = await Purchases.getOfferings();
  const pkg = Object.values(offerings.all || {})
    .flatMap((o) => o.availablePackages)
    .find((p) => p.product.identifier === productId);
  if (!pkg) throw new Error(`This plan is not available in ${storeName()} right now. Please try again later.`);

  try {
    await Purchases.purchasePackage({ aPackage: pkg });
  } catch (err: any) {
    if (err?.userCancelled || err?.code === '1' || err?.code === 1) return 'cancelled';
    throw new Error(err?.message || 'The purchase did not go through. You were not charged.');
  }
  await syncStorePlan();
  return 'purchased';
}

/** Restores earlier store purchases (required by Apple, offered on Android too). */
export async function restoreStorePurchases(): Promise<void> {
  if (configuredFor === null) throw new Error('In-app purchases are not ready yet. Please try again in a moment.');
  const Purchases = await purchases();
  await Purchases.restorePurchases();
  await syncStorePlan();
}

/** Asks the server to read this user's store subscription and set their plan. */
export async function syncStorePlan(): Promise<{ plan?: string }> {
  return apiPost<{ plan?: string }>('/api/revenuecat/sync', {});
}

/** Each store's own page for changing or cancelling subscriptions. */
export const APPLE_MANAGE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
export const GOOGLE_MANAGE_SUBSCRIPTIONS_URL = 'https://play.google.com/store/account/subscriptions?package=com.mangofinance.app';
