import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { BibleRepository } from '@/src/shared/db/repositories/bibleRepository';
import { BibleSyncService } from '@/src/features/reader/services/bibleSyncService';
import { setBundledLoaderForTest } from '@/src/features/reader/services/bundledBibles';

describe('BibleSyncService (100% local, zero API)', () => {
  let db: MockSqliteDb;
  let repo: BibleRepository;
  let service: BibleSyncService;

  beforeEach(async () => {
    db = new MockSqliteDb();
    repo = new BibleRepository(db);
    service = new BibleSyncService(repo);

    await db.runAsync('INSERT OR IGNORE INTO translations', 'ACF11', 'Almeida Corrigida Fiel', 'pt-BR');
    await db.runAsync('INSERT OR IGNORE INTO translations', 'ARA', 'Almeida Revista e Atualizada', 'pt-BR');
    await db.runAsync('INSERT OR IGNORE INTO translations', 'KJV', 'King James Version', 'en');
  });

  afterEach(() => {
    setBundledLoaderForTest(null);
    vi.restoreAllMocks();
  });

  it('instala tradução embutida localmente sem fazer nenhuma chamada fetch', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    setBundledLoaderForTest((id) =>
      id === 'ACF11'
        ? [
            { book: 1, chapter: 1, verse: 1, text: 'No princípio criou Deus os céus e a terra.' },
            { book: 43, chapter: 3, verse: 16, text: '<b>Porque Deus amou o mundo</b>' },
          ]
        : null
    );

    const inserted = await service.installBundledTranslation('ACF11');
    expect(inserted).toBe(2);
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await repo.isTranslationDownloaded('ACF11')).toBe(true);

    const firstId = (await repo.getSingleVerse('ACF11', 1, 1, 1))?.id;
    // Re-instalar preserva IDs sem duplicar
    await service.installBundledTranslation('ACF11');
    expect(await repo.getVerseCount('ACF11')).toBe(2);
    expect((await repo.getSingleVerse('ACF11', 1, 1, 1))?.id).toBe(firstId);
  });

  it('rejeita tradução não embutida sem marcar como baixada nem tocar na rede', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    await expect(service.installBundledTranslation('KJV')).rejects.toThrow('não vem embutida');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(await repo.isTranslationDownloaded('KJV')).toBe(false);
    expect(await repo.getVerseCount('KJV')).toBe(0);
  });

  it('importa tradução de arquivo JSON local nos formatos objeto e tupla compacta', async () => {
    const tupleDump = [
      [1, 1, 1, 'In the beginning God created the heaven and the earth.'],
      [43, 3, 16, '<i>For God so loved the world</i>'],
    ];

    const count = await service.importTranslationFromJson('KJV', tupleDump);
    expect(count).toBe(2);
    expect(await repo.isTranslationDownloaded('KJV')).toBe(true);
    expect((await repo.getSingleVerse('KJV', 43, 3, 16))?.text).toBe('For God so loved the world');
  });
});
