export type CompactBibleTuple = [book: number, chapter: number, verse: number, text: string];

export interface LocalVerseRecord {
  book: number;
  chapter: number;
  verse: number;
  text: string;
}

export const BUNDLED_TRANSLATION_IDS = ['ACF11', 'ARA'] as const;
export type BundledTranslationId = (typeof BUNDLED_TRANSLATION_IDS)[number];

type BundledLoader = (translationId: string) => LocalVerseRecord[] | null;

function defaultBundledLoader(translationId: string): LocalVerseRecord[] | null {
  const normalized = translationId.trim().toUpperCase();
  let raw: CompactBibleTuple[] | null = null;

  if (normalized === 'ACF11') {
    raw = require('@/assets/bibles/ACF11.json') as CompactBibleTuple[];
  } else if (normalized === 'ARA') {
    raw = require('@/assets/bibles/ARA.json') as CompactBibleTuple[];
  }

  if (!raw || !Array.isArray(raw)) return null;

  return raw.map(([book, chapter, verse, text]) => ({
    book,
    chapter,
    verse,
    text,
  }));
}

let activeLoader: BundledLoader = defaultBundledLoader;

export function isBundledTranslation(translationId: string): boolean {
  const normalized = translationId.trim().toUpperCase();
  return (BUNDLED_TRANSLATION_IDS as readonly string[]).includes(normalized);
}

export function loadBundledTranslation(translationId: string): LocalVerseRecord[] | null {
  return activeLoader(translationId);
}

export function setBundledLoaderForTest(loader: BundledLoader | null): void {
  activeLoader = loader ?? defaultBundledLoader;
}
