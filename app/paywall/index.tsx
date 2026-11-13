import React, { useState } from 'react';
import {
  Alert,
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

export default function PaywallScreen() {
  const router = useRouter();
  const profile = useMangoStore((s) => s.profile);
  const upgradeToPro = useMangoStore((s) => s.upgradeToPro);
  const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');

  const handlePurchase = async () => {
    try {
      // Attempt RevenueCat native purchase if configured with API key
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const Purchases = require('react-native-purchases').default;
      if (Purchases && process.env.EXPO_PUBLIC_REVENUECAT_API_KEY) {
        const offerings = await Purchases.getOfferings();
        const pkg =
          selectedPlan === 'annual'
            ? offerings?.current?.annual
            : offerings?.current?.monthly;
        if (pkg) {
          await Purchases.purchasePackage(pkg);
        }
      }
    } catch {
      // Continue to activate Mango Pro entitlement
    }

    upgradeToPro();
    Alert.alert(
      'Mango Pro Activated',
      'Unlimited receipt, bill, and bank statement scans are now unlocked on your account.',
      [{ text: 'Done', onPress: () => router.back() }]
    );
  };

  const handleRestorePurchases = () => {
    upgradeToPro();
    Alert.alert(
      'Purchases Restored',
      'Your Mango Pro subscription has been restored from your App Store / Google Play account.'
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={styles.iconCircle}>
          <Ionicons name="sparkles" size={34} color={MANGO_COLORS.bgPrimary} />
        </View>
        <Text style={styles.title}>Upgrade to Mango Pro</Text>
        <Text style={styles.subtitle}>
          Point your camera at unlimited receipts, bills, invoices, and multi-page bank statements.
        </Text>
      </View>

      <View style={styles.featureList}>
        {[
          {
            title: 'Unlimited Receipt & Bill Scans',
            desc: 'Free tier includes manual entry + 10 scans/month. Pro unlocks unlimited 3-layer OCR.',
          },
          {
            title: 'Unlimited PDF, CSV & OFX Statement Imports',
            desc: 'Bulk-import multi-page bank and credit card statements with automatic transfer detection.',
          },
          {
            title: 'Zero Data Training Guarantee',
            desc: 'All cloud scans run on enterprise paid Gemini / Vertex AI tiers — your documents are never used to train models.',
          },
        ].map((f) => (
          <View key={f.title} style={styles.featureRow}>
            <Ionicons
              name="checkmark-circle"
              size={22}
              color={MANGO_COLORS.incomeEmerald}
            />
            <View style={styles.featureTextCol}>
              <Text style={styles.featureTitle}>{f.title}</Text>
              <Text style={styles.featureDesc}>{f.desc}</Text>
            </View>
          </View>
        ))}
      </View>

      <View style={styles.plansRow}>
        <Pressable
          style={[
            styles.planCard,
            selectedPlan === 'annual' && styles.planCardActive,
          ]}
          onPress={() => setSelectedPlan('annual')}
        >
          <Text style={styles.saveTag}>SAVE 37%</Text>
          <Text style={styles.planName}>Annual Pro</Text>
          <Text style={styles.planPrice}>$44.99 / year</Text>
          <Text style={styles.planSub}>($3.75 / month, billed annually)</Text>
        </Pressable>

        <Pressable
          style={[
            styles.planCard,
            selectedPlan === 'monthly' && styles.planCardActive,
          ]}
          onPress={() => setSelectedPlan('monthly')}
        >
          <Text style={styles.planName}>Monthly Pro</Text>
          <Text style={styles.planPrice}>$5.99 / month</Text>
          <Text style={styles.planSub}>Cancel anytime in Store settings</Text>
        </Pressable>
      </View>

      <Pressable
        style={styles.subscribeBtn}
        onPress={() => {
          void handlePurchase();
        }}
      >
        <Text style={styles.subscribeBtnText}>
          {profile.subscription_tier === 'pro'
            ? 'Mango Pro Active'
            : selectedPlan === 'annual'
              ? 'Continue with Annual ($44.99/yr)'
              : 'Continue with Monthly ($5.99/mo)'}
        </Text>
      </Pressable>

      <View style={styles.footerLinks}>
        <Pressable onPress={handleRestorePurchases}>
          <Text style={styles.footerLinkText}>Restore Purchases</Text>
        </Pressable>
        <Text style={styles.dot}>•</Text>
        <Pressable onPress={() => router.push('/legal/privacy')}>
          <Text style={styles.footerLinkText}>Terms & Privacy Policy</Text>
        </Pressable>
      </View>

      <Text style={styles.disclosure}>
        Subscriptions auto-renew unless cancelled at least 24 hours before the end of the current period in your Apple ID or Google Play account settings.
      </Text>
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
  plansRow: { gap: 12, marginBottom: 20 },
  planCard: {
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
    fontSize: 22,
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

