import React from 'react';
import { View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';

function TabIconBadge({
  name,
  color,
  size,
  focused,
  bgColor,
}: {
  name: keyof typeof Ionicons.glyphMap;
  color: string;
  size: number;
  focused: boolean;
  bgColor: string;
}) {
  return (
    <View
      style={{
        paddingHorizontal: 12,
        paddingVertical: 3,
        borderRadius: 14,
        backgroundColor: focused ? bgColor : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={name} size={size - 1} color={color} />
    </View>
  );
}

export default function TabLayout() {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 8);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarActiveTintColor: theme.colors.tabBarActive,
        tabBarInactiveTintColor: theme.colors.tabBarInactive,
        tabBarStyle: {
          backgroundColor: theme.colors.tabBarBg,
          borderTopColor: theme.colors.tabBarBorder,
          borderTopWidth: 1,
          height: 60 + bottomInset,
          paddingBottom: bottomInset,
          paddingTop: 6,
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: fonts.uiBold,
          fontSize: 11,
          marginTop: 2,
        },
        tabBarItemStyle: {
          minHeight: 44,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Hoje',
          tabBarAccessibilityLabel: 'Aba Hoje — Versículo do dia, leitura e sequência',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconBadge
              name={focused ? 'sunny' : 'sunny-outline'}
              size={size}
              color={String(color)}
              focused={focused}
              bgColor={theme.colors.goldBg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="bible"
        options={{
          title: 'Bíblia',
          tabBarAccessibilityLabel: 'Aba Bíblia — Leitor, busca, favoritos e áudio',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconBadge
              name={focused ? 'book' : 'book-outline'}
              size={size}
              color={String(color)}
              focused={focused}
              bgColor={theme.colors.goldBg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="plan"
        options={{
          title: 'Planos',
          tabBarAccessibilityLabel: 'Aba Planos de Leitura e Lembretes',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconBadge
              name={focused ? 'calendar' : 'calendar-outline'}
              size={size}
              color={String(color)}
              focused={focused}
              bgColor={theme.colors.goldBg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Explorar',
          tabBarAccessibilityLabel: 'Aba Explorar — Linhagens, versões, quiz e temas',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconBadge
              name={focused ? 'compass' : 'compass-outline'}
              size={size}
              color={String(color)}
              focused={focused}
              bgColor={theme.colors.goldBg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarAccessibilityLabel: 'Aba Perfil — Conta, nuvem, backup e aparência',
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconBadge
              name={focused ? 'person' : 'person-outline'}
              size={size}
              color={String(color)}
              focused={focused}
              bgColor={theme.colors.goldBg}
            />
          ),
        }}
      />

      {/* Secondary routes accessible from Hoje & Explorar without cluttering the 5 main tabs */}
      <Tabs.Screen
        name="compare"
        options={{
          href: null,
          title: 'Comparar Versões',
        }}
      />
      <Tabs.Screen
        name="characters"
        options={{
          href: null,
          title: 'Linhagens',
        }}
      />
      <Tabs.Screen
        name="quiz"
        options={{
          href: null,
          title: 'Quiz Bíblico',
        }}
      />
    </Tabs>
  );
}
