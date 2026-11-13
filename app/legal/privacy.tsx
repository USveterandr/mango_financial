import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MANGO_COLORS } from '@/constants/theme';

export default function PrivacyAndTermsScreen() {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.heading}>Mango Privacy Policy & Terms of Service</Text>
      <Text style={styles.updated}>Effective Date: November 5, 2026</Text>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>1. Zero Bank Credential Collection</Text>
        <Text style={styles.body}>
          Mango never asks for, collects, or stores your bank username, password, or multi-factor login credentials. You control exactly which receipts, bills, or statement files (PDF, CSV, OFX, or photo) you choose to scan or upload.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>2. How Your Documents Are Processed</Text>
        <Text style={styles.body}>
          • Layer 1 (On-Device): Simple receipts are read directly on your phone using Google ML Kit Text Recognition without leaving your device.{'\n'}
          • Layer 2 (Encrypted Cloud): Complex documents and statements are transmitted over TLS 1.3 to our backend and processed via paid enterprise Google Gemini / Vertex AI and Cloud Vision APIs, where uploads are strictly excluded from AI model training.{'\n'}
          • Private Storage: Attached receipt images and statements are stored in private buckets protected by Postgres Row-Level Security and accessed only via 60-second signed URLs.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3. Zero Financial PII in Analytics or Crash Logs</Text>
        <Text style={styles.body}>
          Mango does not include third-party advertising SDKs. Crash reports sent to Sentry are scrubbed on-device so transaction amounts, merchant names, and OCR text never leave your phone in telemetry.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>4. Instant Account & Data Deletion</Text>
        <Text style={styles.body}>
          You can permanently delete your account and all associated receipts, statements, budgets, and transactions at any time inside the app under Vault & Settings → &quot;Delete My Account and All My Data&quot;. Deletion is immediate and irreversible.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>5. Financial Disclaimer</Text>
        <Text style={styles.body}>
          Mango is a personal budgeting and document-organization tool, not a bank, financial advisor, or tax preparation service. OCR readings may contain errors; always verify highlighted uncertain amounts on the review screen before relying on totals for tax or accounting filings.
        </Text>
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

