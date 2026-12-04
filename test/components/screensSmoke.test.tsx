import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { themeLight, themeDark, VERSE_HIGHLIGHTS } from '@/src/shared/constants/theme';
import { fonts } from '@/src/shared/constants/typography';

vi.mock('@expo/vector-icons', () => ({
  Ionicons: (props: Record<string, unknown>) => React.createElement('span', props),
}));
vi.mock('expo-router', () => ({
  router: {
    push: vi.fn(),
    replace: vi.fn(),
    navigate: vi.fn(),
    back: vi.fn(),
    canGoBack: vi.fn(() => false),
  },
  useLocalSearchParams: () => ({}),
  useFocusEffect: vi.fn(),
}));
vi.mock('expo-sqlite', () => ({
  openDatabaseAsync: vi.fn(),
  useSQLiteContext: vi.fn(),
}));
vi.mock('expo-speech', () => ({
  speak: vi.fn(),
  stop: vi.fn(),
  isSpeakingAsync: vi.fn(async () => false),
}));
vi.mock('expo-secure-store', () => ({
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));
vi.mock('expo-file-system', () => ({
  documentDirectory: '/tmp/',
  writeAsStringAsync: vi.fn(),
  readAsStringAsync: vi.fn(),
}));
vi.mock('expo-sharing', () => ({
  isAvailableAsync: vi.fn(async () => false),
  shareAsync: vi.fn(),
}));
vi.mock('expo-document-picker', () => ({
  getDocumentAsync: vi.fn(async () => ({ canceled: true })),
}));
vi.mock('expo-clipboard', () => ({
  setStringAsync: vi.fn(),
}));
vi.mock('expo-notifications', () => ({
  setNotificationHandler: vi.fn(),
  getPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
  requestPermissionsAsync: vi.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: vi.fn(async () => 'notif-1'),
  cancelAllScheduledNotificationsAsync: vi.fn(async () => undefined),
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
}));
vi.mock('expo-constants', () => ({
  default: { expoConfig: { version: '2.0.0' } },
}));
vi.mock('react-native-safe-area-context', () => ({
  SafeAreaView: (props: Record<string, unknown>) => React.createElement('div', props),
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));
vi.mock('react-native-svg', () => {
  const SvgMock = (props: Record<string, unknown>) => React.createElement('svg', props);
  return {
    default: SvgMock,
    Svg: SvgMock,
    Defs: SvgMock,
    LinearGradient: SvgMock,
    Stop: SvgMock,
    Rect: SvgMock,
    G: SvgMock,
    Path: SvgMock,
    Circle: SvgMock,
    Polygon: SvgMock,
    Line: SvgMock,
  };
});

import { HomeScreen } from '@/src/features/home/components/HomeScreen';
import { ExploreScreen } from '@/src/features/explore/components/ExploreScreen';
import { ProfileScreen } from '@/src/features/profile/components/ProfileScreen';
import { ReadingPlanScreen } from '@/src/features/plan/components/ReadingPlanScreen';
import { QuizScreen } from '@/src/features/quiz/components/QuizScreen';
import { TranslationCompareScreen } from '@/src/features/compare/components/TranslationCompareScreen';
import { CharacterGraphScreen } from '@/src/features/graph/components/CharacterGraphScreen';

describe('Edição Sagrada v2.0 UI & Design System Smoke Tests', () => {
  it('define tokens WCAG AA corretos para Papel (claro) e Vigília (escuro)', () => {
    expect(themeLight.colors.background).toBe('#FAF7F0');
    expect(themeLight.colors.textMuted).toBe('#6F665A');
    expect(themeLight.colors.gold).toBe('#8A5A1B');
    expect(themeLight.colors.wine).toBe('#7A2E3A');

    expect(themeDark.colors.background).toBe('#131211');
    expect(themeDark.colors.textMuted).toBe('#968D80');
    expect(themeDark.colors.gold).toBe('#D9B554');
    expect(themeDark.colors.wine).toBe('#E08A93');

    expect(VERSE_HIGHLIGHTS).toHaveLength(4);
    expect(fonts.scriptureRegular).toBe('Newsreader_400Regular');
    expect(fonts.displayMedium).toBe('Newsreader_500Medium');
    expect(fonts.uiExtraBold).toBe('Nunito_800ExtraBold');
  });

  it('exporta corretamente os componentes das abas e telas secundárias da Edição Sagrada v2.0', () => {
    const screens = [
      HomeScreen,
      ExploreScreen,
      ProfileScreen,
      ReadingPlanScreen,
      QuizScreen,
      TranslationCompareScreen,
      CharacterGraphScreen,
    ];

    for (const Screen of screens) {
      expect(typeof Screen).toBe('function');
      expect(React.createElement(Screen)).toBeDefined();
    }
  });
});
