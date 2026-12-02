import { describe, it, expect, vi } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import {
  FavoritesRepository,
  parseFavoriteTags,
} from '@/src/shared/db/repositories/favoritesRepository';
import { ReadingPlanRepository } from '@/src/shared/db/repositories/readingPlanRepository';
import { ReadingHistoryRepository } from '@/src/shared/db/repositories/readingHistoryRepository';
import { BibleRepository } from '@/src/shared/db/repositories/bibleRepository';
import { BibleSyncService } from '@/src/features/reader/services/bibleSyncService';
import { OfflineRequestQueue } from '@/src/shared/api/offlineQueue';
import { performFullCloudSync } from '@/src/shared/api/syncOrchestrator';
import { IApiClient } from '@/src/shared/api/client';

describe('App End-to-End Local & Sync Flows', () => {
  it('salva e atualiza tags de estudo em favoritos e sincroniza preferências + tombstones de planos', async () => {
    const db = new MockSqliteDb();
    const favoritesRepo = new FavoritesRepository(db);
    const readingPlanRepo = new ReadingPlanRepository(db);
    const queue = new OfflineRequestQueue();

    await favoritesRepo.toggleFavorite('ACF11', 19, 23, 1, '#FDEBB8');
    await favoritesRepo.updateFavoriteTags('ACF11', 19, 23, 1, ['Estudo', 'Oração']);

    const favs = await favoritesRepo.getFavorites('ACF11');
    expect(parseFavoriteTags(favs[0].tags)).toEqual(['Estudo', 'Oração']);

    // Cria e exclui plano customizado gerando tombstone
    await readingPlanRepo.createCustomPlan({
      id: 'custom_para_excluir',
      title: 'Plano Removível',
      description: 'Teste',
      totalDays: 5,
      readings: [{ day: 1, passage: 'João 1' }],
    });
    await readingPlanRepo.deleteCustomPlan('custom_para_excluir');
    expect(await readingPlanRepo.getDeletedCustomPlans()).toHaveLength(1);

    const appliedPrefs = vi.fn();
    const mockApi: IApiClient = {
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
        syncedAt: '2026-12-02T10:00:00.000Z',
        cloudState: {
          favorites: [],
          readingProgress: [],
          customPlans: [{ id: 'custom_para_excluir', title: '', description: '', totalDays: 0, readings: [], deleted: true }],
          preferences: { themeMode: 'dark' as const, fontSize: 21 },
        },
      })),
    };

    await performFullCloudSync('user-flow-1', null, {
      apiClient: mockApi,
      queue,
      favoritesRepo,
      readingPlanRepo,
      getPreferences: () => ({ themeMode: 'light', fontSize: 19 }),
      applyPreferences: appliedPrefs,
    });

    const sentPayload = (mockApi.syncCloudProgress as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(sentPayload.favorites[0].tags).toEqual(['Estudo', 'Oração']);
    expect(sentPayload.customPlans.some((p: { id: string; deleted?: boolean }) => p.id === 'custom_para_excluir' && p.deleted)).toBe(true);
    expect(sentPayload.preferences).toEqual({ themeMode: 'light', fontSize: 19 });
    expect(appliedPrefs).toHaveBeenCalledWith({ themeMode: 'dark', fontSize: 21 });
    expect(await readingPlanRepo.getDeletedCustomPlans()).toHaveLength(0);
  });

  it('registra histórico de capítulos lidos e calcula estatísticas mensais corretamente', async () => {
    const db = new MockSqliteDb();
    const historyRepo = new ReadingHistoryRepository(db);

    await historyRepo.recordChapterRead(19, 23);
    await historyRepo.recordChapterRead(19, 23); // Mesmo capítulo no mês não duplica contagem única
    await historyRepo.recordChapterRead(43, 3);

    const stats = await historyRepo.getMonthlyStats();
    expect(stats.chaptersThisMonth).toBe(2);
    expect(stats.uniqueBooksThisMonth).toBe(2);
    expect(stats.activeDaysThisMonth).toBe(1);
    expect(stats.recentEntries).toHaveLength(3);
  });

  it('BibleSyncService tenta espelho próprio Fastify primeiro e cai para bolls.life em falha do espelho', async () => {
    const db = new MockSqliteDb();
    const bibleRepo = new BibleRepository(db);
    await db.runAsync('INSERT OR IGNORE INTO translations', 'ARA', 'Almeida Revista e Atualizada', 'pt-BR');

    const service = new BibleSyncService(bibleRepo, {
      mirrorBaseUrl: 'http://mirror.local/api',
    });

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockRejectedValueOnce(new Error('Mirror offline'))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify([{ book: 1, chapter: 1, verse: 1, text: 'No princípio criou Deus os céus e a terra.' }]),
          { status: 200 }
        )
      );

    try {
      const count = await service.downloadAndStoreTranslation('ARA');
      expect(count).toBe(1);
      expect(fetchSpy).toHaveBeenCalledTimes(2);
      expect(String(fetchSpy.mock.calls[0][0])).toContain('http://mirror.local/api/translations/ARA');
      expect(String(fetchSpy.mock.calls[1][0])).toContain('https://bolls.life/static/translations/ARA.json');
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
