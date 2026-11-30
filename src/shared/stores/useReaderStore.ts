import { create } from 'zustand';
import { ISettingsRepository } from '../db/repositories/settingsRepository';

export interface RecentPassage {
  bookId: number;
  chapter: number;
  timestamp: number;
}

export function updateRecentPassages(
  current: RecentPassage[],
  bookId: number,
  chapter: number,
  max = 8
): RecentPassage[] {
  const filtered = current.filter(
    (item) => !(item.bookId === bookId && item.chapter === chapter)
  );
  return [{ bookId, chapter, timestamp: Date.now() }, ...filtered].slice(0, max);
}

interface ReaderState {
  currentTranslation: string;
  currentBookId: number;
  currentChapter: number;
  fontSize: number;
  fontFamilyPreference: 'serif' | 'sans';
  targetVerse: number | null;
  recentPassages: RecentPassage[];
  setTranslation: (translation: string) => void;
  setBook: (bookId: number) => void;
  setChapter: (chapter: number) => void;
  setFontSize: (fontSize: number) => void;
  setFontFamilyPreference: (fontFamily: 'serif' | 'sans') => void;
  goToPassage: (bookId: number, chapter: number, verse?: number) => void;
  clearTargetVerse: () => void;
  clearRecentPassages: () => void;
}

export const useReaderStore = create<ReaderState>((set) => ({
  currentTranslation: 'ACF11',
  currentBookId: 1, // Gênesis
  currentChapter: 1,
  fontSize: 18,
  fontFamilyPreference: 'serif',
  targetVerse: null,
  recentPassages: [{ bookId: 1, chapter: 1, timestamp: Date.now() }],
  setTranslation: (currentTranslation) => set({ currentTranslation }),
  setBook: (currentBookId) =>
    set((state) => ({
      currentBookId,
      currentChapter: 1,
      targetVerse: null,
      recentPassages: updateRecentPassages(state.recentPassages, currentBookId, 1),
    })),
  setChapter: (currentChapter) =>
    set((state) => ({
      currentChapter,
      targetVerse: null,
      recentPassages: updateRecentPassages(
        state.recentPassages,
        state.currentBookId,
        currentChapter
      ),
    })),
  setFontSize: (fontSize) => set({ fontSize }),
  setFontFamilyPreference: (fontFamilyPreference) => set({ fontFamilyPreference }),
  goToPassage: (bookId, chapter, verse) =>
    set((state) => ({
      currentBookId: bookId,
      currentChapter: chapter,
      targetVerse: verse ?? null,
      recentPassages: updateRecentPassages(state.recentPassages, bookId, chapter),
    })),
  clearTargetVerse: () => set({ targetVerse: null }),
  clearRecentPassages: () => set({ recentPassages: [] }),
}));

export async function initReaderStorePersistence(
  settingsRepo: ISettingsRepository
): Promise<() => void> {
  try {
    const [
      savedTranslation,
      savedBookId,
      savedChapter,
      savedFontSize,
      savedFontFamily,
      savedRecent,
    ] = await Promise.all([
      settingsRepo.get('current_translation'),
      settingsRepo.getNumber('current_book_id'),
      settingsRepo.getNumber('current_chapter'),
      settingsRepo.getNumber('font_size'),
      settingsRepo.get('font_family_preference'),
      settingsRepo.getObject<RecentPassage[]>('recent_passages'),
    ]);

    const updates: Partial<ReaderState> = {};
    if (savedTranslation) updates.currentTranslation = savedTranslation;
    if (savedBookId && savedBookId >= 1 && savedBookId <= 66) updates.currentBookId = savedBookId;
    if (savedChapter && savedChapter >= 1) updates.currentChapter = savedChapter;
    if (savedFontSize && savedFontSize >= 12 && savedFontSize <= 36) updates.fontSize = savedFontSize;
    if (savedFontFamily === 'serif' || savedFontFamily === 'sans') updates.fontFamilyPreference = savedFontFamily;
    if (savedRecent && Array.isArray(savedRecent) && savedRecent.length > 0) updates.recentPassages = savedRecent;

    if (Object.keys(updates).length > 0) {
      useReaderStore.setState(updates);
    }
  } catch (err) {
    console.warn('[useReaderStore] Error hydrating settings:', err);
  }

  const unsubscribe = useReaderStore.subscribe((state, prevState) => {
    if (state.currentTranslation !== prevState.currentTranslation) {
      settingsRepo.set('current_translation', state.currentTranslation).catch(() => {});
    }
    if (state.currentBookId !== prevState.currentBookId) {
      settingsRepo.setNumber('current_book_id', state.currentBookId).catch(() => {});
    }
    if (state.currentChapter !== prevState.currentChapter) {
      settingsRepo.setNumber('current_chapter', state.currentChapter).catch(() => {});
    }
    if (state.fontSize !== prevState.fontSize) {
      settingsRepo.setNumber('font_size', state.fontSize).catch(() => {});
    }
    if (state.fontFamilyPreference !== prevState.fontFamilyPreference) {
      settingsRepo.set('font_family_preference', state.fontFamilyPreference).catch(() => {});
    }
    if (state.recentPassages !== prevState.recentPassages) {
      settingsRepo.setObject('recent_passages', state.recentPassages).catch(() => {});
    }
  });

  return unsubscribe;
}
