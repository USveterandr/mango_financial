import React from 'react';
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
import { formatMoney } from '@/core/money/money';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, useSystemName } from '@/i18n';

export default function StatementBulkReviewScreen() {
  const router = useRouter();
  const t = useT();
  const sysName = useSystemName();
  const rows = useMangoStore((s) => s.activeStatementDrafts);
  const categories = useMangoStore((s) => s.categories);
  const toggleRow = useMangoStore((s) => s.toggleStatementDraftRow);
  const updateRow = useMangoStore((s) => s.updateStatementDraftRow);
  const commitSelected = useMangoStore((s) => s.commitSelectedStatementDrafts);

  const selectedCount = rows.filter((r) => r.selected).length;
  const duplicatesCount = rows.filter((r) => r.isDuplicate).length;
  const transfersCount = rows.filter((r) => r.isSelfTransfer).length;
  const unconfirmedUncertainRows = rows.filter(
    (r) => r.selected && r.isUncertainAmount
  );

  const handleImportSelected = () => {
    if (unconfirmedUncertainRows.length > 0) {
      Alert.alert(
        t('srev.needConfirmTitle'),
        unconfirmedUncertainRows.length === 1
          ? t('srev.needConfirmOne')
          : t('srev.needConfirmMany', { count: unconfirmedUncertainRows.length })
      );
      return;
    }

    const imported = commitSelected();
    Alert.alert(
      t('srev.importedTitle'),
      t('srev.importedBody', { count: imported }),
      [{ text: t('srev.viewDashboard'), onPress: () => router.replace('/(tabs)') }]
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Summary Header */}
      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>
          {t('srev.parsed', { count: rows.length })}
        </Text>
        <View style={styles.badgeRow}>
          <View style={styles.statPill}>
            <Text style={styles.statPillText}>{t('srev.selected', { count: selectedCount })}</Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: MANGO_COLORS.expenseSoft }]}>
            <Text style={[styles.statPillText, { color: MANGO_COLORS.expenseRose }]}>
              {t('srev.duplicates', { count: duplicatesCount })}
            </Text>
          </View>
          <View style={[styles.statPill, { backgroundColor: MANGO_COLORS.transferSoft }]}>
            <Text style={[styles.statPillText, { color: MANGO_COLORS.transferBlue }]}>
              {t('srev.transfers', { count: transfersCount })}
            </Text>
          </View>
        </View>
      </View>

      {rows.map((row) => {
        const cat = categories.find((c) => c.id === row.categoryId);
        return (
          <View
            key={row.rowId}
            style={[
              styles.rowCard,
              !row.selected && styles.rowCardSkipped,
              row.isUncertainAmount && styles.rowCardUncertain,
            ]}
          >
            <Pressable
              style={styles.rowHeader}
              onPress={() => toggleRow(row.rowId)}
            >
              <Ionicons
                name={row.selected ? 'checkbox' : 'square-outline'}
                size={22}
                color={
                  row.selected ? MANGO_COLORS.mangoAmber : MANGO_COLORS.textMuted
                }
              />
              <View style={styles.rowMain}>
                <Text style={styles.rowMerchant}>{row.merchantName}</Text>
                <Text style={styles.rowMeta}>
                  {row.transactionDate} • {cat ? sysName(cat.name) : t('srev.categoryFallback')}
                </Text>
              </View>
              <Text
                style={[
                  styles.rowAmount,
                  row.isSelfTransfer
                    ? { color: MANGO_COLORS.transferBlue }
                    : row.kind === 'income'
                      ? { color: MANGO_COLORS.incomeEmerald }
                      : { color: MANGO_COLORS.textPrimary },
                ]}
              >
                {row.isSelfTransfer
                  ? `⇄ ${formatMoney(row.amountCents)}`
                  : row.kind === 'income'
                    ? `+${formatMoney(row.amountCents)}`
                    : `-${formatMoney(row.amountCents)}`}
              </Text>
            </Pressable>

            {/* Duplicate Warning Pill */}
            {row.isDuplicate && (
              <View style={styles.inlineWarning}>
                <Ionicons
                  name="copy-outline"
                  size={14}
                  color={MANGO_COLORS.expenseRose}
                />
                <Text style={styles.inlineWarningText}>
                  {t('srev.dupSkipped', { reason: row.duplicateReason ?? '' })}
                </Text>
              </View>
            )}

            {/* Self-Transfer Notice */}
            {row.isSelfTransfer && (
              <View style={styles.inlineTransfer}>
                <Ionicons
                  name="swap-horizontal-outline"
                  size={14}
                  color={MANGO_COLORS.transferBlue}
                />
                <Text style={styles.inlineTransferText}>
                  {t('srev.internal')}
                </Text>
              </View>
            )}

            {/* Uncertain OCR Amount Confirmation Button */}
            {row.isUncertainAmount && (
              <View style={styles.inlineUncertain}>
                <Text style={styles.inlineUncertainText}>
                  Uncertain OCR digit in {formatMoney(row.amountCents)}. Please verify:
                </Text>
                <Pressable
                  style={styles.confirmInlineBtn}
                  onPress={() =>
                    updateRow(row.rowId, {
                      isUncertainAmount: false,
                      confidence: 1.0,
                    })
                  }
                >
                  <Text style={styles.confirmInlineBtnText}>{t('srev.confirmAmount')}</Text>
                </Pressable>
              </View>
            )}
          </View>
        );
      })}

      <Pressable style={styles.commitBtn} onPress={handleImportSelected}>
        <Ionicons
          name="checkmark-done-outline"
          size={20}
          color={MANGO_COLORS.bgPrimary}
        />
        <Text style={styles.commitBtnText}>
          {t('srev.importN', { count: selectedCount })}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 16, paddingBottom: 40 },
  summaryCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 16,
  },
  summaryTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 10,
  },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  statPill: {
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  statPillText: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 11,
    fontWeight: '800',
  },
  rowCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  rowCardSkipped: { opacity: 0.55 },
  rowCardUncertain: {
    borderColor: MANGO_COLORS.warningAmber,
    borderWidth: 1.5,
  },
  rowHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowMain: { flex: 1 },
  rowMerchant: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  rowMeta: { color: MANGO_COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  rowAmount: { fontSize: 15, fontWeight: '800' },
  inlineWarning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: MANGO_COLORS.expenseSoft,
    padding: 8,
    borderRadius: 8,
  },
  inlineWarningText: {
    color: MANGO_COLORS.expenseRose,
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  inlineTransfer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: MANGO_COLORS.transferSoft,
    padding: 8,
    borderRadius: 8,
  },
  inlineTransferText: {
    color: MANGO_COLORS.transferBlue,
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
  },
  inlineUncertain: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 10,
    backgroundColor: MANGO_COLORS.warningSoft,
    padding: 10,
    borderRadius: 10,
  },
  inlineUncertainText: {
    color: MANGO_COLORS.warningAmber,
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  confirmInlineBtn: {
    backgroundColor: MANGO_COLORS.warningAmber,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  confirmInlineBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 12,
  },
  commitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MANGO_COLORS.mangoAmber,
    borderRadius: 14,
    paddingVertical: 15,
    marginTop: 12,
  },
  commitBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});

