import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useBibleRepository, useFavoritesRepository } from '@/src/shared/db/client';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { BOOKS_BY_ID } from '@/src/shared/constants/books';
import { BibleSyncService, SyncProgress } from '../services/bibleSyncService';
import { useState } from 'react';

export function useCurrentBook() {
  const currentBookId = useReaderStore((s) => s.currentBookId);
  return BOOKS_BY_ID.get(currentBookId) ?? BOOKS_BY_ID.get(1)!;
}

export function useBooks() {
  const repo = useBibleRepository();
  return useQuery({
    queryKey: ['books'],
    queryFn: () => repo.getBooks(),
  });
}

export function useChapterVerses() {
  const repo = useBibleRepository();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const currentBookId = useReaderStore((s) => s.currentBookId);
  const currentChapter = useReaderStore((s) => s.currentChapter);

  return useQuery({
    queryKey: ['chapter-verses', currentTranslation, currentBookId, currentChapter],
    queryFn: async () => {
      // 1. Check local SQLite database first (instant offline read)
      const localVerses = await repo.getChapterVerses(currentTranslation, currentBookId, currentChapter);
      if (localVerses && localVerses.length > 0) {
        // Prefetch next chapter in background if available
        prefetchNextChapter(repo, currentTranslation, currentBookId, currentChapter);
        return localVerses;
      }

      // 2. If chapter is not yet cached locally, auto-fetch from bolls.life API & save to SQLite
      try {
        const response = await fetch(
          `https://bolls.life/get-chapter/${currentTranslation}/${currentBookId}/${currentChapter}/`
        );
        if (response.ok) {
          const rawData = await response.json();
          if (Array.isArray(rawData) && rawData.length > 0) {
            const cleaned = rawData.map((v: { verse: number; text: string }) => ({
              book: currentBookId,
              chapter: currentChapter,
              verse: Number(v.verse),
              text: String(v.text).replace(/<[^>]*>/g, '').trim(),
            }));
            await repo.bulkInsertVerses(currentTranslation, cleaned, false);
            const saved = await repo.getChapterVerses(currentTranslation, currentBookId, currentChapter);

            // Prefetch next chapter in background
            prefetchNextChapter(repo, currentTranslation, currentBookId, currentChapter);
            return saved;
          }
        }
      } catch (err) {
        console.warn('Auto-fetch chapter failed (device may be offline):', err);
      }

      return localVerses;
    },
  });
}

// Background helper to prefetch the subsequent chapter for smooth seamless reading
function prefetchNextChapter(
  repo: ReturnType<typeof useBibleRepository>,
  translationId: string,
  bookId: number,
  chapter: number
) {
  setTimeout(async () => {
    try {
      const nextChapter = chapter + 1;
      const existing = await repo.getChapterVerses(translationId, bookId, nextChapter);
      if (existing.length === 0) {
        const res = await fetch(`https://bolls.life/get-chapter/${translationId}/${bookId}/${nextChapter}/`);
        if (res.ok) {
          const raw = await res.json();
          if (Array.isArray(raw) && raw.length > 0) {
            const cleaned = raw.map((v: { verse: number; text: string }) => ({
              book: bookId,
              chapter: nextChapter,
              verse: Number(v.verse),
              text: String(v.text).replace(/<[^>]*>/g, '').trim(),
            }));
            await repo.bulkInsertVerses(translationId, cleaned, false);
          }
        }
      }
    } catch {
      // Background prefetch ignored on failure
    }
  }, 1200);
}

export function useChapterFavorites() {
  const favRepo = useFavoritesRepository();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const currentBookId = useReaderStore((s) => s.currentBookId);
  const currentChapter = useReaderStore((s) => s.currentChapter);

  return useQuery({
    queryKey: ['chapter-favorites', currentTranslation, currentBookId, currentChapter],
    queryFn: () => favRepo.getFavoritesForChapter(currentTranslation, currentBookId, currentChapter),
  });
}

export function useToggleFavorite() {
  const favRepo = useFavoritesRepository();
  const queryClient = useQueryClient();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const currentBookId = useReaderStore((s) => s.currentBookId);
  const currentChapter = useReaderStore((s) => s.currentChapter);

  return useMutation({
    mutationFn: async ({ verse, color }: { verse: number; color?: string }) => {
      return favRepo.toggleFavorite(currentTranslation, currentBookId, currentChapter, verse, color);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['chapter-favorites', currentTranslation, currentBookId, currentChapter],
      });
      queryClient.invalidateQueries({
        queryKey: ['all-favorites'],
      });
    },
  });
}

export function useAllFavorites() {
  const favRepo = useFavoritesRepository();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);

  return useQuery({
    queryKey: ['all-favorites', currentTranslation],
    queryFn: () => favRepo.getFavorites(currentTranslation),
  });
}

export function useUpdateFavoriteNote() {
  const favRepo = useFavoritesRepository();
  const queryClient = useQueryClient();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);

  return useMutation({
    mutationFn: async ({
      bookId,
      chapter,
      verse,
      note,
    }: {
      bookId: number;
      chapter: number;
      verse: number;
      note: string;
    }) => {
      return favRepo.updateFavoriteNote(currentTranslation, bookId, chapter, verse, note);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['all-favorites'] });
      queryClient.invalidateQueries({ queryKey: ['chapter-favorites'] });
    },
  });
}

export function useVerseSearch(query: string) {
  const repo = useBibleRepository();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);

  return useQuery({
    queryKey: ['search-verses', currentTranslation, query],
    queryFn: () => repo.searchVerses(query, currentTranslation, 60),
    enabled: query.trim().length >= 2,
    staleTime: 1000 * 60 * 5,
  });
}

export function useTranslationSync() {
  const repo = useBibleRepository();
  const queryClient = useQueryClient();
  const [progress, setProgress] = useState<SyncProgress>({
    status: 'idle',
    percent: 0,
    message: '',
  });

  const mutation = useMutation({
    mutationFn: async (translationId: string) => {
      const service = new BibleSyncService(repo);
      return service.downloadAndStoreTranslation(translationId, setProgress);
    },
    onSuccess: () => {
      queryClient.invalidateQueries();
    },
  });

  return {
    downloadTranslation: mutation.mutateAsync,
    isDownloading: mutation.isPending,
    progress,
    error: mutation.error,
  };
}

export function useTranslationStatus(translationId: string) {
  const repo = useBibleRepository();
  return useQuery({
    queryKey: ['translation-downloaded', translationId],
    queryFn: () => repo.isTranslationDownloaded(translationId),
  });
}
