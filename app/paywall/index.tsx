import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMangoStore } from '@/stores/useMangoStore';
import { MANGO_COLORS } from '@/constants/theme';
import { effectiveTier, SCAN_LIMITS, TRIAL_DAYS, type PaidTier } from '@/core/plans';
import {
  initPurchases,
  loadOffers,
  purchase,
  purchasesAvailable,
  restore,
  type PlanOffer,
} from '@/services/purchases';

const TIER_NAMES: Record<PaidTier, string> = {
  solo: 'Solo',
  family: 'Family',
  startup: 'Startup',
  enterprise: 'Enterprise',
};

function scansText(tier: PaidTier): string {
  const limit = SCAN_LIMITS[tier];
  return limit === null ? 'Unlimited document scans' : `${limit} document scans / month`;
}

export default function PaywallScreen() {
  const router = useRouter();
  const profile = useMangoStore((s) => s.profile);
  const refreshProfile = useMangoStore((s) => s.refreshProfile);
  const currentTier = effectiveTier(profile.subscription_tier, profile.subscription_expires_at, Date.now());

  const [offers, setOffers] = useState<PlanOffer[]>([]);
  const [selected, setSelected] = useState<PaidTier | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (profile.id) await initPurchases(profile.id);
        const list = await loadOffers();
        if (!alive) return;
        setOffers(list);
        setSelected(list[0]?.tier ?? null);
      } catch {
        // offers stay empty; screen shows the unavailable state
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [profile.id]);

  // The webhook writes the plan a moment after the store confirms; poll briefly for it.
  const waitForPlan = useCallback(async () => {
    for (let i = 0; i < 6; i++) {
      await refreshProfile();
      const p = useMangoStore.getState().profile;
      if (effectiveTier(p.subscription_tier, p.subscription_expires_at, Date.now()) !== 'free') return true;
      await new Promise((r) => setTimeout(r, 1500));
    }
    return false;
  }, [refreshProfile]);

  const handlePurchase = async () => {
    const offer = offers.find((o) => o.tier === selected);
    if (!offer || busy) return;
    setBusy(true);
    try {
      const result = await purchase(offer);
      if (result === 'cancelled') return;
      const ok = await waitForPlan();
      Alert.alert(
        ok ? 'You are all set' : 'Purchase received',
        ok
          ? `Your ${TIER_NAMES[offer.tier]} plan is active.`
          : 'Your purchase is being confirmed. Your plan will appear shortly; if it does not, tap Restore Purchases.',
        [{ text: 'Done', onPress: () => router.back() }]
      );
    } catch {
      Alert.alert('Purchase failed', 'The store could not complete the purchase. You have not been charged.');
    } finally {
      setBusy(false);
    }
  };

  const handleRestore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const found = await restore();
      if (found) await waitForPlan();
      Alert.alert(
        found ? 'Purchases restored' : 'Nothing to restore',
        found
          ? 'Your subscription has been restored.'
          : 'We did not find an active subscription on this App Store / Google Play account.'
      );
    } catch {
      Alert.alert('Restore failed', 'Please try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  const selectedOffer = offers.find((o) => o.tier === selected);
  const storeName = Platform.OS === 'ios' ? 'Apple ID' : 'Google Play';

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.iconCircle}>
          <Ionicons name="sparkles" size={34} color={MANGO_COLORS.bgPrimary} />
        </View>
        <Text style={styles.title}>Choose your Mango plan</Text>
        <Text style={styles.subtitle}>
          Start with a {TRIAL_DAYS}-day free trial. Cancel anytime in your {storeName} settings.
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color={MANGO_COLORS.mangoAmber} style={{ marginVertical: 40 }} />
      ) : offers.length === 0 ? (
        <View style={styles.featureList}>
          <Text style={styles.featureTitle}>Plans are not available right now</Text>
          <Text style={styles.featureDesc}>
            {purchasesAvailable()
              ? 'Check your connection and try again. If you already subscribed, tap Restore Purchases below.'
              : 'In-app purchases are not configured in this build.'}
          </Text>
        </View>
      ) : (
        <View style={styles.plansColumn}>
          {offers.map((o) => (
            <Pressable
              key={o.tier}
              accessibilityRole="radio"
              accessibilityState={{ selected: selected === o.tier }}
              style={[styles.planCard, selected === o.tier && styles.planCardActive]}
              onPress={() => setSelected(o.tier)}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.planName}>{TIER_NAMES[o.tier]}</Text>
                <Text style={styles.planSub}>{scansText(o.tier)}</Text>
                {o.trialDays ? (
                  <Text style={styles.saveTag}>{o.trialDays}-DAY FREE TRIAL</Text>
                ) : null}
              </View>
              <Text style={styles.planPrice}>{o.priceString} / month</Text>
            </Pressable>
          ))}
        </View>
      )}

      {offers.length > 0 && (
        <Pressable
          style={[styles.subscribeBtn, (busy || !selectedOffer) && { opacity: 0.6 }]}
          disabled={busy || !selectedOffer}
          onPress={() => {
            void handlePurchase();
          }}
        >
          {busy ? (
            <ActivityIndicator color={MANGO_COLORS.bgPrimary} />
          ) : (
            <Text style={styles.subscribeBtnText}>
              {currentTier === selected
                ? 'Current plan'
                : selectedOffer?.trialDays
                  ? `Start ${selectedOffer.trialDays}-day free trial`
                  : 'Subscribe'}
            </Text>
          )}
        </Pressable>
      )}

      <View style={styles.footerLinks}>
        <Pressable onPress={() => void handleRestore()}>
          <Text style={styles.footerLinkText}>Restore Purchases</Text>
        </Pressable>
        <Text style={styles.dot}>•</Text>
        <Pressable onPress={() => router.push('/legal/privacy')}>
          <Text style={styles.footerLinkText}>Privacy Policy</Text>
        </Pressable>
        <Text style={styles.dot}>•</Text>
        <Pressable onPress={() => router.push('/legal/terms')}>
          <Text style={styles.footerLinkText}>Terms</Text>
        </Pressable>
      </View>

      <Text style={styles.disclosure}>
        {selectedOffer?.trialDays
          ? `Free for ${selectedOffer.trialDays} days, then ${selectedOffer.priceString} per month. `
          : ''}
        Payment is charged to your {storeName} account at confirmation of purchase (after any free
        trial). The subscription renews automatically unless cancelled at least 24 hours before the
        end of the current period. Manage or cancel in your {storeName} account settings.
      </Text>
      <Pressable
        onPress={() => {
          void Linking.openURL(
            Platform.OS === 'ios'
              ? 'https://apps.apple.com/account/subscriptions'
              : 'https://play.google.com/store/account/subscriptions'
          );
        }}
      >
        <Text style={[styles.footerLinkText, { textAlign: 'center', marginTop: 8 }]}>
          Manage subscription
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 20, paddingBottom: 40 },
  hero: { alignItems: 'center', marginBottom: 24 },
  iconCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: MANGO_COLORS.mangoAmber,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 26,
    fontWeight: '900',
  },
  subtitle: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 20,
  },
  featureList: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    gap: 14,
    marginBottom: 20,
  },
  featureRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  featureTextCol: { flex: 1 },
  featureTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  featureDesc: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  plansColumn: { gap: 12, marginBottom: 20 },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 2,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  planCardActive: {
    borderColor: MANGO_COLORS.mangoAmber,
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
  },
  saveTag: {
    alignSelf: 'flex-start',
    backgroundColor: MANGO_COLORS.mangoAmber,
    color: MANGO_COLORS.bgPrimary,
    fontSize: 10,
    fontWeight: '900',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 6,
  },
  planName: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  planPrice: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 16,
    fontWeight: '900',
    marginTop: 4,
  },
  planSub: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  subscribeBtn: {
    backgroundColor: MANGO_COLORS.mangoAmber,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  subscribeBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontSize: 16,
    fontWeight: '900',
  },
  footerLinks: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  footerLinkText: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 13,
    fontWeight: '700',
  },
  dot: { color: MANGO_COLORS.textMuted },
  disclosure: {
    color: MANGO_COLORS.textMuted,
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
    marginTop: 16,
  },
});

