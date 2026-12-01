import React, { useEffect } from 'react';
import { AppState, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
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
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { LoadingState, ErrorState } from '@/src/shared/components/FeedbackStates';
import { ErrorBoundary } from '@/src/shared/components/ErrorBoundary';
import { BibleSyncService } from '@/src/features/reader/services/bibleSyncService';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { api } from '@/src/shared/api/client';
import { offlineQueue } from '@/src/shared/api/offlineQueue';
import { drainOfflineSyncQueue } from '@/src/shared/api/syncOrchestrator';

// Prevent splash screen from auto-hiding
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 60 * 5,
    },
  },
});

function AppContent() {
  const theme = useAppTheme();
  const {
    isReady,
    isMemoryFallback,
    error,
    bibleRepository,
    favoritesRepository,
    readingPlanRepository,
    quizRepository,
    retry,
  } = useDatabase();
  const hydrateAuth = useAuthStore((s) => s.hydrateAuth);
  const refreshSession = useAuthStore((s) => s.refreshSession);
  const setLastSyncedAt = useAuthStore((s) => s.setLastSyncedAt);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const userId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    void hydrateAuth().then(() => {
      if (useAuthStore.getState().isAuthenticated) {
        void refreshSession();
      }
    });
  }, [hydrateAuth, refreshSession]);

  // Auto-drain offline queue when returning to foreground or coming back online
  useEffect(() => {
    if (!isReady || !isAuthenticated || !userId || !favoritesRepository || !readingPlanRepository) {
      return;
    }

    const triggerAutoDrain = () => {
      if (offlineQueue.length === 0) return;
      void drainOfflineSyncQueue(userId, {
        apiClient: api,
        queue: offlineQueue,
        favoritesRepo: favoritesRepository,
        readingPlanRepo: readingPlanRepository,
        quizRepo: quizRepository,
        onSyncedAt: setLastSyncedAt,
      }).catch(() => {});
    };

    triggerAutoDrain();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        triggerAutoDrain();
      }
    });

    const handleOnline = () => triggerAutoDrain();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('online', handleOnline);
    }

    return () => {
      appStateSub.remove();
      if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
        window.removeEventListener('online', handleOnline);
      }
    };
  }, [isReady, isAuthenticated, userId, favoritesRepository, readingPlanRepository, quizRepository, setLastSyncedAt]);

  useEffect(() => {
    if (isReady && bibleRepository) {
      // Ensure initial offline starter content is seeded (without marking full translation downloaded)
      const syncService = new BibleSyncService(bibleRepository);
      syncService.ensureStarterContent('ACF11').catch(() => {
        // Ignored; reader handles offline graceful fallback
      });
    }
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
    fontFamily: 'Nunito_600SemiBold',
  },
  memoryRetryBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
  },
  memoryRetryText: {
    color: '#991B1B',
    fontSize: 12,
    fontFamily: 'Nunito_700Bold',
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
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <DatabaseProvider>
            <AppContent />
          </DatabaseProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
