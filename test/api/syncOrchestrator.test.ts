import { describe, it, expect, vi } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { FavoritesRepository } from '@/src/shared/db/repositories/favoritesRepository';
import { ReadingPlanRepository } from '@/src/shared/db/repositories/readingPlanRepository';
import { QuizRepository } from '@/src/shared/db/repositories/quizRepository';
import { OfflineRequestQueue } from '@/src/shared/api/offlineQueue';
import { IApiClient } from '@/src/shared/api/client';
import {
  performFullCloudSync,
  drainOfflineSyncQueue,
} from '@/src/shared/api/syncOrchestrator';

function createMockApiClient(overrides?: Partial<IApiClient>): IApiClient {
  return {
    login: vi.fn(),
    register: vi.fn(),
    refreshToken: vi.fn(),
    changePassword: vi.fn(),
    logoutAll: vi.fn(),
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    deleteAccount: vi.fn(),
    semanticSearch: vi.fn(),
    askAiAssistant: vi.fn(),
    syncCloudProgress: vi.fn(async () => ({
      success: true,
      syncedAt: '2026-08-01T12:00:00.000Z',
      cloudState: {
        favorites: [
          {
            translationId: 'ACF11',
            bookId: 43,
            chapter: 3,
            verse: 16,
            highlightColor: '#FDEBB8',
            note: 'Da nuvem',
            deleted: false,
            updatedAt: '2026-08-01T11:59:00.000Z',
          },
        ],
        readingProgress: [],
        customPlans: [],
        quizScores: [
          {
            category: 'Salmos',
            score: 100,
            totalQuestions: 5,
            playedAt: '2026-08-01T11:00:00.000Z',
          },
        ],
      },
    })),
    ...overrides,
  };
}

describe('syncOrchestrator', () => {
  it('envia favoritos, tombstones, planos customizados e quiz, aplicando cloudState localmente', async () => {
    const db = new MockSqliteDb();
    const favoritesRepo = new FavoritesRepository(db);
    const readingPlanRepo = new ReadingPlanRepository(db);
    const quizRepo = new QuizRepository(db);
    const queue = new OfflineRequestQueue();
    const apiClient = createMockApiClient();
    const onSyncedAt = vi.fn();

    // Cria e remove um favorito (gera tombstone)
    await favoritesRepo.toggleFavorite('ACF11', 1, 1, 1, '#FDEBB8');
    await favoritesRepo.toggleFavorite('ACF11', 1, 1, 1);

    // Cria plano customizado e registra quiz local
    await readingPlanRepo.createCustomPlan({
      id: 'custom_salmos_7',
      title: 'Salmos 7 dias',
      description: 'Devocional semanal',
      totalDays: 7,
      readings: [{ day: 1, passage: 'Salmos 23' }],
    });
    await quizRepo.saveResult('Gênesis', 80, 10);

    await performFullCloudSync('user-1', null, {
      apiClient,
      queue,
      favoritesRepo,
      readingPlanRepo,
      quizRepo,
      onSyncedAt,
    });

    expect(apiClient.syncCloudProgress).toHaveBeenCalledTimes(1);
    const sentPayload = (apiClient.syncCloudProgress as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(sentPayload.favorites.some((f: { deleted?: boolean }) => f.deleted === true)).toBe(true);
    expect(sentPayload.customPlans).toHaveLength(1);
    expect(sentPayload.quizScores).toHaveLength(1);

    // Verifica que cloudState foi mesclado localmente e tombstones foram limpos
    expect(await favoritesRepo.isFavorite('ACF11', 43, 3, 16)).toBe(true);
    expect(await favoritesRepo.getDeletedFavorites()).toHaveLength(0);
    expect((await quizRepo.getAllResults()).length).toBe(2);
    expect(onSyncedAt).toHaveBeenCalledWith('2026-08-01T12:00:00.000Z');

    // Re-sincronizar com o mesmo cloudState não deve duplicar resultados do quiz
    await performFullCloudSync('user-1', '2026-08-01T12:00:00.000Z', {
      apiClient,
      queue,
      favoritesRepo,
      readingPlanRepo,
      quizRepo,
      onSyncedAt,
    });
    expect((await quizRepo.getAllResults()).length).toBe(2);
  });

  it('drena fila offline automaticamente chamando API real', async () => {
    const db = new MockSqliteDb();
    const favoritesRepo = new FavoritesRepository(db);
    const readingPlanRepo = new ReadingPlanRepository(db);
    const quizRepo = new QuizRepository(db);
    const queue = new OfflineRequestQueue();
    const apiClient = createMockApiClient();

    queue.enqueue('FAVORITE_SYNC', {
      translationId: 'ACF11',
      bookId: 19,
      chapter: 23,
      verse: 1,
      highlightColor: '#FDEBB8',
      deleted: false,
    });

    const result = await drainOfflineSyncQueue('user-1', {
      apiClient,
      queue,
      favoritesRepo,
      readingPlanRepo,
      quizRepo,
    });

    expect(result.succeeded).toBe(1);
    expect(result.remaining).toBe(0);
    expect(queue.length).toBe(0);
    expect(apiClient.syncCloudProgress).toHaveBeenCalledTimes(1);
  });
});
