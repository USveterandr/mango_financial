import { useEffect, useCallback } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { useMangoStore } from '@/stores/useMangoStore';
import { t } from '@/i18n';

/**
 * Enforces the two non-negotiable store & security requirements:
 *   1. Immediate Privacy Shield when the app transitions to `inactive` or `background`
 *      so iOS/Android app-switcher snapshots never capture account balances or receipts.
 *   2. Automatic Biometric Lock after 60 seconds (`profile.auto_lock_seconds`) in background.
 */
export function useBiometricAppLock() {
  const isAuthenticated = useMangoStore((s) => s.isAuthenticated);
  const isLocked = useMangoStore((s) => s.isLocked);
  const isPrivacyShieldVisible = useMangoStore((s) => s.isPrivacyShieldVisible);
  const lastBackgroundedAtMs = useMangoStore((s) => s.lastBackgroundedAtMs);
  const biometricEnabled = useMangoStore((s) => s.profile.biometric_lock_enabled);
  const autoLockSeconds = useMangoStore((s) => s.profile.auto_lock_seconds);

  const setLocked = useMangoStore((s) => s.setLocked);
  const setPrivacyShieldVisible = useMangoStore((s) => s.setPrivacyShieldVisible);
  const recordBackgroundTimestamp = useMangoStore((s) => s.recordBackgroundTimestamp);

  const promptBiometricUnlock = useCallback(async (): Promise<boolean> => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        // Fallback in simulator or un-enrolled device
        setLocked(false);
        setPrivacyShieldVisible(false);
        return true;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: t('lock.prompt'),
        fallbackLabel: t('lock.passcode'),
        cancelLabel: t('common.cancel'),
        disableDeviceFallback: false,
      });

      if (result.success) {
        setLocked(false);
        setPrivacyShieldVisible(false);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [setLocked, setPrivacyShieldVisible]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === 'inactive' || nextState === 'background') {
        setPrivacyShieldVisible(true);
        if (nextState === 'background' && lastBackgroundedAtMs === null) {
          recordBackgroundTimestamp(Date.now());
        }
      } else if (nextState === 'active') {
        const now = Date.now();
        const elapsedMs =
          lastBackgroundedAtMs !== null ? now - lastBackgroundedAtMs : 0;
        recordBackgroundTimestamp(null);

        if (biometricEnabled && elapsedMs >= autoLockSeconds * 1000) {
          setLocked(true);
          void promptBiometricUnlock();
        } else if (!isLocked) {
          setPrivacyShieldVisible(false);
        }
      }
    };

    const subscription = AppState.addEventListener('change', handleAppStateChange);
    return () => subscription.remove();
  }, [
    isAuthenticated,
    biometricEnabled,
    autoLockSeconds,
    lastBackgroundedAtMs,
    isLocked,
    setLocked,
    setPrivacyShieldVisible,
    recordBackgroundTimestamp,
    promptBiometricUnlock,
  ]);

  return {
    isLocked,
    isPrivacyShieldVisible,
    promptBiometricUnlock,
    lockNow: () => {
      setPrivacyShieldVisible(true);
      setLocked(true);
    },
  };
}

