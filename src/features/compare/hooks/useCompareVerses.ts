import { useQuery } from '@tanstack/react-query';
import { useBibleRepository } from '@/src/shared/db/client';
import {
  isBundledTranslation,
  loadBundledTranslation,
} from '@/src/features/reader/services/bundledBibles';

export interface TranslationVerseData {
  translationId: string;
  text: string;
  isAvailable: boolean;
}

export function useCompareVerses(
  bookId: number,
  chapter: number,
  verse: number,
  translations: string[]
) {
  const repo = useBibleRepository();

  return useQuery({
    queryKey: ['compare-verses', bookId, chapter, verse, translations],
    queryFn: async (): Promise<TranslationVerseData[]> => {
      const results: TranslationVerseData[] = [];

      for (const tId of translations) {
        // 1. Try SQLite local database first
        const localVerse = await repo.getSingleVerse(tId, bookId, chapter, verse);
        if (localVerse && localVerse.text) {
          results.push({
            translationId: tId,
            text: localVerse.text,
            isAvailable: true,
          });
          continue;
        }

        // 2. Fallback to bundled offline translation package (ACF11 / ARA — 100% local, zero network)
        if (isBundledTranslation(tId)) {
          const bundled = loadBundledTranslation(tId);
          if (bundled) {
            const match = bundled.find(
              (v) => v.book === bookId && v.chapter === chapter && v.verse === verse
            );
            if (match && match.text) {
              const cleanedText = match.text.replace(/<[^>]*>/g, '').trim();
              results.push({
                translationId: tId,
                text: cleanedText,
                isAvailable: true,
              });
              continue;
            }
          }
        }

        results.push({
          translationId: tId,
          text: 'Versículo não disponível nesta tradução. Importe o arquivo JSON em Traduções Offline para comparar.',
          isAvailable: false,
        });
      }

      return results;
    },
    staleTime: 1000 * 60 * 10,
  });
}
