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
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { Ionicons } from '@expo/vector-icons';
import { useMangoStore, type StatementDraftRow } from '@/stores/useMangoStore';
import {
  parseCsvStatement,
  parseOfxStatement,
  parseStatementTextLayer,
  type ParsedStatementRow,
} from '@/core/parsers/statementParser';
import {
  detectDuplicateTransaction,
  detectSelfTransfer,
} from '@/core/deduplication/deduplication';
import { proposeCategoryForMerchant } from '@/core/categorizer/categorizer';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, useSystemName } from '@/i18n';

export default function StatementsScreen() {
  const router = useRouter();
  const t = useT();
  const sysName = useSystemName();
  const accounts = useMangoStore((s) => s.accounts);
  const categories = useMangoStore((s) => s.categories);
  const transactions = useMangoStore((s) => s.transactions);
  const merchantRules = useMangoStore((s) => s.merchantRules);
  const profile = useMangoStore((s) => s.profile);
  const setStatementDrafts = useMangoStore((s) => s.setStatementDrafts);

  const [selectedAccountId, setSelectedAccountId] = useState(
    accounts[0]?.id ?? 'acc-checking'
  );
  const [isReadingFile, setIsReadingFile] = useState(false);

  const buildDraftRowsAndNavigate = (parsedRows: ParsedStatementRow[]) => {
    const draftRows: StatementDraftRow[] = parsedRows.map((row, idx) => {
      const dup = detectDuplicateTransaction(
        {
          userId: profile.id,
          transactionDate: row.transactionDate,
          amountCents: row.amountCents,
          merchantName: row.merchantName,
        },
        transactions
      );

      const transfer = detectSelfTransfer(
        {
          accountId: selectedAccountId,
          transactionDate: row.transactionDate,
          amountCents: row.amountCents,
          kind: row.kind,
          merchantOrDescription: `${row.merchantName} ${row.description}`,
        },
        transactions,
        accounts
      );

      const catProposal = proposeCategoryForMerchant(
        row.merchantName,
        categories,
        merchantRules,
        transfer.isSelfTransfer ? 'transfer' : row.kind
      );

      return {
        rowId: `stmt-row-${Date.now()}-${idx}`,
        transactionDate: row.transactionDate,
        merchantName: row.merchantName,
        description: row.description,
        amountCents: row.amountCents,
        kind: transfer.isSelfTransfer ? 'transfer' : row.kind,
        categoryId:
          catProposal.categoryId ?? categories[0]?.id ?? 'cat-groceries',
        confidence: row.confidence,
        isUncertainAmount: row.isUncertainAmount,
        isDuplicate: dup.isDuplicate,
        duplicateReason: dup.reasonKey ? t(dup.reasonKey, dup.reasonParams) : dup.reason,
        isSelfTransfer: transfer.isSelfTransfer,
        transferTargetAccountId: transfer.targetAccountId,
        selected: !dup.isDuplicate,
      };
    });

    setStatementDrafts(selectedAccountId, draftRows);
    router.push('/statements/review');
  };

  const handlePickStatementFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'text/csv',
          'text/comma-separated-values',
          'application/pdf',
          'application/x-ofx',
          'text/plain',
          'image/*',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      const nameLower = asset.name.toLowerCase();

      setIsReadingFile(true);

      // 1. Exact deterministic parsers for CSV and OFX/QFX files
      if (
        nameLower.endsWith('.csv') ||
        nameLower.endsWith('.ofx') ||
        nameLower.endsWith('.qfx') ||
        nameLower.endsWith('.txt')
      ) {
        const content = await FileSystem.readAsStringAsync(asset.uri);
        const parsed =
          nameLower.endsWith('.ofx') || nameLower.endsWith('.qfx')
            ? parseOfxStatement(content)
            : parseCsvStatement(content);

        if (parsed.rows.length === 0) {
          Alert.alert(t('stm.noRowsTitle'), t('stm.noRowsBody'));
          return;
        }
        buildDraftRowsAndNavigate(parsed.rows);
        return;
      }

      // 2. PDF or Image statement: first try local text extraction, then escalate to Cloud Layer 2 (`process-document`)
      if (isSupabaseConfigured) {
        const base64Data = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
        const { data, error } = await supabase.functions.invoke(
          'process-document',
          {
            body: {
              base64Data,
              mimeType: asset.mimeType || 'application/pdf',
              sourceType: 'bank_statement',
            },
          }
        );

        if (error) {
          const status = (error as { context?: { status?: number } }).context?.status;
          if (status === 402) {
            Alert.alert(t('scan.limitTitleShort'), t('scan.limitBodyShort'), [
              { text: t('common.notNow'), style: 'cancel' },
              { text: t('scan.viewPlans'), onPress: () => router.push('/paywall') },
            ]);
            return;
          }
          throw new Error(error.message);
        }

        const cloudTxList = data?.parsed?.transactions as
          | Array<{
              date: string;
              description: string;
              amountCents: number;
              confidence?: number;
              isUncertainAmount?: boolean;
            }>
          | undefined;

        if (cloudTxList && cloudTxList.length > 0) {
          const mappedRows: ParsedStatementRow[] = cloudTxList.map((c) => ({
            externalId: null,
            transactionDate: c.date,
            merchantName: c.description,
            description: c.description,
            amountCents: Math.abs(c.amountCents),
            kind: c.amountCents < 0 ? 'expense' : 'income',
            runningBalanceCents: null,
            confidence: c.confidence ?? 0.92,
            isUncertainAmount: Boolean(c.isUncertainAmount),
          }));
          buildDraftRowsAndNavigate(mappedRows);
          return;
        }
      }

      // Fallback: inspect text layer if readable as UTF-8 text stream
      const rawContent = await FileSystem.readAsStringAsync(asset.uri);
      const parsedTextLayer = parseStatementTextLayer(rawContent);
      if (parsedTextLayer.rows.length > 0) {
        buildDraftRowsAndNavigate(parsedTextLayer.rows);
        return;
      }

      Alert.alert(t('stm.cantReadTitle'), t('stm.cantReadBody'));
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('stm.errorFallback');
      Alert.alert(t('stm.errorTitle'), msg);
    } finally {
      setIsReadingFile(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.securityBanner}>
        <Ionicons
          name="shield-checkmark-outline"
          size={20}
          color={MANGO_COLORS.incomeEmerald}
        />
        <Text style={styles.securityText}>
          {t('stm.banner')}
        </Text>
      </View>

      <Text style={styles.label}>{t('stm.selectAccount')}</Text>
      <View style={styles.accountChips}>
        {accounts.map((acc) => (
          <Pressable
            key={acc.id}
            style={[
              styles.accountChip,
              selectedAccountId === acc.id && styles.accountChipActive,
            ]}
            onPress={() => setSelectedAccountId(acc.id)}
          >
            <Text
              style={[
                styles.accountChipText,
                selectedAccountId === acc.id && styles.accountChipTextActive,
              ]}
            >
              {sysName(acc.name)}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.uploadCard}>
        <Ionicons
          name="cloud-upload-outline"
          size={48}
          color={MANGO_COLORS.mangoAmber}
        />
        <Text style={styles.uploadTitle}>
          {t('stm.importTitle')}
        </Text>
        <Text style={styles.uploadDesc}>
          {t('stm.importDesc')}
        </Text>
        {isReadingFile ? (
          <View style={styles.readingRow}>
            <ActivityIndicator size="small" color={MANGO_COLORS.mangoAmber} />
            <Text style={styles.readingText}>{t('stm.parsing')}</Text>
          </View>
        ) : (
          <Pressable
            style={styles.uploadBtn}
            onPress={() => {
              void handlePickStatementFile();
            }}
          >
            <Ionicons
              name="folder-open-outline"
              size={20}
              color={MANGO_COLORS.bgPrimary}
            />
            <Text style={styles.uploadBtnText}>
              {t('stm.choose')}
            </Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 18, paddingBottom: 40 },
  securityBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: MANGO_COLORS.incomeSoft,
    borderRadius: 14,
    padding: 14,
    marginBottom: 18,
  },
  securityText: {
    flex: 1,
    color: MANGO_COLORS.textPrimary,
    fontSize: 12,
    lineHeight: 18,
  },
  label: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  accountChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 18,
  },
  accountChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: MANGO_COLORS.bgCard,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  accountChipActive: {
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    borderColor: MANGO_COLORS.mangoAmber,
  },
  accountChipText: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  accountChipTextActive: {
    color: MANGO_COLORS.mangoAmber,
  },
  uploadCard: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 24,
  },
  uploadTitle: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 10,
    textAlign: 'center',
  },
  uploadDesc: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 18,
  },
  readingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  readingText: {
    color: MANGO_COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
  },
  uploadBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 15,
  },
});
