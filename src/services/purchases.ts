// RevenueCat wrapper. The app never grants itself a paid plan: a purchase only tells RevenueCat,
// RevenueCat calls our webhook, and the webhook writes the tier. After a purchase we re-read the
// profile from Supabase (with a short retry while the webhook lands).
import { Platform } from 'react-native';
import {
  ENTITLEMENT_IDS,
  PAID_TIERS,
  PRODUCT_IDS,
  TRIAL_DAYS,
  type PaidTier,
} from '@/core/plans';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Pkg = any;

export interface PlanOffer {
  tier: PaidTier;
  pkg: Pkg;
  priceString: string;
  /** e.g. 7 for "7 days free", null when the store reports no free trial for this user. */
  trialDays: number | null;
}

let configured = false;

function apiKey(): string | undefined {
  return Platform.OS === 'ios'
    ? process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_IOS
    : process.env.EXPO_PUBLIC_REVENUECAT_API_KEY_ANDROID;
}

function sdk() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('react-native-purchases').default;
}

export function purchasesAvailable(): boolean {
  return Platform.OS !== 'web' && !!apiKey();
}

/** Call once the user is signed in. The RevenueCat app user id MUST be the Supabase user id. */
export async function initPurchases(userId: string): Promise<void> {
  if (!purchasesAvailable() || !userId) return;
  const Purchases = sdk();
  if (!configured) {
    Purchases.configure({ apiKey: apiKey(), appUserID: userId });
    configured = true;
  } else {
    await Purchases.logIn(userId);
  }
}

export async function signOutPurchases(): Promise<void> {
  if (!configured) return;
  try {
    await sdk().logOut();
  } catch {
    // already anonymous
  }
}

function trialDaysOf(pkg: Pkg): number | null {
  const intro = pkg?.product?.introPrice;
  if (!intro || intro.price !== 0) return null;
  const units = Number(intro.periodNumberOfUnits);
  const unit = String(intro.periodUnit ?? '').toUpperCase();
  if (unit === 'DAY') return units;
  if (unit === 'WEEK') return units * 7;
  return null;
}

/** Only tiers whose store product exists in the current RevenueCat offering are returned. */
export async function loadOffers(): Promise<PlanOffer[]> {
  if (!purchasesAvailable() || !configured) return [];
  const offerings = await sdk().getOfferings();
  const packages: Pkg[] = offerings?.current?.availablePackages ?? [];
  const offers: PlanOffer[] = [];
  for (const tier of PAID_TIERS) {
    const pkg = packages.find((p) => {
      const id: string = p?.product?.identifier ?? '';
      return id === PRODUCT_IDS[tier] || id.startsWith(`${PRODUCT_IDS[tier]}:`);
    });
    if (!pkg) continue;
    offers.push({
      tier,
      pkg,
      priceString: pkg.product.priceString,
      trialDays: trialDaysOf(pkg) ?? null,
    });
  }
  return offers;
}

export type PurchaseResult = 'purchased' | 'cancelled';

export async function purchase(offer: PlanOffer): Promise<PurchaseResult> {
  try {
    const { customerInfo } = await sdk().purchasePackage(offer.pkg);
    return customerInfo?.entitlements?.active?.[ENTITLEMENT_IDS[offer.tier]] ? 'purchased' : 'cancelled';
  } catch (err) {
    if ((err as { userCancelled?: boolean })?.userCancelled) return 'cancelled';
    throw err;
  }
}

/** Returns true if the store reports at least one active Mango entitlement. */
export async function restore(): Promise<boolean> {
  const info = await sdk().restorePurchases();
  const active = info?.entitlements?.active ?? {};
  return PAID_TIERS.some((t) => !!active[ENTITLEMENT_IDS[t]]);
}

export { TRIAL_DAYS };
