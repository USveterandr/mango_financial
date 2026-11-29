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
import { useT } from '@/i18n';
import { effectiveTier, SCAN_LIMITS, TRIAL_DAYS, type PaidTier } from '@/core/plans';
import {
  initPurchases,
  loadOffers,
  purchase,
  purchasesAvailable,
  restore,
  type PlanOffer,
} from '@/services/purchases';

const TIER_KEYS = {
  solo: 'tier.solo',
  family: 'tier.family',
  startup: 'tier.startup',
  enterprise: 'tier.enterprise',
} as const;

export default function PaywallScreen() {
  const router = useRouter();
  const t = useT();
  const scansText = (tier: PaidTier) => {
    const limit = SCAN_LIMITS[tier];
    return limit === null ? t('paywall.scansUnlimited') : t('paywall.scansLimited', { count: limit });
  };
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
        ok ? t('paywall.allSet') : t('paywall.received'),
        ok ? t('paywall.planActive', { tier: t(TIER_KEYS[offer.tier]) }) : t('paywall.confirming'),
        [{ text: t('common.done'), onPress: () => router.back() }]
      );
    } catch {
      Alert.alert(t('paywall.failedTitle'), t('paywall.failedBody'));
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
        found ? t('paywall.restoredTitle') : t('paywall.nothingTitle'),
        found ? t('paywall.restoredBody') : t('paywall.nothingBody')
      );
    } catch {
      Alert.alert(t('paywall.restoreFailedTitle'), t('paywall.restoreFailedBody'));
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
        <Text style={styles.title}>{t('paywall.chooseTitle')}</Text>
        <Text style={styles.subtitle}>
          {t('paywall.subtitle', { days: TRIAL_DAYS, store: storeName })}
        </Text>
      </View>

      {loading ? (
        <ActivityIndicator color={MANGO_COLORS.mangoAmber} style={{ marginVertical: 40 }} />
      ) : offers.length === 0 ? (
        <View style={styles.featureList}>
          <Text style={styles.featureTitle}>{t('paywall.unavailableTitle')}</Text>
          <Text style={styles.featureDesc}>
            {purchasesAvailable()
              ? t('paywall.unavailableBody')
              : t('paywall.notConfigured')}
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
                <Text style={styles.planName}>{t(TIER_KEYS[o.tier])}</Text>
                <Text style={styles.planSub}>{scansText(o.tier)}</Text>
                {o.trialDays ? (
                  <Text style={styles.saveTag}>{t('paywall.trialTag', { days: o.trialDays })}</Text>
                ) : null}
              </View>
              <Text style={styles.planPrice}>{t('paywall.perMonth', { price: o.priceString })}</Text>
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
                ? t('paywall.currentPlan')
                : selectedOffer?.trialDays
                  ? t('paywall.startTrial', { days: selectedOffer.trialDays })
                  : t('paywall.subscribe')}
            </Text>
          )}
        </Pressable>
      )}

      <View style={styles.footerLinks}>
        <Pressable onPress={() => void handleRestore()}>
          <Text style={styles.footerLinkText}>{t('paywall.restore')}</Text>
        </Pressable>
        <Text style={styles.dot}>•</Text>
        <Pressable onPress={() => router.push('/legal/privacy')}>
          <Text style={styles.footerLinkText}>{t('paywall.privacy')}</Text>
        </Pressable>
        <Text style={styles.dot}>•</Text>
        <Pressable onPress={() => router.push('/legal/terms')}>
          <Text style={styles.footerLinkText}>{t('paywall.terms')}</Text>
        </Pressable>
      </View>

      <Text style={styles.disclosure}>
        {selectedOffer?.trialDays
          ? t('paywall.trialLine', { days: selectedOffer.trialDays, price: selectedOffer.priceString })
          : ''}
        {t('paywall.disclosure', { store: storeName })}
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
          {t('paywall.manageSub')}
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

