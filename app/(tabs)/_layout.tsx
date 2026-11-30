import React from 'react';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/src/shared/hooks/useTheme';

export default function TabLayout() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.gold,
        tabBarInactiveTintColor: theme.colors.tabBarInactive,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBarBg,
          borderTopColor: theme.colors.tabBarBorder,
          height: 56 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
          elevation: 6,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.04,
          shadowRadius: 8,
        },
        tabBarLabelStyle: {
          fontFamily: 'Nunito_700Bold',
          fontSize: 11,
        },
        tabBarItemStyle: {
          minHeight: 44,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Bíblia',
          tabBarAccessibilityLabel: 'Aba Leitura da Bíblia Sagrada',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'book' : 'book-outline'} size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'Devocional',
          tabBarAccessibilityLabel: 'Aba Planos de Leitura e Devocional Diário',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'heart' : 'heart-outline'} size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="characters"
        options={{
          title: 'Linhagens',
          tabBarAccessibilityLabel: 'Aba Genealogias e Personagens Bíblicos',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'git-network' : 'git-network-outline'} size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="compare"
        options={{
          title: 'Versões',
          tabBarAccessibilityLabel: 'Aba Comparação e Concordância de Versões Bíblicas',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'layers' : 'layers-outline'} size={size} color={String(color)} />
          ),
        }}
      />
      <Tabs.Screen
        name="quiz"
        options={{
          title: 'Estudo',
          tabBarAccessibilityLabel: 'Aba Estudo Bíblico e Conhecimento da Palavra',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'library' : 'library-outline'} size={size} color={String(color)} />
          ),
        }}
      />
    </Tabs>
  );
}
