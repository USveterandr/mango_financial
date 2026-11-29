import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { MANGO_COLORS } from '@/constants/theme';
import { useLanguage, useT, type LanguagePref } from '@/i18n';

const OPTIONS: { pref: LanguagePref; label: string }[] = [
  { pref: 'en', label: 'English' },
  { pref: 'es', label: 'Español' },
];

/** Two-option language switch. Picking one overrides the device language until changed again. */
export function LanguageToggle() {
  const { language, setPref } = useLanguage();
  const t = useT();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t('auth.language')} style={styles.row}>
      {OPTIONS.map((o) => {
        const active = language === o.pref;
        return (
          <Pressable
            key={o.pref}
            accessibilityRole="radio"
            accessibilityState={{ selected: active }}
            hitSlop={6}
            style={[styles.pill, active && styles.pillActive]}
            onPress={() => {
              void Haptics.selectionAsync();
              setPref(o.pref);
            }}
          >
            <Text style={[styles.text, active && styles.textActive]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  pill: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 16,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
    backgroundColor: MANGO_COLORS.bgCard,
  },
  pillActive: { borderColor: MANGO_COLORS.mangoAmber, backgroundColor: MANGO_COLORS.mangoAmberSoft },
  text: { color: MANGO_COLORS.textSecondary, fontSize: 14, fontWeight: '700' },
  textActive: { color: MANGO_COLORS.mangoAmber },
});
