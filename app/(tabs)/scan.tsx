import { effectiveTier, scanLimitFor } from '@/core/plans';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { useMangoStore } from '@/stores/useMangoStore';
import { runThreeLayerDocumentPipeline } from '@/core/ocr/ocrPipeline';
import { proposeCategoryForMerchant } from '@/core/categorizer/categorizer';
import { MANGO_COLORS } from '@/constants/theme';

export default function ScanScreen() {
  const router = useRouter();
  const profile = useMangoStore((s) => s.profile);
  const categories = useMangoStore((s) => s.categories);
  const accounts = useMangoStore((s) => s.accounts);
  const merchantRules = useMangoStore((s) => s.merchantRules);
  const incrementScanCount = useMangoStore((s) => s.incrementScanCount);
  const refreshProfile = useMangoStore((s) => s.refreshProfile);
  const tier = effectiveTier(profile.subscription_tier, profile.subscription_expires_at, Date.now());
  const scanLimit = scanLimitFor(tier);
  const setActiveScanDraft = useMangoStore((s) => s.setActiveScanDraft);

  const [isProcessing, setIsProcessing] = useState(false);

  const processDocumentAndOpenReview = async (imageUri: string) => {
    const allowed = incrementScanCount();
    if (!allowed) {
      Alert.alert(
        `Monthly Scan Limit Reached (${scanLimit}/${scanLimit})`,
        'Upgrade your plan for more receipt, bill, and statement scans.',
        [
          { text: 'Not Now', style: 'cancel' },
          { text: 'View Plans', onPress: () => router.push('/paywall') },
        ]
      );
      return;
    }

    setIsProcessing(true);
    try {
      const scanResult = await runThreeLayerDocumentPipeline(imageUri);
      const proposedCat = proposeCategoryForMerchant(
        scanResult.parsed.merchantName,
        categories,
        merchantRules,
        'expense'
      );

      setActiveScanDraft({
        id: `doc-${Date.now()}`,
        documentUri: imageUri,
        sourceType: 'receipt',
        ocrLayerUsed: scanResult.layerUsed,
        merchantName: scanResult.parsed.merchantName,
        transactionDate: scanResult.parsed.transactionDate,
        amountCents: scanResult.parsed.totalCents,
        taxCents: scanResult.parsed.taxCents,
        currency: scanResult.parsed.currency,
        categoryId: proposedCat.categoryId ?? categories[0]?.id ?? 'cat-groceries',
        accountId: accounts[0]?.id ?? 'acc-card',
        fieldConfidences: scanResult.parsed.fieldConfidences,
        rawText: scanResult.rawText,
      });

      void refreshProfile();
      router.push('/scan/review');
    } catch (err) {
      void refreshProfile(); // drop the optimistic count if the server refunded the scan
      if (err instanceof Error && err.message === 'SCAN_QUOTA_EXCEEDED') {
        Alert.alert('Monthly Scan Limit Reached', 'Upgrade your plan for more scans.', [
          { text: 'Not Now', style: 'cancel' },
          { text: 'View Plans', onPress: () => router.push('/paywall') },
        ]);
        return;
      }
      const msg =
        err instanceof Error ? err.message : 'Unable to process document';
      Alert.alert('Document Scan Error', msg);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleLaunchEdgeScanner = async () => {
    try {
      // Native ML Kit / VisionKit edge-detecting document scanner
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const DocumentScanner = require('react-native-document-scanner-plugin').default;
      if (DocumentScanner && typeof DocumentScanner.scanDocument === 'function') {
        const { scannedImages } = await DocumentScanner.scanDocument({
          maxNumDocuments: 1,
          croppedImageQuality: 85,
        });
        if (scannedImages && scannedImages.length > 0) {
          await processDocumentAndOpenReview(scannedImages[0]);
          return;
        }
      }
    } catch {
      // Fall back to system camera when running outside native dev client
    }

    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Camera Permission Required',
        'Please allow camera access in Settings to scan receipts, bills, and invoices.'
      );
      return;
    }

    const res = await ImagePicker.launchCameraAsync({
      quality: 0.85,
      allowsEditing: true,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      await processDocumentAndOpenReview(res.assets[0].uri);
    }
  };

  const handleImportFromLibrary = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        'Photos Permission Required',
        'Please allow photo library access to import receipt or bill photos.'
      );
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      await processDocumentAndOpenReview(res.assets[0].uri);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.quotaBanner}>
        <View style={styles.quotaLeft}>
          <Ionicons
            name="sparkles-outline"
            size={18}
            color={MANGO_COLORS.mangoAmber}
          />
          <Text style={styles.quotaText}>
            {scanLimit === null
              ? 'Unlimited document scans on your plan'
              : `${profile.monthly_scan_count} / ${scanLimit} scans used this month`}
          </Text>
        </View>
        {tier === 'free' && (
          <Pressable onPress={() => router.push('/paywall')}>
            <Text style={styles.upgradeLink}>Upgrade</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.scannerHero}>
        <View style={styles.viewfinderFrame}>
          <Ionicons
            name="scan-outline"
            size={72}
            color={MANGO_COLORS.mangoAmber}
          />
          <Text style={styles.viewfinderTitle}>
            Auto-Edge Document Scanner
          </Text>
          <Text style={styles.viewfinderDesc}>
            Detects paper edges, corrects perspective skew, removes shadows, and extracts merchant, date, tax, and total through our 3-layer OCR pipeline.
          </Text>
        </View>

        {isProcessing ? (
          <View style={styles.processingBox}>
            <ActivityIndicator size="large" color={MANGO_COLORS.mangoAmber} />
            <Text style={styles.processingText}>
              Reading document & verifying math...
            </Text>
          </View>
        ) : (
          <View style={styles.buttonStack}>
            <Pressable
              style={styles.primaryCameraBtn}
              onPress={() => {
                void handleLaunchEdgeScanner();
              }}
            >
              <Ionicons name="camera" size={22} color={MANGO_COLORS.bgPrimary} />
              <Text style={styles.primaryCameraText}>
                Scan Receipt, Bill, or Invoice
              </Text>
            </Pressable>

            <Pressable
              style={styles.secondaryPhotoBtn}
              onPress={() => {
                void handleImportFromLibrary();
              }}
            >
              <Ionicons
                name="images-outline"
                size={20}
                color={MANGO_COLORS.textPrimary}
              />
              <Text style={styles.secondaryPhotoText}>
                Import Receipt Photo from Library
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      <View style={styles.pipelineInfoCard}>
        <Text style={styles.infoTitle}>How Mango Reads Your Documents</Text>
        <View style={styles.infoRow}>
          <Ionicons
            name="phone-portrait-outline"
            size={18}
            color={MANGO_COLORS.incomeEmerald}
          />
          <Text style={styles.infoText}>
            Layer 1 (On-Device): Google ML Kit reads clear receipts directly on your phone — free, private, and offline.
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons
            name="cloud-done-outline"
            size={18}
            color={MANGO_COLORS.mangoAmber}
          />
          <Text style={styles.infoText}>
            Layer 2 (Encrypted Cloud): Faded receipts and complex bills escalate to paid-tier Gemini 2.5 Flash/Pro with Cloud Vision / Textract fallback.
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={18}
            color={MANGO_COLORS.transferBlue}
          />
          <Text style={styles.infoText}>
            Layer 3 (Verification): Uncertain digits are highlighted in amber on the side-by-side review screen and never altered silently.
          </Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 18, paddingBottom: 40 },
  quotaBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 18,
  },
  quotaLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  quotaText: { color: MANGO_COLORS.textPrimary, fontSize: 13, fontWeight: '600' },
  upgradeLink: {
    color: MANGO_COLORS.mangoAmber,
    fontWeight: '800',
    fontSize: 13,
  },
  scannerHero: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 20,
  },
  viewfinderFrame: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: MANGO_COLORS.mangoAmber,
    borderRadius: 18,
    padding: 26,
    alignItems: 'center',
    backgroundColor: MANGO_COLORS.bgPrimary,
    marginBottom: 18,
  },
  viewfinderTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 12,
  },
  viewfinderDesc: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 6,
  },
  processingBox: { alignItems: 'center', paddingVertical: 16, gap: 10 },
  processingText: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  buttonStack: { gap: 10 },
  primaryCameraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingVertical: 15,
    borderRadius: 14,
  },
  primaryCameraText: {
    color: MANGO_COLORS.bgPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  secondaryPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MANGO_COLORS.bgPrimary,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  secondaryPhotoText: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  pipelineInfoCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    gap: 12,
  },
  infoTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  infoText: {
    flex: 1,
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});
