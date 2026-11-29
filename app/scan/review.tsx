import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useMangoStore } from '@/stores/useMangoStore';
import { fromCents, toCents } from '@/core/money/money';
import { detectDuplicateTransaction } from '@/core/deduplication/deduplication';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, useSystemName } from '@/i18n';

export default function ScanReviewScreen() {
  const router = useRouter();
  const t = useT();
  const sysName = useSystemName();
  const draft = useMangoStore((s) => s.activeScanDraft);
  const categories = useMangoStore((s) => s.categories);
  const accounts = useMangoStore((s) => s.accounts);
  const transactions = useMangoStore((s) => s.transactions);
  const profile = useMangoStore((s) => s.profile);
  const addTransaction = useMangoStore((s) => s.addTransaction);
  const saveMerchantCategoryRule = useMangoStore((s) => s.saveMerchantCategoryRule);
  const setActiveScanDraft = useMangoStore((s) => s.setActiveScanDraft);

  const [merchantName, setMerchantName] = useState(draft?.merchantName ?? '');
  const [transactionDate, setTransactionDate] = useState(
    draft?.transactionDate ?? new Date().toISOString().slice(0, 10)
  );
  const [amountInput, setAmountInput] = useState(
    draft ? fromCents(draft.amountCents).toFixed(2) : '0.00'
  );
  const [taxInput, setTaxInput] = useState(
    draft ? fromCents(draft.taxCents).toFixed(2) : '0.00'
  );
  const [categoryId, setCategoryId] = useState(
    draft?.categoryId ?? categories[0]?.id ?? 'cat-groceries'
  );
  const [accountId, setAccountId] = useState(
    draft?.accountId ?? accounts[0]?.id ?? 'acc-card'
  );
  const [userConfirmedUncertainAmount, setUserConfirmedUncertainAmount] =
    useState(false);

  const hasUncertainAmount = Boolean(
    draft?.fieldConfidences.uncertain_fields?.includes('amount')
  );

  const parsedAmountCents = useMemo(() => {
    try {
      return Math.abs(toCents(amountInput));
    } catch {
      return 0;
    }
  }, [amountInput]);

  const duplicateCheck = useMemo(
    () =>
      detectDuplicateTransaction(
        {
          userId: profile.id,
          transactionDate,
          amountCents: parsedAmountCents,
          merchantName,
        },
        transactions
      ),
    [profile.id, transactionDate, parsedAmountCents, merchantName, transactions]
  );

  if (!draft) {
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyText}>{t('rev.empty')}</Text>
        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>{t('rev.backToScanner')}</Text>
        </Pressable>
      </View>
    );
  }

  const handleConfirmAndSave = () => {
    if (hasUncertainAmount && !userConfirmedUncertainAmount) {
      Alert.alert(t('rev.confirmUncertainTitle'), t('rev.confirmUncertainBody'));
      return;
    }

    const commitSave = () => {
      const taxCents = taxInput ? Math.abs(toCents(taxInput)) : 0;
      // Save user's 1-tap category selection for this merchant
      saveMerchantCategoryRule(merchantName, categoryId);

      addTransaction({
        account_id: accountId,
        category_id: categoryId,
        document_id: draft.id,
        statement_import_id: null,
        kind: 'expense',
        amount_cents: parsedAmountCents,
        tax_cents: taxCents,
        currency: draft.currency,
        merchant_name: merchantName.trim(),
        description: t('rev.scannedVia', { layer: draft.ocrLayerUsed }),
        transaction_date: transactionDate,
        transfer_peer_tx_id: null,
        transfer_target_account_id: null,
        field_confidences: {
          ...draft.fieldConfidences,
          uncertain_fields: [],
        },
        is_reviewed: true,
        external_tx_id: null,
      });

      setActiveScanDraft(null);
      router.replace('/(tabs)');
    };

    if (duplicateCheck.isDuplicate) {
      Alert.alert(
        t('rev.dupTitle'),
        t('rev.dupAsk', {
          reason: duplicateCheck.reasonKey
            ? t(duplicateCheck.reasonKey, duplicateCheck.reasonParams)
            : (duplicateCheck.reason ?? ''),
        }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('rev.saveDuplicate'), style: 'destructive', onPress: commitSave },
        ]
      );
      return;
    }

    commitSave();
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Side-by-Side Document Preview Pane */}
      <View style={styles.splitContainer}>
        <View style={styles.documentPane}>
          <View style={styles.paneHeader}>
            <Ionicons
              name="document-attach-outline"
              size={16}
              color={MANGO_COLORS.mangoAmber}
            />
            <Text style={styles.paneHeaderTitle}>{t('rev.original')}</Text>
            <Text style={styles.layerBadge}>{draft.ocrLayerUsed}</Text>
          </View>
          <Image
            source={{ uri: draft.documentUri }}
            style={styles.receiptImage}
            resizeMode="contain"
          />
        </View>

        {/* Duplicate Warning Banner */}
        {duplicateCheck.isDuplicate && (
          <View style={styles.duplicateBanner}>
            <Ionicons name="copy-outline" size={20} color={MANGO_COLORS.expenseRose} />
            <View style={styles.bannerTextWrap}>
              <Text style={styles.duplicateTitle}>{t('dup.title')}</Text>
              <Text style={styles.duplicateDesc}>
                {duplicateCheck.reasonKey
                  ? t(duplicateCheck.reasonKey, duplicateCheck.reasonParams)
                  : duplicateCheck.reason}
              </Text>
            </View>
          </View>
        )}

        {/* Uncertain Amount Safety Banner */}
        {hasUncertainAmount && (
          <View style={styles.uncertainBanner}>
            <Ionicons
              name="warning-outline"
              size={22}
              color={MANGO_COLORS.warningAmber}
            />
            <View style={styles.bannerTextWrap}>
              <Text style={styles.uncertainTitle}>
                {t('rev.uncertainTitle')}
              </Text>
              <Text style={styles.uncertainDesc}>
                {t('rev.uncertainDesc')}
              </Text>
              <Pressable
                style={[
                  styles.confirmUncertainBtn,
                  userConfirmedUncertainAmount && styles.confirmUncertainBtnDone,
                ]}
                onPress={() =>
                  setUserConfirmedUncertainAmount(!userConfirmedUncertainAmount)
                }
              >
                <Ionicons
                  name={
                    userConfirmedUncertainAmount
                      ? 'checkmark-circle'
                      : 'ellipse-outline'
                  }
                  size={16}
                  color={MANGO_COLORS.bgPrimary}
                />
                <Text style={styles.confirmUncertainText}>
                  {userConfirmedUncertainAmount
                    ? t('rev.confirmed')
                    : t('rev.confirmAmount')}
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {/* Extracted Fields Pane */}
        <View style={styles.fieldsCard}>
          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>{t('rev.merchant')}</Text>
            <Text style={styles.confidencePill}>
              {t('rev.conf', { pct: Math.round((draft.fieldConfidences.merchant ?? 0.9) * 100) })}
            </Text>
          </View>
          <TextInput
            value={merchantName}
            onChangeText={setMerchantName}
            style={styles.input}
          />

          <View style={styles.twoCol}>
            <View style={styles.col}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.fieldLabel}>{t('rev.total')}</Text>
                <Text
                  style={[
                    styles.confidencePill,
                    hasUncertainAmount && { color: MANGO_COLORS.warningAmber },
                  ]}
                >
                  {t('rev.conf', { pct: Math.round((draft.fieldConfidences.amount ?? 0.9) * 100) })}
                </Text>
              </View>
              <TextInput
                value={amountInput}
                onChangeText={(v) => {
                  setAmountInput(v);
                  setUserConfirmedUncertainAmount(true);
                }}
                keyboardType="decimal-pad"
                style={[
                  styles.input,
                  hasUncertainAmount &&
                    !userConfirmedUncertainAmount &&
                    styles.inputUncertainHighlight,
                ]}
              />
            </View>

            <View style={styles.col}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.fieldLabel}>{t('dash.tax2')}</Text>
                <Text style={styles.confidencePill}>
                  {t('rev.conf', { pct: Math.round((draft.fieldConfidences.tax ?? 0.9) * 100) })}
                </Text>
              </View>
              <TextInput
                value={taxInput}
                onChangeText={setTaxInput}
                keyboardType="decimal-pad"
                style={styles.input}
              />
            </View>
          </View>

          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>{t('dash.date')}</Text>
            <Text style={styles.confidencePill}>
              {t('rev.conf', { pct: Math.round((draft.fieldConfidences.date ?? 0.95) * 100) })}
            </Text>
          </View>
          <TextInput
            value={transactionDate}
            onChangeText={setTransactionDate}
            style={styles.input}
          />

          <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
            {t('rev.category')}
          </Text>
          <View style={styles.chipWrap}>
            {categories
              .filter((c) => c.kind === 'expense')
              .map((cat) => (
                <Pressable
                  key={cat.id}
                  style={[
                    styles.choiceChip,
                    categoryId === cat.id && styles.choiceChipActive,
                  ]}
                  onPress={() => setCategoryId(cat.id)}
                >
                  <Text
                    style={[
                      styles.choiceChipText,
                      categoryId === cat.id && styles.choiceChipTextActive,
                    ]}
                  >
                    {sysName(cat.name)}
                  </Text>
                </Pressable>
              ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
            {t('rev.fileUnder')}
          </Text>
          <View style={styles.chipWrap}>
            {accounts.map((acc) => (
              <Pressable
                key={acc.id}
                style={[
                  styles.choiceChip,
                  accountId === acc.id && styles.choiceChipActive,
                ]}
                onPress={() => setAccountId(acc.id)}
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    accountId === acc.id && styles.choiceChipTextActive,
                  ]}
                >
                  {sysName(acc.name)}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable style={styles.saveBtn} onPress={handleConfirmAndSave}>
            <Ionicons
              name="checkmark-done-circle"
              size={22}
              color={MANGO_COLORS.bgPrimary}
            />
            <Text style={styles.saveBtnText}>
              {t('rev.save')}
            </Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 16, paddingBottom: 40 },
  emptyState: {
    flex: 1,
    backgroundColor: MANGO_COLORS.bgPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyText: { color: MANGO_COLORS.textSecondary, fontSize: 15, marginBottom: 16 },
  backBtn: {
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 12,
  },
  backBtnText: { color: MANGO_COLORS.bgPrimary, fontWeight: '800' },
  splitContainer: { gap: 14 },
  documentPane: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  paneHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 10,
  },
  paneHeaderTitle: {
    flex: 1,
    color: MANGO_COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  layerBadge: {
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    color: MANGO_COLORS.mangoAmber,
    fontSize: 11,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  paperReceiptMock: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 14,
  },
  paperMonoText: {
    fontFamily: 'Courier',
    color: '#0F172A',
    fontSize: 13,
    lineHeight: 19,
  },
  receiptImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    backgroundColor: '#000',
  },
  duplicateBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: MANGO_COLORS.expenseSoft,
    borderWidth: 1,
    borderColor: MANGO_COLORS.expenseRose,
    borderRadius: 14,
    padding: 14,
  },
  duplicateTitle: {
    color: MANGO_COLORS.expenseRose,
    fontWeight: '800',
    fontSize: 14,
  },
  duplicateDesc: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 12,
    marginTop: 2,
  },
  uncertainBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: MANGO_COLORS.warningSoft,
    borderWidth: 1,
    borderColor: MANGO_COLORS.warningAmber,
    borderRadius: 14,
    padding: 14,
  },
  bannerTextWrap: { flex: 1 },
  uncertainTitle: {
    color: MANGO_COLORS.warningAmber,
    fontWeight: '800',
    fontSize: 14,
  },
  uncertainDesc: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  confirmUncertainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    backgroundColor: MANGO_COLORS.warningAmber,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 10,
  },
  confirmUncertainBtnDone: {
    backgroundColor: MANGO_COLORS.incomeEmerald,
  },
  confirmUncertainText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 12,
  },
  fieldsCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    marginTop: 8,
  },
  fieldLabel: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  confidencePill: {
    color: MANGO_COLORS.incomeEmerald,
    fontSize: 11,
    fontWeight: '800',
  },
  input: {
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  inputUncertainHighlight: {
    borderColor: MANGO_COLORS.warningAmber,
    borderWidth: 2,
    backgroundColor: MANGO_COLORS.warningSoft,
  },
  twoCol: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  choiceChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  choiceChipActive: {
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    borderColor: MANGO_COLORS.mangoAmber,
  },
  choiceChipText: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  choiceChipTextActive: {
    color: MANGO_COLORS.mangoAmber,
    fontWeight: '800',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MANGO_COLORS.mangoAmber,
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 20,
  },
  saveBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});

