import React, { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Ionicons } from '@expo/vector-icons';
import { useMangoStore } from '@/stores/useMangoStore';
import { formatMoney, toCents } from '@/core/money/money';
import { detectRecurringBills } from '@/core/parsers/recurringDetector';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, useSystemName, type TKey } from '@/i18n';

export default function BudgetsAndReportsScreen() {
  const t = useT();
  const sysName = useSystemName();
  const categories = useMangoStore((s) => s.categories);
  const transactions = useMangoStore((s) => s.transactions);
  const budgets = useMangoStore((s) => s.budgets);
  const upsertBudget = useMangoStore((s) => s.upsertBudget);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterKind, setFilterKind] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [newLimitInput, setNewLimitInput] = useState('');

  const currentYearMonth = new Date().toISOString().slice(0, 7);
  const currentMonthDate = `${currentYearMonth}-01`;

  // Category Budget Progress + 80% / 100% Alerts
  const budgetProgressRows = useMemo(() => {
    const expenseCategories = categories.filter((c) => c.kind === 'expense');
    return expenseCategories.map((cat) => {
      const budget = budgets.find(
        (b) => b.category_id === cat.id && b.month_date === currentMonthDate
      );
      const spentCents = transactions
        .filter(
          (tx) =>
            tx.kind === 'expense' &&
            tx.category_id === cat.id &&
            tx.transaction_date.startsWith(currentYearMonth)
        )
        .reduce((sum, tx) => sum + tx.amount_cents, 0);

      const limitCents = budget?.limit_cents ?? 0;
      const ratio = limitCents > 0 ? spentCents / limitCents : 0;
      const alertStatus: 'none' | 'warning_80' | 'critical_100' =
        limitCents > 0 && ratio >= 1.0
          ? 'critical_100'
          : limitCents > 0 && ratio >= 0.8
            ? 'warning_80'
            : 'none';

      return {
        category: cat,
        spentCents,
        limitCents,
        ratio,
        alertStatus,
      };
    });
  }, [categories, budgets, transactions, currentYearMonth, currentMonthDate]);

  // Recurring Bills Detection from user's real transaction history
  const recurringBills = useMemo(
    () => detectRecurringBills(transactions),
    [transactions]
  );

  // Top Merchants for Monthly Report
  const topMerchants = useMemo(() => {
    const totals = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.kind !== 'expense') continue;
      totals.set(
        tx.merchant_name,
        (totals.get(tx.merchant_name) ?? 0) + tx.amount_cents
      );
    }
    return Array.from(totals.entries())
      .map(([merchant, cents]) => ({ merchant, cents }))
      .sort((a, b) => b.cents - a.cents)
      .slice(0, 5);
  }, [transactions]);

  // Global Search & Filter
  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (filterKind !== 'all' && tx.kind !== filterKind) return false;
      if (!q) return true;
      const cat = categories.find((c) => c.id === tx.category_id);
      return (
        tx.merchant_name.toLowerCase().includes(q) ||
        (tx.description?.toLowerCase().includes(q) ?? false) ||
        (cat?.name.toLowerCase().includes(q) ?? false) ||
        tx.transaction_date.includes(q)
      );
    });
  }, [transactions, categories, searchQuery, filterKind]);

  const handleSaveBudgetLimit = (categoryId: string) => {
    try {
      const cents = Math.abs(toCents(newLimitInput));
      if (cents <= 0) throw new Error('Must be > 0');
      upsertBudget(categoryId, currentMonthDate, cents);
      setEditingCategoryId(null);
      setNewLimitInput('');
    } catch {
      Alert.alert(t('bud.invalidTitle'), t('bud.invalidBody'));
    }
  };

  const handleExportCsv = async () => {
    try {
      // Spreadsheet apps run cells that start with = + - @ as formulas; neutralise them.
      const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
      const header = 'Date,Merchant,Kind,Category,Amount,Tax,Currency\n';
      const rows = filteredTransactions
        .map((tx) => {
          const cat =
            categories.find((c) => c.id === tx.category_id)?.name ?? 'Uncategorized';
          const amt = (tx.amount_cents / 100).toFixed(2);
          const tax = (tx.tax_cents / 100).toFixed(2);
          return `${tx.transaction_date},"${safe(tx.merchant_name).replace(/"/g, '""')}",${tx.kind},"${safe(cat).replace(/"/g, '""')}",${amt},${tax},${tx.currency}`;
        })
        .join('\n');

      const fileUri = `${FileSystem.cacheDirectory ?? ''}mango_export_${currentYearMonth}.csv`;
      await FileSystem.writeAsStringAsync(fileUri, header + rows);
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri, { mimeType: 'text/csv' });
      } else {
        Alert.alert(t('bud.csvExported'), t('bud.csvSaved', { count: filteredTransactions.length, path: fileUri }));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('bud.exportFailed');
      Alert.alert(t('bud.exportNotice'), msg);
    }
  };

  const handleExportPdfReport = async () => {
    const esc = (v: string) =>
      v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    try {
      const rowsHtml = filteredTransactions
        .map(
          (tx) =>
            `<tr><td>${esc(tx.transaction_date)}</td><td>${esc(tx.merchant_name)}</td><td>${t(`kind.${tx.kind}` as TKey)}</td><td>${esc(formatMoney(tx.amount_cents, tx.currency))}</td></tr>`
        )
        .join('');

      const html = `
        <html>
          <body style="font-family: -apple-system, Helvetica, sans-serif; padding: 24px;">
            <h1>${esc(t('bud.pdfTitle', { month: currentYearMonth }))}</h1>
            <table border="1" cellpadding="8" cellspacing="0" width="100%">
              <thead><tr><th>${t('bud.colDate')}</th><th>${t('bud.colMerchant')}</th><th>${t('bud.colType')}</th><th>${t('bud.colAmount')}</th></tr></thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </body>
        </html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
      } else {
        Alert.alert(t('bud.pdfGenerated'), t('bud.pdfSaved', { path: uri }));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('bud.pdfFailed');
      Alert.alert(t('bud.pdfNotice'), msg);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Active 80% and 100% Budget Threshold Alert Banner */}
      {budgetProgressRows.some((r) => r.alertStatus !== 'none') && (
        <View style={styles.alertBanner}>
          <Ionicons
            name="notifications-circle"
            size={24}
            color={MANGO_COLORS.warningAmber}
          />
          <View style={styles.alertTextCol}>
            <Text style={styles.alertTitle}>{t('bud.alertsActive')}</Text>
            {budgetProgressRows
              .filter((r) => r.alertStatus !== 'none')
              .map((r) => (
                <Text key={r.category.id} style={styles.alertItem}>
                  {t('bud.alertItem', {
                    category: sysName(r.category.name),
                    pct: Math.round(r.ratio * 100),
                    spent: formatMoney(r.spentCents),
                    limit: formatMoney(r.limitCents),
                  })}
                </Text>
              ))}
          </View>
        </View>
      )}

      {/* Monthly Category Budgets */}
      <Text style={styles.sectionTitle}>
        {t('bud.monthlyTitle', { month: currentYearMonth })}
      </Text>
      <Text style={styles.sectionSub}>
        {t('bud.monthlySub')}
      </Text>

      {budgetProgressRows.map(({ category, spentCents, limitCents, ratio, alertStatus }) => {
        const pct = Math.min(100, Math.round(ratio * 100));
        const barColor =
          alertStatus === 'critical_100'
            ? MANGO_COLORS.expenseRose
            : alertStatus === 'warning_80'
              ? MANGO_COLORS.warningAmber
              : category.color;

        return (
          <View key={category.id} style={styles.budgetCard}>
            <Pressable
              style={styles.budgetTopRow}
              onPress={() => {
                setEditingCategoryId(
                  editingCategoryId === category.id ? null : category.id
                );
                setNewLimitInput(
                  limitCents > 0 ? (limitCents / 100).toFixed(2) : '500.00'
                );
              }}
            >
              <View style={styles.budgetLeft}>
                <Ionicons
                  name={category.icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={category.color}
                />
                <Text style={styles.budgetName}>{sysName(category.name)}</Text>
                {alertStatus === 'warning_80' && (
                  <View style={styles.badge80}>
                    <Text style={styles.badge80Text}>{t('bud.badge80')}</Text>
                  </View>
                )}
                {alertStatus === 'critical_100' && (
                  <View style={styles.badge100}>
                    <Text style={styles.badge100Text}>{t('bud.badge100')}</Text>
                  </View>
                )}
              </View>
              <Text style={styles.budgetAmounts}>
                {formatMoney(spentCents)} /{' '}
                {limitCents > 0 ? formatMoney(limitCents) : t('bud.setLimit')}
              </Text>
            </Pressable>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${pct}%`, backgroundColor: barColor },
                ]}
              />
            </View>

            {editingCategoryId === category.id && (
              <View style={styles.editBudgetRow}>
                <TextInput
                  value={newLimitInput}
                  onChangeText={setNewLimitInput}
                  keyboardType="decimal-pad"
                  placeholder={t('bud.limitPlaceholder')}
                  placeholderTextColor={MANGO_COLORS.textMuted}
                  style={styles.budgetInput}
                />
                <Pressable
                  style={styles.saveLimitBtn}
                  onPress={() => handleSaveBudgetLimit(category.id)}
                >
                  <Text style={styles.saveLimitText}>{t('bud.save')}</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}

      {/* Detected Recurring Bills & Subscriptions */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        {t('bud.recurringTitle')}
      </Text>
      {recurringBills.length === 0 ? (
        <View style={styles.reportCard}>
          <Text style={styles.sectionSub}>
            {t('bud.recurringEmpty')}
          </Text>
        </View>
      ) : (
        recurringBills.map((bill) => (
          <View key={bill.normalizedMerchant} style={styles.recurringCard}>
            <View style={styles.recurringIcon}>
              <Ionicons
                name="repeat-outline"
                size={20}
                color={MANGO_COLORS.mangoAmber}
              />
            </View>
            <View style={styles.recurringMain}>
              <Text style={styles.recurringName}>{bill.displayMerchant}</Text>
              <Text style={styles.recurringMeta}>
                {t('bud.nextDue', { cadence: t(`cadence.${bill.cadence}` as TKey), date: bill.nextDueDate })}
              </Text>
            </View>
            <View style={styles.recurringRight}>
              <Text style={styles.recurringAmt}>
                {formatMoney(bill.expectedAmountCents)}
              </Text>
              {bill.amountVarianceCents > 0 && (
                <Text style={styles.varianceNote}>
                  {t('bud.variance', { amount: formatMoney(bill.amountVarianceCents) })}
                </Text>
              )}
            </View>
          </View>
        ))
      )}

      {/* Monthly Report: Top Merchants */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        {t('bud.topTitle')}
      </Text>
      <View style={styles.reportCard}>
        {topMerchants.length === 0 ? (
          <Text style={styles.sectionSub}>
            {t('bud.topEmpty', { month: currentYearMonth })}
          </Text>
        ) : (
          topMerchants.map((item, idx) => (
            <View key={item.merchant} style={styles.merchantRankRow}>
              <Text style={styles.rankIndex}>#{idx + 1}</Text>
              <Text style={styles.rankMerchant} numberOfLines={1}>
                {item.merchant}
              </Text>
              <Text style={styles.rankAmount}>{formatMoney(item.cents)}</Text>
            </View>
          ))
        )}
      </View>

      {/* Search, Filter & Export (CSV & PDF) */}
      <Text style={[styles.sectionTitle, { marginTop: 18 }]}>
        {t('bud.searchTitle')}
      </Text>
      <TextInput
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder={t('bud.searchPlaceholder')}
        placeholderTextColor={MANGO_COLORS.textMuted}
        style={styles.searchInput}
      />

      <View style={styles.filterPillsRow}>
        {(['all', 'expense', 'income', 'transfer'] as const).map((k) => (
          <Pressable
            key={k}
            style={[
              styles.filterPill,
              filterKind === k && styles.filterPillActive,
            ]}
            onPress={() => setFilterKind(k)}
          >
            <Text
              style={[
                styles.filterPillText,
                filterKind === k && styles.filterPillTextActive,
              ]}
            >
              {t(`kind.${k}` as TKey)}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.exportRow}>
        <Pressable
          style={styles.exportBtn}
          onPress={() => {
            void handleExportCsv();
          }}
        >
          <Ionicons
            name="download-outline"
            size={18}
            color={MANGO_COLORS.bgPrimary}
          />
          <Text style={styles.exportBtnText}>
            {t('bud.exportCsv', { count: filteredTransactions.length })}
          </Text>
        </Pressable>

        <Pressable
          style={styles.exportPdfBtn}
          onPress={() => {
            void handleExportPdfReport();
          }}
        >
          <Ionicons
            name="document-outline"
            size={18}
            color={MANGO_COLORS.textPrimary}
          />
          <Text style={styles.exportPdfText}>{t('bud.exportPdf')}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 18, paddingBottom: 42 },
  alertBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: MANGO_COLORS.warningSoft,
    borderWidth: 1,
    borderColor: MANGO_COLORS.warningAmber,
    borderRadius: 16,
    padding: 14,
    marginBottom: 18,
  },
  alertTextCol: { flex: 1 },
  alertTitle: {
    color: MANGO_COLORS.warningAmber,
    fontWeight: '800',
    fontSize: 14,
    marginBottom: 4,
  },
  alertItem: { color: MANGO_COLORS.textPrimary, fontSize: 12, lineHeight: 18 },
  sectionTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 4,
  },
  sectionSub: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 12,
  },
  budgetCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  budgetTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  budgetLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  budgetName: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  badge80: {
    backgroundColor: MANGO_COLORS.warningSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badge80Text: {
    color: MANGO_COLORS.warningAmber,
    fontSize: 9,
    fontWeight: '800',
  },
  badge100: {
    backgroundColor: MANGO_COLORS.expenseSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badge100Text: {
    color: MANGO_COLORS.expenseRose,
    fontSize: 9,
    fontWeight: '800',
  },
  budgetAmounts: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
  },
  progressTrack: {
    height: 8,
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderRadius: 999,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999 },
  editBudgetRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  budgetInput: {
    flex: 1,
    backgroundColor: MANGO_COLORS.bgPrimary,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: MANGO_COLORS.textPrimary,
  },
  saveLimitBtn: {
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingHorizontal: 16,
    justifyContent: 'center',
    borderRadius: 10,
  },
  saveLimitText: { color: MANGO_COLORS.bgPrimary, fontWeight: '800' },
  recurringCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  recurringIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  recurringMain: { flex: 1 },
  recurringName: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  recurringMeta: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  recurringRight: { alignItems: 'flex-end' },
  recurringAmt: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '800',
  },
  varianceNote: {
    color: MANGO_COLORS.warningAmber,
    fontSize: 10,
    marginTop: 2,
  },
  reportCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  merchantRankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: MANGO_COLORS.borderSubtle,
  },
  rankIndex: {
    color: MANGO_COLORS.mangoAmber,
    fontWeight: '800',
    width: 28,
  },
  rankMerchant: {
    flex: 1,
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  rankAmount: {
    color: MANGO_COLORS.textPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
  searchInput: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    marginTop: 6,
    marginBottom: 10,
  },
  filterPillsRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: MANGO_COLORS.bgCard,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  filterPillActive: {
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    borderColor: MANGO_COLORS.mangoAmber,
  },
  filterPillText: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  filterPillTextActive: { color: MANGO_COLORS.mangoAmber },
  exportRow: { flexDirection: 'row', gap: 10 },
  exportBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingVertical: 13,
    borderRadius: 12,
  },
  exportBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 13,
  },
  exportPdfBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: MANGO_COLORS.bgCard,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  exportPdfText: {
    color: MANGO_COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
});

