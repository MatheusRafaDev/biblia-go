import { CANONICAL_BOOKS, BOOKS_BY_ID } from '../constants/books';

export interface ParsedDeepLinkPassage {
  bookId: number;
  chapter: number;
  verse?: number;
}

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Parses deep-link route params (book ID, abbreviation like "Jo", or name like "Salmos")
 * into a validated canonical passage target.
 */
export function parsePassageDeepLink(
  bookParam?: string | string[],
  chapterParam?: string | string[],
  verseParam?: string | string[]
): ParsedDeepLinkPassage | null {
  const rawBook = Array.isArray(bookParam) ? bookParam[0] : bookParam;
  const rawChapter = Array.isArray(chapterParam) ? chapterParam[0] : chapterParam;
  const rawVerse = Array.isArray(verseParam) ? verseParam[0] : verseParam;

  if (!rawBook || !rawChapter) return null;

  const numericBook = Number(rawBook);
  let matchedBook =
    Number.isInteger(numericBook) && numericBook >= 1 && numericBook <= 66
      ? BOOKS_BY_ID.get(numericBook)
      : undefined;

  if (!matchedBook) {
    const exactLower = rawBook.trim().toLowerCase();
    matchedBook =
      CANONICAL_BOOKS.find((b) => b.abbrev.toLowerCase() === exactLower) ??
      CANONICAL_BOOKS.find((b) => b.name.toLowerCase() === exactLower);

    if (!matchedBook) {
      const normalized = normalizeToken(rawBook);
      matchedBook =
        CANONICAL_BOOKS.find((b) => normalizeToken(b.abbrev) === normalized) ??
        CANONICAL_BOOKS.find((b) => normalizeToken(b.name) === normalized);
    }
  }

  if (!matchedBook) return null;

  const chapter = Number.parseInt(rawChapter, 10);
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > matchedBook.chaptersCount) {
    return null;
  }

  let verse: number | undefined;
  if (rawVerse !== undefined && rawVerse !== '') {
    const parsedVerse = Number.parseInt(rawVerse, 10);
    if (Number.isInteger(parsedVerse) && parsedVerse >= 1 && parsedVerse <= 176) {
      verse = parsedVerse;
    }
  }

  return {
    bookId: matchedBook.id,
    chapter,
    ...(verse ? { verse } : {}),
  };
}

/**
 * Builds a shareable `bibliago://` deep link for a canonical passage.
 */
export function buildPassageDeepLink(bookId: number, chapter: number, verse?: number): string {
  const book = BOOKS_BY_ID.get(bookId);
  const slug = book ? book.abbrev : String(bookId);
  return verse ? `bibliago://bible/${slug}/${chapter}/${verse}` : `bibliago://bible/${slug}/${chapter}`;
}
