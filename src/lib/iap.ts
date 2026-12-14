import { apiPost } from './api';
import { isIOSApp } from './native-auth';

// Apple in-app purchases for the iPhone app, through RevenueCat.
//
// App Store rules: inside the iPhone app, paid plans are sold only with
// in-app purchase. The Android app uses Google Play Billing directly
// (src/lib/play-billing.ts, verified by /api/google-play/verify), and the web
// keeps Stripe. All of them end up in user_profiles.subscription, set by
// Mango's server, so a plan bought anywhere works everywhere.
//
// App Store Connect product IDs, one per plan and billing period:
//   mango.solo.monthly       mango.solo.annual
//   mango.family.monthly     mango.family.annual
//   mango.startup.monthly    mango.startup.annual
//   mango.enterprise.monthly mango.enterprise.annual
// The worker maps them back to plans (planForStoreProduct in worker/index.ts).

export type BillingPeriod = 'monthly' | 'annual';
export type AppStoreKind = 'apple';

/** 'apple' in the iPhone app, where plans go through RevenueCat; otherwise null. */
export function storeBilling(): AppStoreKind | null {
  return isIOSApp() ? 'apple' : null;
}

/** True in the phone apps, where plans must be bought through the store. */
export function usesStorePurchases(): boolean {
  return storeBilling() !== null;
}

export function storeProductId(planId: string, period: BillingPeriod): string {
  return `mango.${planId}.${period}`;
}

const IOS_KEY: string = import.meta.env.VITE_REVENUECAT_IOS_KEY || '';

let configuredFor: string | null = null;

async function purchases() {
  const mod = await import('@revenuecat/purchases-capacitor');
  return mod.Purchases;
}

/** Links purchases to the signed-in Mango user. Call after sign-in. */
export async function initStorePurchases(userId: string): Promise<void> {
  if (!usesStorePurchases()) return;
  const apiKey = IOS_KEY;
  if (!apiKey) {
    console.error('Mango: VITE_REVENUECAT_IOS_KEY is not set, so in-app purchases are off.');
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
  if (!pkg) throw new Error(`This plan is not available in the App Store right now. Please try again later.`);

  try {
    await Purchases.purchasePackage({ aPackage: pkg });
  } catch (err: any) {
    if (err?.userCancelled || err?.code === '1' || err?.code === 1) return 'cancelled';
    throw new Error(err?.message || 'The purchase did not go through. You were not charged.');
  }
  await syncStorePlan();
  return 'purchased';
}

/** Restores earlier App Store purchases (required by Apple). */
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

/** Apple's own page for changing or cancelling App Store subscriptions. */
export const APPLE_MANAGE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
