import React from 'react';
import { Tabs } from 'expo-router';
import { useT } from '@/i18n';
import { Ionicons } from '@expo/vector-icons';
import { MANGO_COLORS } from '@/constants/theme';

export default function TabsLayout() {
  const t = useT();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: MANGO_COLORS.bgPrimary },
        headerTintColor: MANGO_COLORS.textPrimary,
        headerTitleStyle: { fontWeight: '800', fontSize: 18 },
        tabBarStyle: {
          backgroundColor: MANGO_COLORS.bgCard,
          borderTopColor: MANGO_COLORS.borderSubtle,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarActiveTintColor: MANGO_COLORS.mangoAmber,
        tabBarInactiveTintColor: MANGO_COLORS.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('nav.dashboard'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="pie-chart-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: t('nav.scan'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="scan-circle-outline" size={size + 2} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="statements"
        options={{
          title: t('nav.statements'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="document-text-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: t('nav.budgets'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bar-chart-outline" size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('nav.settings'),
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="shield-half-outline" size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}

