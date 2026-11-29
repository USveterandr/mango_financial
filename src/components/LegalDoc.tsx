import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MANGO_COLORS } from '@/constants/theme';
import { useT, type TKey } from '@/i18n';

/** Renders a legal document whose copy lives in the i18n dictionaries (keys legal.<doc>.*). */
export function LegalDoc({ doc, sections }: { doc: 'privacy' | 'terms'; sections: number }) {
  const t = useT();
  const k = (suffix: string) => `legal.${doc}.${suffix}` as TKey;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.heading}>{t(k('heading'))}</Text>
      <Text style={styles.updated}>{t(k('updated'))}</Text>
      {Array.from({ length: sections }, (_, i) => (
        <View key={i} style={styles.section}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{t(k(`s${i + 1}.title`))}</Text>
          <Text style={styles.body} selectable>{t(k(`s${i + 1}.body`))}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: MANGO_COLORS.bgPrimary },
  content: { padding: 20, paddingBottom: 40 },
  heading: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 22,
    fontWeight: '900',
  },
  updated: {
    color: MANGO_COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 20,
  },
  section: {
    backgroundColor: MANGO_COLORS.bgCard,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: MANGO_COLORS.borderSubtle,
  },
  sectionTitle: {
    color: MANGO_COLORS.mangoAmber,
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 6,
  },
  body: {
    color: MANGO_COLORS.textPrimary,
    fontSize: 13,
    lineHeight: 20,
  },
});

