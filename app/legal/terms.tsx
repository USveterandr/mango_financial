import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MANGO_COLORS } from '@/constants/theme';

export default function TermsScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Mango Terms of Service</Text>
      <Text style={styles.updated}>Effective Date: November 29, 2026</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Who we are</Text>
        <Text style={styles.body}>Mango is provided by Mango Budget Tracker ("Mango", "we"). Questions: isaac@isaac-trinidad.com.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. Using Mango</Text>
        <Text style={styles.body}>You must be at least 18. Mango is a budgeting and document-organizing tool. It is not tax, legal, investment, or financial advice. You are responsible for the accuracy of the information you enter or scan and for your own financial decisions.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. Subscriptions & free trial</Text>
        <Text style={styles.body}>Paid plans (Solo, Family, Startup, Enterprise) are monthly auto-renewing subscriptions sold through the Apple App Store or Google Play. Each plan starts with a 7-day free trial for new subscribers; you are charged the plan price when the trial ends unless you cancel at least 24 hours before it ends. Payment is charged to your Apple ID or Google Play account. Your subscription renews automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel in your App Store / Google Play account settings. Refunds are handled by Apple or Google under their policies. Deleting the Mango app or your Mango account does not cancel a subscription; cancel it in the store first.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>4. Free plan & scan limits</Text>
        <Text style={styles.body}>The free plan includes a limited number of cloud document scans each month; paid plans include the scan allowance shown on the plan screen. Unused scans do not carry over. If a scan fails on our side, it is not counted.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>5. Your data</Text>
        <Text style={styles.body}>Our Privacy Policy explains what we collect and how it is processed. You can delete your account and all data at any time in Settings.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>6. Acceptable use</Text>
        <Text style={styles.body}>Do not misuse the service, attempt to access other users' data, reverse engineer it, or use it to break the law.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>7. Disclaimers & liability</Text>
        <Text style={styles.body}>Mango is provided "as is". OCR and automated categorization can make mistakes, so please review results. To the extent permitted by law, we are not liable for indirect or consequential damages, and our total liability is limited to the amount you paid us in the 12 months before the claim.</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>8. Changes & governing law</Text>
        <Text style={styles.body}>We may update these terms and will post the new date here. These terms are governed by the laws of the State of Georgia, USA, without regard to conflict-of-law rules.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 20, paddingBottom: 40 },
  heading: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '900',
  },
  updated: {
    color: MANGO_COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 20,
  },
  section: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  sectionTitle: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  body: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 20,
  },
});

