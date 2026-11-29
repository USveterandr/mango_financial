import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMangoStore } from '@/stores/useMangoStore';
import {
  computeMonthlyDashboard,
  formatMoney,
  toCents,
} from '@/core/money/money';
import { detectDuplicateTransaction } from '@/core/deduplication/deduplication';
import {
  ManualTransactionSchema,
  type ManualTransactionFormValues,
  type AccountType,
} from '@/types/domain';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, useSystemName, type TKey } from '@/i18n';

export default function HomeDashboardScreen() {
  const router = useRouter();
  const t = useT();
  const sysName = useSystemName();
  const accounts = useMangoStore((s) => s.accounts);
  const categories = useMangoStore((s) => s.categories);
  const transactions = useMangoStore((s) => s.transactions);
  const budgets = useMangoStore((s) => s.budgets);
  const profile = useMangoStore((s) => s.profile);
  const addTransaction = useMangoStore((s) => s.addTransaction);
  const addAccount = useMangoStore((s) => s.addAccount);

  const [showManualModal, setShowManualModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [newAccType, setNewAccType] = useState<AccountType>('checking');
  const [newAccBalance, setNewAccBalance] = useState('0.00');
  const [newAccLastFour, setNewAccLastFour] = useState('');

  const currentYearMonth = new Date().toISOString().slice(0, 7);

  const summary = useMemo(
    () => computeMonthlyDashboard(transactions, budgets, currentYearMonth),
    [transactions, budgets, currentYearMonth]
  );

  const {
    control,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ManualTransactionFormValues>({
    resolver: zodResolver(ManualTransactionSchema),
    defaultValues: {
      kind: 'expense',
      amountInput: '',
      taxInput: '0.00',
      merchantName: '',
      transactionDate: new Date().toISOString().slice(0, 10),
      accountId: accounts[0]?.id ?? 'acc-checking',
      categoryId: categories[0]?.id ?? 'cat-groceries',
      description: '',
    },
  });

  const selectedKind = watch('kind');

  const saveCommittedTransaction = (values: ManualTransactionFormValues) => {
    const amountCents = Math.abs(toCents(values.amountInput));
    const taxCents = values.taxInput ? Math.abs(toCents(values.taxInput)) : 0;

    addTransaction({
      account_id: values.accountId,
      category_id: values.categoryId,
      document_id: null,
      statement_import_id: null,
      kind: values.kind,
      amount_cents: amountCents,
      tax_cents: taxCents,
      currency: profile.default_currency,
      merchant_name: values.merchantName,
      description: values.description || t('dash.manualBackup'),
      transaction_date: values.transactionDate,
      transfer_peer_tx_id: null,
      transfer_target_account_id: values.transferTargetAccountId ?? null,
      field_confidences: {
        merchant: 1.0,
        amount: 1.0,
        date: 1.0,
        tax: 1.0,
        uncertain_fields: [],
      },
      is_reviewed: true,
      external_tx_id: null,
    });

    reset();
    setShowManualModal(false);
  };

  const onSubmitManualTransaction = (values: ManualTransactionFormValues) => {
    const amountCents = Math.abs(toCents(values.amountInput));
    const dupCheck = detectDuplicateTransaction(
      {
        userId: profile.id,
        transactionDate: values.transactionDate,
        amountCents,
        merchantName: values.merchantName,
      },
      transactions
    );

    if (dupCheck.isDuplicate) {
      const reason = dupCheck.reasonKey
        ? t(dupCheck.reasonKey, dupCheck.reasonParams)
        : (dupCheck.reason ?? '');
      Alert.alert(
        t('dup.title'),
        t('dup.ask', { reason }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('dup.saveAnyway'),
            style: 'destructive',
            onPress: () => saveCommittedTransaction(values),
          },
        ]
      );
      return;
    }

    saveCommittedTransaction(values);
  };

  const handleCreateAccount = () => {
    if (!newAccName.trim()) {
      Alert.alert(t('dash.accountNameTitle'), t('dash.accountNameBody'));
      return;
    }
    const initCents = toCents(newAccBalance || '0');
    addAccount({
      name: newAccName.trim(),
      account_type: newAccType,
      currency: profile.default_currency,
      initial_balance_cents: initCents,
      current_balance_cents: initCents,
      institution_name: null,
      last_four: newAccLastFour.length === 4 ? newAccLastFour : null,
      external_provider: 'manual',
      external_account_id: null,
      is_archived: false,
    });
    setNewAccName('');
    setNewAccBalance('0.00');
    setNewAccLastFour('');
    setShowAccountModal(false);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Hero Card: Left to Spend This Month */}
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View>
            <Text style={styles.heroLabel}>{t('dash.leftToSpend', { month: currentYearMonth })}</Text>
            <Text
              style={[
                styles.heroAmount,
                summary.leftToSpendCents < 0 && { color: MANGO_COLORS.expenseRose },
              ]}
            >
              {formatMoney(summary.leftToSpendCents, profile.default_currency)}
            </Text>
          </View>
          <Pressable
            style={styles.scanCtaPill}
            onPress={() => router.push('/(tabs)/scan')}
          >
            <Ionicons name="camera" size={18} color={MANGO_COLORS.bgPrimary} />
            <Text style={styles.scanCtaText}>{t('dash.scanReceipt')}</Text>
          </Pressable>
        </View>

        <View style={styles.metricsGrid}>
          <View style={styles.metricBox}>
            <View style={styles.metricHeader}>
              <Ionicons
                name="arrow-down-circle"
                size={16}
                color={MANGO_COLORS.incomeEmerald}
              />
              <Text style={styles.metricTitle}>{t('dash.moneyIn')}</Text>
            </View>
            <Text style={[styles.metricValue, { color: MANGO_COLORS.incomeEmerald }]}>
              {formatMoney(summary.moneyInCents, profile.default_currency)}
            </Text>
          </View>

          <View style={styles.metricBox}>
            <View style={styles.metricHeader}>
              <Ionicons
                name="arrow-up-circle"
                size={16}
                color={MANGO_COLORS.expenseRose}
              />
              <Text style={styles.metricTitle}>{t('dash.moneyOut')}</Text>
            </View>
            <Text style={[styles.metricValue, { color: MANGO_COLORS.expenseRose }]}>
              {formatMoney(summary.moneyOutCents, profile.default_currency)}
            </Text>
          </View>
        </View>

        <Text style={styles.heroFootnote}>
          {t('dash.footnote', { amount: formatMoney(summary.totalBudgetLimitCents) })}
        </Text>
      </View>

      {/* Accounts Strip */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('dash.accounts')}</Text>
        <Pressable onPress={() => setShowAccountModal(true)}>
          <Text style={styles.sectionAction}>{t('dash.addAccount')}</Text>
        </Pressable>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.accountsRow}
      >
        {accounts.map((acc) => (
          <View key={acc.id} style={styles.accountCard}>
            <View style={styles.accountCardTop}>
              <Ionicons
                name={
                  acc.account_type === 'credit_card'
                    ? 'card-outline'
                    : acc.account_type === 'cash'
                      ? 'wallet-outline'
                      : 'business-outline'
                }
                size={18}
                color={MANGO_COLORS.mangoAmber}
              />
              <Text style={styles.accountBadge}>
                {t(`acctype.${acc.account_type}` as TKey)}
              </Text>
            </View>
            <Text style={styles.accountName} numberOfLines={1}>
              {sysName(acc.name)}
            </Text>
            <Text style={styles.accountBalance}>
              {formatMoney(acc.current_balance_cents, acc.currency)}
            </Text>
            {acc.last_four && (
              <Text style={styles.accountMeta}>•••• {acc.last_four}</Text>
            )}
          </View>
        ))}
      </ScrollView>

      {/* Quick Actions: Camera Scan vs Statement Upload vs Backup Manual Entry */}
      <View style={styles.quickActionsRow}>
        <Pressable
          style={styles.primaryQuickAction}
          onPress={() => router.push('/(tabs)/scan')}
        >
          <Ionicons name="scan-outline" size={20} color={MANGO_COLORS.bgPrimary} />
          <View>
            <Text style={styles.primaryQuickTitle}>{t('dash.scanPaper')}</Text>
            <Text style={styles.primaryQuickSub}>{t('dash.scanPaperSub')}</Text>
          </View>
        </Pressable>

        <Pressable
          style={styles.secondaryQuickAction}
          onPress={() => setShowManualModal(true)}
        >
          <Ionicons
            name="create-outline"
            size={20}
            color={MANGO_COLORS.textPrimary}
          />
          <Text style={styles.secondaryQuickText}>{t('dash.manualEntry')}</Text>
        </Pressable>
      </View>

      {/* Recent Transactions Ledger */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>{t('dash.recent')}</Text>
        <Text style={styles.sectionSub}>{t('dash.filed', { count: transactions.length })}</Text>
      </View>

      {transactions.length === 0 ? (
        <View style={styles.emptyLedgerCard}>
          <Ionicons
            name="receipt-outline"
            size={34}
            color={MANGO_COLORS.mangoAmber}
          />
          <Text style={styles.emptyLedgerTitle}>{t('dash.emptyTitle')}</Text>
          <Text style={styles.emptyLedgerDesc}>
            {t('dash.emptyDesc')}
          </Text>
        </View>
      ) : (
        transactions.map((tx) => {
          const cat = categories.find((c) => c.id === tx.category_id);
          const acc = accounts.find((a) => a.id === tx.account_id);
          const isUncertain =
            (tx.field_confidences?.uncertain_fields?.length ?? 0) > 0;

          return (
            <View key={tx.id} style={styles.txRow}>
              <View
                style={[
                  styles.txIconCircle,
                  { backgroundColor: `${cat?.color ?? '#64748B'}22` },
                ]}
              >
                <Ionicons
                  name={(cat?.icon as keyof typeof Ionicons.glyphMap) ?? 'receipt-outline'}
                  size={20}
                  color={cat?.color ?? MANGO_COLORS.textSecondary}
                />
              </View>
              <View style={styles.txMain}>
                <View style={styles.txTitleRow}>
                  <Text style={styles.txMerchant} numberOfLines={1}>
                    {tx.merchant_name}
                  </Text>
                  {isUncertain && (
                    <View style={styles.uncertainBadge}>
                      <Text style={styles.uncertainBadgeText}>{t('dash.verify')}</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.txMeta}>
                  {cat ? sysName(cat.name) : t('dash.uncategorized')} • {acc ? sysName(acc.name) : t('dash.accountFallback')} •{' '}
                  {tx.transaction_date}
                </Text>
              </View>
              <View style={styles.txRight}>
                <Text
                  style={[
                    styles.txAmount,
                    tx.kind === 'income'
                      ? { color: MANGO_COLORS.incomeEmerald }
                      : tx.kind === 'transfer'
                        ? { color: MANGO_COLORS.transferBlue }
                        : { color: MANGO_COLORS.textPrimary },
                  ]}
                >
                  {tx.kind === 'income'
                    ? `+${formatMoney(tx.amount_cents, tx.currency)}`
                    : tx.kind === 'transfer'
                      ? `⇄ ${formatMoney(tx.amount_cents, tx.currency)}`
                      : `-${formatMoney(tx.amount_cents, tx.currency)}`}
                </Text>
                {tx.tax_cents > 0 && (
                  <Text style={styles.txTax}>
                    {t('dash.tax', { amount: formatMoney(tx.tax_cents, tx.currency) })}
                  </Text>
                )}
              </View>
            </View>
          );
        })
      )}

      {/* Manual Transaction Modal (Backup Path) */}
      <Modal
        visible={showManualModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowManualModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('dash.manualTitle')}</Text>
              <Pressable onPress={() => setShowManualModal(false)}>
                <Ionicons name="close" size={24} color={MANGO_COLORS.textSecondary} />
              </Pressable>
            </View>

            <ScrollView>
              <Controller
                control={control}
                name="kind"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.segmentRow}>
                    {(['expense', 'income', 'transfer'] as const).map((k) => (
                      <Pressable
                        key={k}
                        style={[
                          styles.segmentBtn,
                          value === k && styles.segmentBtnActive,
                        ]}
                        onPress={() => onChange(k)}
                      >
                        <Text
                          style={[
                            styles.segmentText,
                            value === k && styles.segmentTextActive,
                          ]}
                        >
                          {t(`kind.${k}` as TKey)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              />

              <Text style={styles.inputLabel}>{t('dash.merchant')}</Text>
              <Controller
                control={control}
                name="merchantName"
                render={({ field: { value, onChange } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    placeholder={t('dash.merchantPlaceholder')}
                    placeholderTextColor={MANGO_COLORS.textMuted}
                    style={styles.input}
                  />
                )}
              />
              {errors.merchantName && (
                <Text style={styles.errorText}>{t(errors.merchantName.message as TKey)}</Text>
              )}

              <View style={styles.twoCol}>
                <View style={styles.col}>
                  <Text style={styles.inputLabel}>{t('dash.amount')}</Text>
                  <Controller
                    control={control}
                    name="amountInput"
                    render={({ field: { value, onChange } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={MANGO_COLORS.textMuted}
                        style={styles.input}
                      />
                    )}
                  />
                  {errors.amountInput && (
                    <Text style={styles.errorText}>{t(errors.amountInput.message as TKey)}</Text>
                  )}
                </View>

                <View style={styles.col}>
                  <Text style={styles.inputLabel}>{t('dash.tax2')}</Text>
                  <Controller
                    control={control}
                    name="taxInput"
                    render={({ field: { value, onChange } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        keyboardType="decimal-pad"
                        placeholder="0.00"
                        placeholderTextColor={MANGO_COLORS.textMuted}
                        style={styles.input}
                      />
                    )}
                  />
                </View>
              </View>

              <Text style={styles.inputLabel}>{t('dash.date')}</Text>
              <Controller
                control={control}
                name="transactionDate"
                render={({ field: { value, onChange } }) => (
                  <TextInput
                    value={value}
                    onChangeText={onChange}
                    placeholder="2026-11-05"
                    placeholderTextColor={MANGO_COLORS.textMuted}
                    style={styles.input}
                  />
                )}
              />

              <Text style={styles.inputLabel}>{t('dash.account')}</Text>
              <Controller
                control={control}
                name="accountId"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.chipWrap}>
                    {accounts.map((acc) => (
                      <Pressable
                        key={acc.id}
                        style={[
                          styles.choiceChip,
                          value === acc.id && styles.choiceChipActive,
                        ]}
                        onPress={() => onChange(acc.id)}
                      >
                        <Text
                          style={[
                            styles.choiceChipText,
                            value === acc.id && styles.choiceChipTextActive,
                          ]}
                        >
                          {sysName(acc.name)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              />

              <Text style={styles.inputLabel}>{t('dash.category')}</Text>
              <Controller
                control={control}
                name="categoryId"
                render={({ field: { value, onChange } }) => (
                  <View style={styles.chipWrap}>
                    {categories
                      .filter((c) => c.kind === selectedKind)
                      .map((cat) => (
                        <Pressable
                          key={cat.id}
                          style={[
                            styles.choiceChip,
                            value === cat.id && styles.choiceChipActive,
                          ]}
                          onPress={() => onChange(cat.id)}
                        >
                          <Text
                            style={[
                              styles.choiceChipText,
                              value === cat.id && styles.choiceChipTextActive,
                            ]}
                          >
                            {sysName(cat.name)}
                          </Text>
                        </Pressable>
                      ))}
                  </View>
                )}
              />

              <Pressable
                style={styles.saveModalBtn}
                onPress={() => handleSubmit(onSubmitManualTransaction)()}
              >
                <Text style={styles.saveModalBtnText}>{t('dash.saveTx')}</Text>
              </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Add Account Modal */}
      <Modal
        visible={showAccountModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowAccountModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{t('dash.addAccountTitle')}</Text>
              <Pressable onPress={() => setShowAccountModal(false)}>
                <Ionicons name="close" size={24} color={MANGO_COLORS.textSecondary} />
              </Pressable>
            </View>

            <Text style={styles.inputLabel}>{t('dash.accountName')}</Text>
            <TextInput
              value={newAccName}
              onChangeText={setNewAccName}
              placeholder={t('dash.accountNamePlaceholder')}
              placeholderTextColor={MANGO_COLORS.textMuted}
              style={styles.input}
            />

            <Text style={styles.inputLabel}>{t('dash.accountType')}</Text>
            <View style={styles.chipWrap}>
              {(['checking', 'savings', 'credit_card', 'cash'] as const).map(
                (ty) => (
                  <Pressable
                    key={ty}
                    style={[
                      styles.choiceChip,
                      newAccType === ty && styles.choiceChipActive,
                    ]}
                    onPress={() => setNewAccType(ty)}
                  >
                    <Text
                      style={[
                        styles.choiceChipText,
                        newAccType === ty && styles.choiceChipTextActive,
                      ]}
                    >
                      {t(`acctype.${ty}` as TKey)}
                    </Text>
                  </Pressable>
                )
              )}
            </View>

            <View style={styles.twoCol}>
              <View style={styles.col}>
                <Text style={styles.inputLabel}>{t('dash.balance')}</Text>
                <TextInput
                  value={newAccBalance}
                  onChangeText={setNewAccBalance}
                  keyboardType="decimal-pad"
                  placeholder="0.00"
                  placeholderTextColor={MANGO_COLORS.textMuted}
                  style={styles.input}
                />
              </View>
              <View style={styles.col}>
                <Text style={styles.inputLabel}>{t('dash.lastFour')}</Text>
                <TextInput
                  value={newAccLastFour}
                  onChangeText={setNewAccLastFour}
                  keyboardType="number-pad"
                  maxLength={4}
                  placeholder="1234"
                  placeholderTextColor={MANGO_COLORS.textMuted}
                  style={styles.input}
                />
              </View>
            </View>

            <Pressable style={styles.saveModalBtn} onPress={handleCreateAccount}>
              <Text style={styles.saveModalBtnText}>{t('dash.createAccount')}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 18, paddingBottom: 42 },
  heroCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 22,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  heroLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: MANGO_COLORS.textSecondary,
    letterSpacing: 0.8,
  },
  heroAmount: {
    fontSize: 34,
    fontWeight: '900',
    color: MANGO_COLORS.textPrimary,
    marginTop: 4,
  },
  scanCtaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
  },
  scanCtaText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  metricsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  metricBox: {
    flex: 1,
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  metricTitle: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  metricValue: {
    fontSize: 19,
    fontWeight: '800',
  },
  heroFootnote: {
    color: MANGO_COLORS.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  sectionAction: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 13,
    fontWeight: '700',
  },
  sectionSub: {
    color: MANGO_COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  accountsRow: {
    gap: 12,
    paddingBottom: 18,
  },
  accountCard: {
    width: 168,
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  accountCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  accountBadge: {
    color: MANGO_COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
  },
  accountName: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  accountBalance: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 4,
  },
  accountMeta: {
    color: MANGO_COLORS.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
  quickActionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  primaryQuickAction: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MANGO_COLORS.mangoAmber,
    borderRadius: 16,
    padding: 14,
  },
  primaryQuickTitle: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
  primaryQuickSub: {
    color: MANGO_COLORS.bgPrimary,
    fontSize: 11,
    opacity: 0.85,
  },
  secondaryQuickAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  secondaryQuickText: {
    color: MANGO_COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  emptyLedgerCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 14,
  },
  emptyLedgerTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 10,
  },
  emptyLedgerDesc: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  txIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  txMain: { flex: 1, marginRight: 8 },
  txTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  txMerchant: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  uncertainBadge: {
    backgroundColor: MANGO_COLORS.warningSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  uncertainBadgeText: {
    color: MANGO_COLORS.warningAmber,
    fontSize: 10,
    fontWeight: '800',
  },
  txMeta: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 3,
  },
  txRight: { alignItems: 'flex-end' },
  txAmount: { fontSize: 15, fontWeight: '800' },
  txTax: { color: MANGO_COLORS.textMuted, fontSize: 11, marginTop: 2 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '88%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnActive: { backgroundColor: MANGO_COLORS.mangoAmber },
  segmentText: { color: MANGO_COLORS.textSecondary, fontWeight: '700', fontSize: 12 },
  segmentTextActive: { color: MANGO_COLORS.bgPrimary },
  inputLabel: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: 6,
    marginTop: 8,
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
  },
  errorText: { color: MANGO_COLORS.expenseRose, fontSize: 12, marginTop: 4 },
  twoCol: { flexDirection: 'row', gap: 12 },
  col: { flex: 1 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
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
  choiceChipText: { color: MANGO_COLORS.textSecondary, fontSize: 12, fontWeight: '600' },
  choiceChipTextActive: { color: MANGO_COLORS.mangoAmber, fontWeight: '800' },
  saveModalBtn: {
    backgroundColor: MANGO_COLORS.mangoAmber,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 12,
  },
  saveModalBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});

