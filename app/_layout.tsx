import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
  Nunito_800ExtraBold,
} from '@expo-google-fonts/nunito';
import {
  Newsreader_400Regular,
  Newsreader_400Regular_Italic,
  Newsreader_500Medium,
  Newsreader_600SemiBold,
} from '@expo-google-fonts/newsreader';
import * as SplashScreen from 'expo-splash-screen';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { DatabaseProvider, useDatabase } from '@/src/shared/db/client';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAppTheme, useThemeStore } from '@/src/shared/hooks/useTheme';
import { LoadingState, ErrorState } from '@/src/shared/components/FeedbackStates';
import { ErrorBoundary } from '@/src/shared/components/ErrorBoundary';
import { BibleSyncService, type SyncProgress } from '@/src/features/reader/services/bibleSyncService';
import { isBundledTranslation } from '@/src/features/reader/services/bundledBibles';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { ReadingNotificationService } from '@/src/features/plan/services/notificationService';

// Prevent splash screen from auto-hiding
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 1000 * 60 * 5,
    },
  },
});

function AppContent() {
  const theme = useAppTheme();
  const themePreference = useThemeStore((s) => s.preference);
  const { isReady, isMemoryFallback, error, bibleRepository, settingsRepository, retry } = useDatabase();
  const [indexingMessage, setIndexingMessage] = useState<string | null>(null);

  // Sync dark/light theme with browser DOM and Electron native Windows title bar
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = theme.isDark ? 'dark' : 'light';
      document.documentElement.style.backgroundColor = theme.colors.background;
      if (document.body) {
        document.body.style.backgroundColor = theme.colors.background;
      }
    }
    if (typeof window !== 'undefined') {
      const electronApi = (
        window as unknown as { electronAPI?: { setThemeSource?: (s: string) => Promise<unknown> } }
      ).electronAPI;
      void electronApi?.setThemeSource?.(themePreference);
    }
  }, [theme.isDark, theme.colors.background, themePreference]);

  useEffect(() => {
    if (!isReady || !settingsRepository) return;
    void ReadingNotificationService.restoreSavedReminder(settingsRepository);
  }, [isReady, settingsRepository]);

  useEffect(() => {
    if (!isReady || !bibleRepository) return;
    let active = true;

    const syncService = new BibleSyncService(bibleRepository);
    const onProgress = (progress: SyncProgress) => {
      if (!active) return;
      if (progress.status === 'downloading' || progress.status === 'saving') {
        setIndexingMessage(progress.message);
      } else {
        setIndexingMessage(null);
      }
    };

    const bootstrapTranslations = async () => {
      await syncService.ensureStarterContent('ACF11', onProgress);

      const persistedTranslation = useReaderStore
        .getState()
        .currentTranslation?.trim()
        .toUpperCase();
      if (
        persistedTranslation &&
        persistedTranslation !== 'ACF11' &&
        isBundledTranslation(persistedTranslation)
      ) {
        await syncService.ensureStarterContent(persistedTranslation, onProgress);
      }
    };

    void bootstrapTranslations()
      .then(() => {
        if (active) {
          setIndexingMessage(null);
          void queryClient.invalidateQueries({ queryKey: ['chapter-verses'] });
          void queryClient.invalidateQueries({ queryKey: ['db-translations'] });
        }
      })
      .catch(() => {
        if (active) setIndexingMessage(null);
      });

    return () => {
      active = false;
    };
  }, [isReady, bibleRepository]);

  if (error) {
    return (
      <ErrorState
        title="Erro ao inicializar o banco de dados"
        message={error.message}
        onRetry={() => {
          if (typeof window !== 'undefined' && window.location) {
            window.location.reload();
          } else {
            retry();
          }
        }}
      />
    );
  }

  if (!isReady) {
    return <LoadingState message="Inicializando Bíblia Go..." />;
  }

  return (
    <>
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
      {indexingMessage && (
        <View
          style={[
            styles.indexingBanner,
            { backgroundColor: theme.colors.goldBg, borderBottomColor: theme.colors.border },
          ]}
        >
          <Text style={[styles.indexingText, { color: theme.colors.goldText }]}>
            {indexingMessage}
          </Text>
        </View>
      )}
      {isMemoryFallback && (
        <View style={styles.memoryWarningBanner} accessibilityRole="alert">
          <Text style={styles.memoryWarningText}>
            Aviso: armazenamento local em modo temporário (memória). Seus dados não serão salvos ao fechar o app.
          </Text>
          <TouchableOpacity
            onPress={retry}
            style={styles.memoryRetryBtn}
            accessibilityRole="button"
            accessibilityLabel="Tentar abrir banco persistente novamente"
          >
            <Text style={styles.memoryRetryText}>Tentar novamente</Text>
          </TouchableOpacity>
        </View>
      )}
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="+not-found" options={{ title: 'Oops!' }} />
      </Stack>
    </>
  );
}

const styles = StyleSheet.create({
  indexingBanner: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    alignItems: 'center',
  },
  indexingText: {
    fontSize: 12,
    fontWeight: '700',
  },
  memoryWarningBanner: {
    backgroundColor: '#991B1B',
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  memoryWarningText: {
    color: '#FFFFFF',
    fontSize: 12,
    flex: 1,
    fontWeight: '600',
  },
  memoryRetryBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  memoryRetryText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '700',
  },
});

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Newsreader_400Regular,
    Newsreader_400Regular_Italic,
    Newsreader_500Medium,
    Newsreader_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <DatabaseProvider>
            <AppContent />
          </DatabaseProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
