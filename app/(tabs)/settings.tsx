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
import { useBiometricAppLock } from '@/hooks/useBiometricAppLock';
import { supabase, isSupabaseConfigured } from '@/services/supabase';
import { MANGO_COLORS } from '@/constants/theme';
import { effectiveTier, scanLimitFor } from '@/core/plans';
import { useT } from '@/i18n';
import { signOutPurchases } from '@/services/purchases';
import { LanguageToggle } from '@/components/LanguageToggle';

export default function SettingsAndVaultScreen() {
  const router = useRouter();
  const t = useT();
  const profile = useMangoStore((s) => s.profile);
  const tier = effectiveTier(profile.subscription_tier, profile.subscription_expires_at, Date.now());
  const transactions = useMangoStore((s) => s.transactions);
  const accounts = useMangoStore((s) => s.accounts);
  const signOutUser = useMangoStore((s) => s.signOutUser);
  const deleteAllUserDataAndAccount = useMangoStore(
    (s) => s.deleteAllUserDataAndAccount
  );
  const { lockNow } = useBiometricAppLock();

  const handleDeleteAccountAndAllData = () => {
    Alert.alert(
      t('settings.deleteTitle'),
      t('settings.deleteBody', {
        email: profile.email ?? '',
        accounts: accounts.length,
        transactions: transactions.length,
      }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('settings.deleteConfirm'),
          style: 'destructive',
          onPress: async () => {
            if (isSupabaseConfigured) {
              // Only wipe the device after the server confirms the account is gone.
              const { error } = await supabase.functions.invoke('delete-user-account');
              if (error) {
                Alert.alert(t('settings.deleteFailedTitle'), t('settings.deleteFailedBody'));
                return;
              }
              await supabase.auth.signOut().catch(() => {});
            }
            await signOutPurchases();
            deleteAllUserDataAndAccount();
            router.replace('/(auth)/sign-in');
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* Account & Subscription Card */}
      <View style={styles.card}>
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={24} color={MANGO_COLORS.bgPrimary} />
          </View>
          <View style={styles.profileText}>
            <Text style={styles.email}>{profile.email}</Text>
            <Text style={styles.tierBadge}>
              {tier === 'free'
                ? t('settings.planFree', { used: profile.monthly_scan_count, limit: scanLimitFor('free') ?? 0 })
                : t('settings.planPaid', { tier: tier.toUpperCase() }) +
                  (profile.subscription_is_trial ? t('settings.planTrial') : '')}
            </Text>
          </View>
        </View>

        <Pressable
          style={styles.proBtn}
          onPress={() => router.push('/paywall')}
        >
          <Ionicons name="sparkles" size={18} color={MANGO_COLORS.bgPrimary} />
          <Text style={styles.proBtnText}>
            {tier === 'free' ? t('settings.viewPlans') : t('settings.manageSub')}
          </Text>
        </Pressable>
      </View>

      {/* Biometric & Privacy Controls */}
      <Text style={styles.sectionTitle}>{t('settings.securityTitle')}</Text>
      <View style={styles.card}>
        <View style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <Ionicons
              name="finger-print-outline"
              size={22}
              color={MANGO_COLORS.mangoAmber}
            />
            <View>
              <Text style={styles.settingName}>
                {t('settings.biometricName')}
              </Text>
              <Text style={styles.settingDesc}>
                {t('settings.biometricDesc', { seconds: profile.auto_lock_seconds })}
              </Text>
            </View>
          </View>
          <Pressable style={styles.lockNowBtn} onPress={lockNow}>
            <Text style={styles.lockNowText}>{t('settings.lockNow')}</Text>
          </Pressable>
        </View>

        <View style={styles.divider} />

        <View style={styles.settingRow}>
          <View style={styles.settingLeft}>
            <Ionicons
              name="lock-closed-outline"
              size={22}
              color={MANGO_COLORS.incomeEmerald}
            />
            <View>
              <Text style={styles.settingName}>
                {t('settings.storageName')}
              </Text>
              <Text style={styles.settingDesc}>
                {t('settings.storageDesc')}
              </Text>
            </View>
          </View>
        </View>
      </View>

      <Text style={styles.sectionTitle}>{t('settings.languageTitle')}</Text>
      <View style={[styles.card, { alignItems: 'center' }]}>
        <LanguageToggle />
      </View>

      <Text style={styles.sectionTitle}>{t('settings.legalTitle')}</Text>
      <View style={styles.card}>
        <Pressable
          style={styles.linkRow}
          onPress={() => router.push('/legal/privacy')}
        >
          <Text style={styles.linkText}>{t('settings.privacy')}</Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={MANGO_COLORS.textMuted}
          />
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          style={styles.linkRow}
          onPress={() => router.push('/legal/terms')}
        >
          <Text style={styles.linkText}>{t('settings.terms')}</Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={MANGO_COLORS.textMuted}
          />
        </Pressable>

        <View style={styles.divider} />

        <Pressable
          style={styles.linkRow}
          onPress={() => {
            void signOutPurchases();
            signOutUser();
            router.replace('/(auth)/sign-in');
          }}
        >
          <Text style={styles.linkText}>{t('settings.signOut')}</Text>
          <Ionicons
            name="log-out-outline"
            size={18}
            color={MANGO_COLORS.textMuted}
          />
        </Pressable>
      </View>

      {/* Mandatory Apple 5.1.1(v) & Google Play Account & Data Deletion */}
      <Text style={styles.sectionTitle}>{t('settings.dataTitle')}</Text>
      <Pressable
        style={styles.deleteAccountBtn}
        onPress={handleDeleteAccountAndAllData}
      >
        <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
        <Text style={styles.deleteAccountText}>
          {t('settings.deleteBtn')}
        </Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 18, paddingBottom: 42 },
  card: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    marginBottom: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: MANGO_COLORS.mangoAmber,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileText: { flex: 1 },
  email: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
  tierBadge: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 3,
  },
  proBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingVertical: 12,
    borderRadius: 12,
  },
  proBtnText: {
    color: MANGO_COLORS.bgPrimary,
    fontWeight: '800',
    fontSize: 14,
  },
  sectionTitle: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  settingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  settingName: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  settingDesc: {
    color: MANGO_COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
  },
  lockNowBtn: {
    backgroundColor: MANGO_COLORS.bgPrimary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  lockNowText: {
    color: MANGO_COLORS.mangoAmber,
    fontWeight: '800',
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: MANGO_COLORS.borderSubtle,
    marginVertical: 12,
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
  },
  linkText: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  deleteAccountBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: MANGO_COLORS.expenseRose,
    paddingVertical: 15,
    borderRadius: 14,
  },
  deleteAccountText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
  },
});

