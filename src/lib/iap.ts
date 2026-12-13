import { apiPost } from './api';
import { isIOSApp } from './native-auth';

// Apple in-app purchases for the iPhone app, through RevenueCat.
//
// App Store rules: inside the iPhone app, paid plans are sold only with
// in-app purchase (not Stripe). The web and Android keep Stripe checkout.
// Both end up in the same place: Mango's server sets user_profiles.subscription
// (the RevenueCat webhook and /api/revenuecat/sync for Apple, the Stripe
// webhook for the web), so a plan bought anywhere works everywhere.
//
// App Store Connect product IDs, one per plan and billing period:
//   mango.solo.monthly       mango.solo.annual
//   mango.family.monthly     mango.family.annual
//   mango.startup.monthly    mango.startup.annual
//   mango.enterprise.monthly mango.enterprise.annual
// The worker maps them back to plans (planForAppleProduct in worker/index.ts).

export type BillingPeriod = 'monthly' | 'annual';

export function appleProductId(planId: string, period: BillingPeriod): string {
  return `mango.${planId}.${period}`;
}

const IOS_KEY: string = import.meta.env.VITE_REVENUECAT_IOS_KEY || '';

/** True in the iPhone app, where plans must be bought with Apple. */
export function usesApplePurchases(): boolean {
  return isIOSApp();
}

let configuredFor: string | null = null;

async function purchases() {
  const mod = await import('@revenuecat/purchases-capacitor');
  return mod.Purchases;
}

/** Links purchases to the signed-in Mango user. Call after sign-in. */
export async function initApplePurchases(userId: string): Promise<void> {
  if (!usesApplePurchases()) return;
  if (!IOS_KEY) {
    console.error('Mango: VITE_REVENUECAT_IOS_KEY is not set, so in-app purchases are off.');
    return;
  }
  const Purchases = await purchases();
  if (configuredFor === null) {
    await Purchases.configure({ apiKey: IOS_KEY, appUserID: userId });
  } else if (configuredFor !== userId) {
    await Purchases.logIn({ appUserID: userId });
  }
  configuredFor = userId;
}

/** Call on sign-out so the next person on this phone gets their own purchases. */
export async function resetApplePurchases(): Promise<void> {
  if (!usesApplePurchases() || configuredFor === null) return;
  try {
    const Purchases = await purchases();
    await Purchases.logOut();
  } catch {
    // Already anonymous: nothing to do.
  }
  configuredFor = null;
}

/** App Store prices for each product, in the shopper's own currency. */
export async function applePrices(): Promise<Record<string, string>> {
  if (!usesApplePurchases() || configuredFor === null) return {};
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

/** Buys a plan with Apple, then has the server confirm it with RevenueCat. */
export async function buyPlanWithApple(planId: string, period: BillingPeriod): Promise<PurchaseOutcome> {
  if (configuredFor === null) throw new Error('In-app purchases are not ready yet. Please try again in a moment.');
  const Purchases = await purchases();
  const productId = appleProductId(planId, period);
  const offerings = await Purchases.getOfferings();
  const pkg = Object.values(offerings.all || {})
    .flatMap((o) => o.availablePackages)
    .find((p) => p.product.identifier === productId);
  if (!pkg) throw new Error('This plan is not available in the App Store right now. Please try again later.');

  try {
    await Purchases.purchasePackage({ aPackage: pkg });
  } catch (err: any) {
    if (err?.userCancelled || err?.code === '1' || err?.code === 1) return 'cancelled';
    throw new Error(err?.message || 'The purchase did not go through. You were not charged.');
  }
  await syncApplePlan();
  return 'purchased';
}

/** Restores earlier App Store purchases (required by Apple). */
export async function restoreApplePurchases(): Promise<void> {
  if (configuredFor === null) throw new Error('In-app purchases are not ready yet. Please try again in a moment.');
  const Purchases = await purchases();
  await Purchases.restorePurchases();
  await syncApplePlan();
}

/** Asks the server to read this user's App Store subscription and set their plan. */
export async function syncApplePlan(): Promise<{ plan?: string }> {
  return apiPost<{ plan?: string }>('/api/revenuecat/sync', {});
}

/** Apple's own page for changing or cancelling App Store subscriptions. */
export const APPLE_MANAGE_SUBSCRIPTIONS_URL = 'https://apps.apple.com/account/subscriptions';
