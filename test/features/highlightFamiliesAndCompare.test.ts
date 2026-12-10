import { describe, it, expect } from 'vitest';
import {
  VERSE_HIGHLIGHTS,
  getHighlightFamilyId,
  matchesHighlightFamily,
} from '@/src/shared/constants/theme';
import { fetchChapterVerseCount } from '@/src/features/compare/utils/compareChapterHelper';
import { MockSqliteDb } from '../helpers/mockSqliteDb';
import { BibleRepository } from '@/src/shared/db/repositories/bibleRepository';

describe('Famílias de Cores de Marca-Texto (Edição Sagrada + Legado)', () => {
  it('agrupa hexadecimais atuais, escuros e legados na mesma família de filtro', () => {
    expect(getHighlightFamilyId(VERSE_HIGHLIGHTS[0].color)).toBe('yellow');
    expect(getHighlightFamilyId('#FFF59D')).toBe('yellow');
    expect(getHighlightFamilyId('#3B3117')).toBe('yellow');

    expect(matchesHighlightFamily('#FDEBB8', 'yellow')).toBe(true);
    expect(matchesHighlightFamily('#FFF59D', 'yellow')).toBe(true);
    expect(matchesHighlightFamily('#DBE9D4', 'green')).toBe(true);
    expect(matchesHighlightFamily('#C8E6C9', 'green')).toBe(true);
    expect(matchesHighlightFamily('#D5E6F5', 'blue')).toBe(true);
    expect(matchesHighlightFamily('#BBDEFB', 'blue')).toBe(true);
    expect(matchesHighlightFamily('#F7D9D0', 'coral')).toBe(true);
    expect(matchesHighlightFamily('#FFCCBC', 'coral')).toBe(true);
    expect(matchesHighlightFamily('#FDEBB8', 'coral')).toBe(false);
    expect(matchesHighlightFamily('#FDEBB8', 'todos')).toBe(true);
  });
});

describe('Contagem dinâmica de versículos para Comparação', () => {
  it('retorna contagem real acima de 60 versículos (ex.: Salmos 119) usando fallback de traduções', async () => {
    const db = new MockSqliteDb();
    const repo = new BibleRepository(db);

    const verses176 = Array.from({ length: 176 }, (_, idx) => ({
      book: 19,
      chapter: 119,
      verse: idx + 1,
      text: `Verso ${idx + 1}`,
    }));
    await repo.bulkInsertVerses('ARA', verses176, { markAsDownloaded: true });

    const count = await fetchChapterVerseCount(repo, 19, 119, ['ACF11', 'ARA']);
    expect(count).toBe(176);

    const emptyCount = await fetchChapterVerseCount(repo, 1, 999, ['ACF11', 'ARA']);
    expect(emptyCount).toBeNull();
    expect(await fetchChapterVerseCount(null, 1, 1)).toBeNull();
  });
});
