import type { IBibleRepository } from '@/src/shared/db/repositories/bibleRepository';

export async function fetchChapterVerseCount(
  repo: Pick<IBibleRepository, 'getChapterVerses'> | null | undefined,
  bookId: number,
  chapter: number,
  preferredTranslations: string[] = ['ACF11', 'ARA']
): Promise<number | null> {
  if (!repo) return null;
  for (const tId of preferredTranslations) {
    try {
      const verses = await repo.getChapterVerses(tId, bookId, chapter);
      if (verses && verses.length > 0) {
        return verses.length;
      }
    } catch {
      // Ignore and continue with fallback translations
    }
  }
  return null;
}
