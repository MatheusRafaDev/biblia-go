import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { BibleRepository } from '@/src/shared/db/repositories/bibleRepository';
import { BibleSyncService } from '@/src/features/reader/services/bibleSyncService';

describe('BibleSyncService download & fallback safety', () => {
  let db: MockSqliteDb;
  let repo: BibleRepository;
  let service: BibleSyncService;

  beforeEach(async () => {
    db = new MockSqliteDb();
    repo = new BibleRepository(db);
    service = new BibleSyncService(repo);

    await db.runAsync('INSERT OR IGNORE INTO translations', 'ACF11', 'Almeida Corrigida Fiel', 'pt-BR');
    await db.runAsync('INSERT OR IGNORE INTO translations', 'KJV', 'King James Version', 'en');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('falha no download de KJV não insere seed em português e não marca como baixada', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network offline'));

    await expect(service.downloadAndStoreTranslation('KJV')).rejects.toThrow('Network offline');

    expect(await repo.isTranslationDownloaded('KJV')).toBe(false);
    expect(await repo.getVerseCount('KJV')).toBe(0);
  });

  it('falha no download de ACF11 mantém is_downloaded = false mesmo após seed inicial', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('Server Error', { status: 500 }));

    await expect(service.downloadAndStoreTranslation('ACF11')).rejects.toThrow();

    expect(await repo.isTranslationDownloaded('ACF11')).toBe(false);
    expect(await repo.getVerseCount('ACF11')).toBeGreaterThan(0);
  });

  it('download bem-sucedido grava versículos e marca tradução como baixada preservando IDs ao re-baixar', async () => {
    const payload = [
      { book: 1, chapter: 1, verse: 1, text: 'In the beginning God created the heaven and the earth.' },
      { book: 43, chapter: 3, verse: 16, text: '<b>For God so loved the world</b>' },
    ];
    vi.spyOn(globalThis, 'fetch').mockImplementation(
      async () => new Response(JSON.stringify(payload), { status: 200 })
    );

    const inserted = await service.downloadAndStoreTranslation('KJV');
    expect(inserted).toBe(2);
    expect(await repo.isTranslationDownloaded('KJV')).toBe(true);

    const firstId = (await repo.getSingleVerse('KJV', 1, 1, 1))?.id;

    // Re-download updates in-place without changing rowid or duplicating verses
    await service.downloadAndStoreTranslation('KJV');
    expect(await repo.getVerseCount('KJV')).toBe(2);
    expect((await repo.getSingleVerse('KJV', 1, 1, 1))?.id).toBe(firstId);
  });
});
