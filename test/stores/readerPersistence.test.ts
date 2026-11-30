import { describe, it, expect, beforeEach } from 'vitest';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { SettingsRepository } from '@/src/shared/db/repositories/settingsRepository';
import { useReaderStore, initReaderStorePersistence } from '@/src/shared/stores/useReaderStore';

describe('ReaderStore Persistence', () => {
  let db: MockSqliteDb;
  let repo: SettingsRepository;

  beforeEach(() => {
    db = new MockSqliteDb();
    repo = new SettingsRepository(db);

    useReaderStore.setState({
      currentTranslation: 'ACF11',
      currentBookId: 1,
      currentChapter: 1,
      fontSize: 18,
      fontFamilyPreference: 'serif',
      targetVerse: null,
      recentPassages: [{ bookId: 1, chapter: 1, timestamp: Date.now() }],
    });
  });

  it('deve hidratar o estado do leitor a partir do banco de configurações', async () => {
    await repo.set('current_translation', 'ARA');
    await repo.setNumber('current_book_id', 43); // João
    await repo.setNumber('current_chapter', 3);
    await repo.setNumber('font_size', 22);
    await repo.set('font_family_preference', 'sans');

    const unsubscribe = await initReaderStorePersistence(repo);

    const state = useReaderStore.getState();
    expect(state.currentTranslation).toBe('ARA');
    expect(state.currentBookId).toBe(43);
    expect(state.currentChapter).toBe(3);
    expect(state.fontSize).toBe(22);
    expect(state.fontFamilyPreference).toBe('sans');

    unsubscribe();
  });

  it('deve persistir alterações do leitor no banco de dados automaticamente', async () => {
    const unsubscribe = await initReaderStorePersistence(repo);

    useReaderStore.getState().setBook(19); // Salmos
    useReaderStore.getState().setChapter(23);
    useReaderStore.getState().setFontSize(24);

    // Give microtask queue a cycle to persist
    await new Promise((r) => setTimeout(r, 10));

    expect(await repo.getNumber('current_book_id')).toBe(19);
    expect(await repo.getNumber('current_chapter')).toBe(23);
    expect(await repo.getNumber('font_size')).toBe(24);

    unsubscribe();
  });
});
