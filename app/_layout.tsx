import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useMangoStore } from '@/stores/useMangoStore';
import { useBiometricAppLock } from '@/hooks/useBiometricAppLock';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, useLanguageStore } from '@/i18n';
import { initPrivacySafeSentry } from '@/services/telemetry';

initPrivacySafeSentry(); // no-op unless EXPO_PUBLIC_SENTRY_DSN is set; scrubs amounts/merchants

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      retry: 1,
    },
  },
});

export default function RootLayout() {
  const router = useRouter();
  const t = useT();
  const hydrateLanguage = useLanguageStore((s) => s.hydrate);
  useEffect(() => {
    void hydrateLanguage();
  }, [hydrateLanguage]);
  const segments = useSegments();
  const navigationState = useRootNavigationState();
  const isAuthenticated = useMangoStore((s) => s.isAuthenticated);
  const { isLocked, isPrivacyShieldVisible, promptBiometricUnlock } =
    useBiometricAppLock();

  useEffect(() => {
    if (!navigationState?.key) return;
    const inAuthGroup = segments[0] === '(auth)';
    if (!isAuthenticated && !inAuthGroup) {
      router.replace('/(auth)/sign-in');
    } else if (isAuthenticated && inAuthGroup) {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, segments, router, navigationState?.key]);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style="light" />
        <View style={styles.root}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: MANGO_COLORS.bgPrimary },
            headerTintColor: MANGO_COLORS.textPrimary,
            headerTitleStyle: { fontWeight: '700' },
            contentStyle: { backgroundColor: MANGO_COLORS.bgPrimary },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
          <Stack.Screen
            name="scan/review"
            options={{
              title: t('nav.verifyScan'),
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="statements/review"
            options={{
              title: t('nav.bulkReview'),
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="paywall/index"
            options={{
              title: t('nav.plans'),
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="legal/terms"
            options={{
              title: t('nav.terms'),
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="legal/privacy"
            options={{
              title: t('nav.privacyOnly'),
              presentation: 'modal',
            }}
          />
        </Stack>

        {(isPrivacyShieldVisible || isLocked) && (
          <View style={styles.privacyShield}>
            <View style={styles.shieldBadge}>
              <Ionicons
                name="shield-checkmark"
                size={48}
                color={MANGO_COLORS.mangoAmber}
              />
            </View>
            <Text style={styles.shieldTitle}>{t('shield.title')}</Text>
            <Text style={styles.shieldSubtitle}>
              {isLocked
                ? t('shield.locked')
                : t('shield.active')}
            </Text>
            {isLocked && (
              <Pressable
                style={styles.unlockButton}
                onPress={() => {
                  void promptBiometricUnlock();
                }}
              >
                <Ionicons
                  name="finger-print-outline"
                  size={20}
                  color={MANGO_COLORS.bgPrimary}
                />
                <Text style={styles.unlockButtonText}>
                  {t('shield.unlock')}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: MANGO_COLORS.bgPrimary,
  },
  privacyShield: {
    ...StyleSheet.absoluteFill,
    backgroundColor: MANGO_COLORS.bgPrimary,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    zIndex: 9999,
  },
  shieldBadge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: MANGO_COLORS.mangoAmberSoft,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  shieldTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: MANGO_COLORS.textPrimary,
    marginBottom: 8,
  },
  shieldSubtitle: {
    fontSize: 15,
    color: MANGO_COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  unlockButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: MANGO_COLORS.mangoAmber,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 14,
  },
  unlockButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: MANGO_COLORS.bgPrimary,
  },
});

