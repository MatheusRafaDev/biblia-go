import { buildPassageDeepLink } from '@/src/shared/utils/deepLinkHelper';

export interface SelectableVerse {
  verse: number;
  text: string;
}

/**
 * Compacts sorted verse numbers into readable biblical ranges, e.g.:
 * [1, 2, 3, 5, 6] -> "1-3, 5-6"
 */
export function compactVerseNumbers(verseNumbers: number[]): string {
  const sorted = Array.from(new Set(verseNumbers.filter((n) => n > 0))).sort((a, b) => a - b);
  if (sorted.length === 0) return '';

  const segments: string[] = [];
  let start = sorted[0];
  let prev = sorted[0];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    if (current === prev + 1) {
      prev = current;
    } else {
      segments.push(start === prev ? String(start) : `${start}-${prev}`);
      start = current;
      prev = current;
    }
  }
  segments.push(start === prev ? String(start) : `${start}-${prev}`);
  return segments.join(', ');
}

export function formatSelectedVerseRange(
  bookName: string,
  chapter: number,
  verseNumbers: number[]
): string {
  const compact = compactVerseNumbers(verseNumbers);
  return compact ? `${bookName} ${chapter}:${compact}` : `${bookName} ${chapter}`;
}

export function formatSelectedVersesForShare(params: {
  bookId: number;
  bookName: string;
  chapter: number;
  translationId: string;
  verses: SelectableVerse[];
  selectedNumbers: number[];
}): string {
  const selectedSet = new Set(params.selectedNumbers);
  const chosen = params.verses
    .filter((v) => selectedSet.has(v.verse))
    .sort((a, b) => a.verse - b.verse);

  if (chosen.length === 0) return '';

  const ref = formatSelectedVerseRange(
    params.bookName,
    params.chapter,
    chosen.map((v) => v.verse)
  );
  const body = chosen.map((v) => `${v.verse}. ${v.text}`).join('\n');
  const deepLink = buildPassageDeepLink(params.bookId, params.chapter, chosen[0].verse);

  return `${ref} (${params.translationId})\n\n${body}\n\n— Bíblia Go (${deepLink})`;
}
