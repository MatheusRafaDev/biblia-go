import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import * as SQLite from 'expo-sqlite';
import { ISqliteDb } from './types';
import { runMigrations } from './migrations';
import { BibleRepository, IBibleRepository } from './repositories/bibleRepository';
import { FavoritesRepository, IFavoritesRepository } from './repositories/favoritesRepository';
import { ReadingPlanRepository, IReadingPlanRepository } from './repositories/readingPlanRepository';
import { QuizRepository, IQuizRepository } from './repositories/quizRepository';
import { SettingsRepository, ISettingsRepository } from './repositories/settingsRepository';
import {
  ReadingHistoryRepository,
  IReadingHistoryRepository,
} from './repositories/readingHistoryRepository';
import { initReaderStorePersistence } from '../stores/useReaderStore';
import { offlineQueue, SqliteOfflineQueueStorage } from '../api/offlineQueue';

interface DatabaseContextValue {
  db: ISqliteDb | null;
  bibleRepository: IBibleRepository | null;
  favoritesRepository: IFavoritesRepository | null;
  readingPlanRepository: IReadingPlanRepository | null;
  quizRepository: IQuizRepository | null;
  settingsRepository: ISettingsRepository | null;
  readingHistoryRepository: IReadingHistoryRepository | null;
  isReady: boolean;
  isMemoryFallback: boolean;
  error: Error | null;
  retry: () => void;
}

const DatabaseContext = createContext<DatabaseContextValue>({
  db: null,
  bibleRepository: null,
  favoritesRepository: null,
  readingPlanRepository: null,
  quizRepository: null,
  settingsRepository: null,
  readingHistoryRepository: null,
  isReady: false,
  isMemoryFallback: false,
  error: null,
  retry: () => {},
});

export const DB_NAME = 'biblia_go.db';

export function DatabaseProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<ISqliteDb | null>(null);
  const [bibleRepository, setBibleRepository] = useState<IBibleRepository | null>(null);
  const [favoritesRepository, setFavoritesRepository] = useState<IFavoritesRepository | null>(null);
  const [readingPlanRepository, setReadingPlanRepository] = useState<IReadingPlanRepository | null>(null);
  const [quizRepository, setQuizRepository] = useState<IQuizRepository | null>(null);
  const [settingsRepository, setSettingsRepository] = useState<ISettingsRepository | null>(null);
  const [readingHistoryRepository, setReadingHistoryRepository] =
    useState<IReadingHistoryRepository | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [isMemoryFallback, setIsMemoryFallback] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [retryTrigger, setRetryTrigger] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setIsReady(false);
    setIsMemoryFallback(false);
    setRetryTrigger((prev) => prev + 1);
  }, []);

  useEffect(() => {
    let isMounted = true;
    let cleanupPersistence: (() => void) | null = null;

    async function init() {
      try {
        let sqliteDb: ISqliteDb;
        let usedMemoryFallback = false;
        try {
          sqliteDb = await SQLite.openDatabaseAsync(DB_NAME);
        } catch (openErr) {
          console.warn('[DatabaseProvider] Persistent SQLite open failed, falling back to in-memory:', openErr);
          sqliteDb = await SQLite.openDatabaseAsync(':memory:');
          usedMemoryFallback = true;
        }

        await runMigrations(sqliteDb);

        if (isMounted) {
          const bRepo = new BibleRepository(sqliteDb);
          const fRepo = new FavoritesRepository(sqliteDb);
          const pRepo = new ReadingPlanRepository(sqliteDb);
          const qRepo = new QuizRepository(sqliteDb);
          const sRepo = new SettingsRepository(sqliteDb);
          const hRepo = new ReadingHistoryRepository(sqliteDb);
          await pRepo.ensurePlansSeeded();
          cleanupPersistence = await initReaderStorePersistence(sRepo);

          offlineQueue.attachStorage(new SqliteOfflineQueueStorage(sqliteDb));
          await offlineQueue.hydrate();

          setDb(sqliteDb);
          setBibleRepository(bRepo);
          setFavoritesRepository(fRepo);
          setReadingPlanRepository(pRepo);
          setQuizRepository(qRepo);
          setSettingsRepository(sRepo);
          setReadingHistoryRepository(hRepo);
          setIsMemoryFallback(usedMemoryFallback);
          setIsReady(true);
        }
      } catch (err) {
        if (isMounted) {
          console.error('[DatabaseProvider] Initialization error:', err);
          setError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    }

    init();

    return () => {
      isMounted = false;
      cleanupPersistence?.();
    };
  }, [retryTrigger]);

  return (
    <DatabaseContext.Provider
      value={{
        db,
        bibleRepository,
        favoritesRepository,
        readingPlanRepository,
        quizRepository,
        settingsRepository,
        readingHistoryRepository,
        isReady,
        isMemoryFallback,
        error,
        retry,
      }}
    >
      {children}
    </DatabaseContext.Provider>
  );
}

export function useDatabase(): DatabaseContextValue {
  const context = useContext(DatabaseContext);
  if (!context) {
    throw new Error('useDatabase must be used within a DatabaseProvider');
  }
  return context;
}

export function useBibleRepository(): IBibleRepository {
  const { bibleRepository, isReady } = useDatabase();
  if (!isReady || !bibleRepository) {
    throw new Error('BibleRepository not ready. Database is still initializing.');
  }
  return bibleRepository;
}

export function useFavoritesRepository(): IFavoritesRepository {
  const { favoritesRepository, isReady } = useDatabase();
  if (!isReady || !favoritesRepository) {
    throw new Error('FavoritesRepository not ready. Database is still initializing.');
  }
  return favoritesRepository;
}

export function useReadingPlanRepository(): IReadingPlanRepository {
  const { readingPlanRepository, isReady } = useDatabase();
  if (!isReady || !readingPlanRepository) {
    throw new Error('ReadingPlanRepository not ready. Database is still initializing.');
  }
  return readingPlanRepository;
}

export function useQuizRepository(): IQuizRepository {
  const { quizRepository, isReady } = useDatabase();
  if (!isReady || !quizRepository) {
    throw new Error('QuizRepository not ready. Database is still initializing.');
  }
  return quizRepository;
}

export function useSettingsRepository(): ISettingsRepository {
  const { settingsRepository, isReady } = useDatabase();
  if (!isReady || !settingsRepository) {
    throw new Error('SettingsRepository not ready. Database is still initializing.');
  }
  return settingsRepository;
}
