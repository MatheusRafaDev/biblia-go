import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  PanResponder,
  Platform,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeStore } from '@/src/shared/hooks/useTheme';
import { VERSE_HIGHLIGHTS } from '@/src/shared/constants/theme';
import { fonts } from '@/src/shared/constants/typography';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { useDatabase } from '@/src/shared/db/client';
import { DbVerse } from '@/src/shared/db/types';
import { parseFavoriteTags } from '@/src/shared/db/repositories/favoritesRepository';
import { CANONICAL_BOOKS } from '@/src/shared/constants/books';
import {
  useChapterVerses,
  useChapterFavorites,
  useCurrentBook,
  useToggleFavorite,
} from '../hooks/useBibleReader';
import { VerseItem } from './VerseItem';
import { BookSelectorModal } from './BookSelectorModal';
import { SearchModal } from './SearchModal';
import { TranslationPickerModal } from './TranslationPickerModal';
import { FavoritesModal } from './FavoritesModal';
import { CloudSyncModal } from './CloudSyncModal';
import { AiAssistantModal } from './AiAssistantModal';
import { ReaderOptionsModal } from './ReaderOptionsModal';
import { AudioReaderBar } from './AudioReaderBar';
import { DailyVerseModal } from '@/src/features/daily/components/DailyVerseModal';
import { LoadingState, EmptyState } from '@/src/shared/components/FeedbackStates';
import { formatChapterForShare } from '../utils/copyChapter';
import { estimateReadingTimeMinutes } from '../utils/readingTime';
import {
  formatSelectedVerseRange,
  formatSelectedVersesForShare,
} from '../utils/multiVerseSelect';
import { buildPassageDeepLink } from '@/src/shared/utils/deepLinkHelper';
import { copyOrShareText, copyToClipboard } from '@/src/shared/utils/clipboardHelper';

function getBookEyebrow(bookName: string, testament: 'OT' | 'NT'): string {
  if (bookName === 'Salmos') return 'LIVRO DOS SALMOS';
  return testament === 'OT' ? 'ANTIGO TESTAMENTO' : 'NOVO TESTAMENTO';
}

function getChapterDisplayTitle(bookName: string, chapter: number): string {
  if (bookName === 'Salmos') return `Salmo ${chapter}`;
  return `${bookName} ${chapter}`;
}

export function BibleReader() {
  const theme = useAppTheme();
  const toggleDarkMode = useThemeStore((s) => s.toggleDarkMode);
  const { readingHistoryRepository } = useDatabase();

  const currentBook = useCurrentBook();
  const currentChapter = useReaderStore((s) => s.currentChapter);
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const fontSize = useReaderStore((s) => s.fontSize);
  const setFontSize = useReaderStore((s) => s.setFontSize);
  const setChapter = useReaderStore((s) => s.setChapter);
  const goToPassage = useReaderStore((s) => s.goToPassage);
  const targetVerse = useReaderStore((s) => s.targetVerse);
  const clearTargetVerse = useReaderStore((s) => s.clearTargetVerse);

  const [bookModalVisible, setBookModalVisible] = useState(false);
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [translationModalVisible, setTranslationModalVisible] = useState(false);
  const [favoritesModalVisible, setFavoritesModalVisible] = useState(false);
  const [cloudSyncModalVisible, setCloudSyncModalVisible] = useState(false);
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [optionsModalVisible, setOptionsModalVisible] = useState(false);
  const [dailyVerseModalVisible, setDailyVerseModalVisible] = useState(false);
  const [dailyModalTab, setDailyModalTab] = useState<'verse' | 'quote'>('verse');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioStartVerse, setAudioStartVerse] = useState<number | null>(null);
  const [audioTriggerKey, setAudioTriggerKey] = useState(0);
  const [activeAudioVerse, setActiveAudioVerse] = useState<number | null>(null);
  const [distractionFreeMode, setDistractionFreeMode] = useState(false);
  const [selectedVerses, setSelectedVerses] = useState<number[]>([]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [prevChapterKey, setPrevChapterKey] = useState(`${currentBook.id}:${currentChapter}`);
  const chapterKey = `${currentBook.id}:${currentChapter}`;

  if (chapterKey !== prevChapterKey) {
    setPrevChapterKey(chapterKey);
    setScrollProgress(0);
    setShowScrollTop(false);
  }

  const { data: verses, isLoading } = useChapterVerses();
  const { data: favorites } = useChapterFavorites();
  const toggleFavoriteMutation = useToggleFavorite();

  const flatListRef = useRef<FlatList<DbVerse>>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRecordedChapterRef = useRef<string | null>(null);
  const lastScrollProgressRef = useRef(0);
  const selectionMode = selectedVerses.length > 0;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimeoutRef.current) {
      clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
      toastTimeoutRef.current = null;
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) {
        clearTimeout(toastTimeoutRef.current);
      }
    };
  }, []);

  const favoritesMap = useMemo(() => {
    const map = new Map<number, { color: string | null; note: string | null; tags: string[] }>();
    if (favorites) {
      for (const f of favorites) {
        map.set(f.verse, {
          color: f.highlight_color,
          note: f.note,
          tags: parseFavoriteTags(f.tags),
        });
      }
    }
    return map;
  }, [favorites]);

  const readingMinutes = useMemo(() => {
    if (!verses || verses.length === 0) return 1;
    return Math.max(1, estimateReadingTimeMinutes(verses));
  }, [verses]);

  // Record chapter read into local reading history (once per chapter load)
  useEffect(() => {
    if (readingHistoryRepository && verses && verses.length > 0) {
      const key = `${currentBook.id}:${currentChapter}`;
      if (lastRecordedChapterRef.current !== key) {
        lastRecordedChapterRef.current = key;
        void readingHistoryRepository.recordChapterRead(currentBook.id, currentChapter);
      }
    }
  }, [readingHistoryRepository, currentBook.id, currentChapter, verses]);

  // Scroll to targetVerse or activeAudioVerse via FlatList.scrollToIndex
  useEffect(() => {
    const focusVerse = targetVerse ?? activeAudioVerse;
    if (focusVerse && verses && verses.length > 0) {
      const idx = verses.findIndex((v) => v.verse === focusVerse);
      if (idx >= 0) {
        const scrollTimer = setTimeout(() => {
          flatListRef.current?.scrollToIndex({
            index: idx,
            animated: true,
            viewPosition: 0.2,
          });
        }, 120);
        return () => clearTimeout(scrollTimer);
      }
    }
  }, [targetVerse, activeAudioVerse, verses]);

  useEffect(() => {
    if (targetVerse) {
      const timer = setTimeout(() => {
        clearTargetVerse();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [targetVerse, clearTargetVerse]);

  // Reset scroll offset and progress ref on chapter change (unless jumping to a target verse)
  useEffect(() => {
    lastScrollProgressRef.current = 0;
    if (!targetVerse) {
      flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [currentBook.id, currentChapter, targetVerse]);

  const isFirstChapter = currentBook.id === 1 && currentChapter === 1;
  const isLastChapter = currentBook.id === 66 && currentChapter === currentBook.chaptersCount;

  const handlePrevChapter = useCallback(() => {
    setSelectedVerses([]);
    setAudioStartVerse(null);
    if (currentChapter > 1) {
      setChapter(currentChapter - 1);
    } else if (currentBook.id > 1) {
      const prevBook = CANONICAL_BOOKS.find((b) => b.id === currentBook.id - 1);
      if (prevBook) {
        goToPassage(prevBook.id, prevBook.chaptersCount);
      }
    }
  }, [currentChapter, currentBook.id, setChapter, goToPassage]);

  const handleNextChapter = useCallback(() => {
    setSelectedVerses([]);
    setAudioStartVerse(null);
    if (currentChapter < currentBook.chaptersCount) {
      setChapter(currentChapter + 1);
    } else if (currentBook.id < 66) {
      const nextBook = CANONICAL_BOOKS.find((b) => b.id === currentBook.id + 1);
      if (nextBook) {
        goToPassage(nextBook.id, 1);
      }
    }
  }, [currentChapter, currentBook.chaptersCount, currentBook.id, setChapter, goToPassage]);

  // Desktop/Web keyboard shortcuts: ArrowLeft/Right (chapter), Ctrl+K/F (search), Ctrl+/-/= (font), Escape (zen/selection)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;

    const anyModalOpen =
      bookModalVisible ||
      searchModalVisible ||
      translationModalVisible ||
      favoritesModalVisible ||
      cloudSyncModalVisible ||
      aiModalVisible ||
      optionsModalVisible ||
      dailyVerseModalVisible;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as { tagName?: string; isContentEditable?: boolean } | null;
      const tag = target?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || target?.isContentEditable) {
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'd') {
        event.preventDefault();
        toggleDarkMode(theme.isDark);
        return;
      }

      if ((event.ctrlKey || event.metaKey) && (event.key.toLowerCase() === 'k' || event.key.toLowerCase() === 'f')) {
        event.preventDefault();
        setSearchModalVisible(true);
        return;
      }

      if (anyModalOpen) return;

      if ((event.ctrlKey || event.metaKey) && (event.key === '+' || event.key === '=')) {
        event.preventDefault();
        setFontSize(Math.min(28, fontSize + 1));
        return;
      }

      if ((event.ctrlKey || event.metaKey) && event.key === '-') {
        event.preventDefault();
        setFontSize(Math.max(14, fontSize - 1));
        return;
      }

      if (event.key === 'ArrowRight' && !event.altKey && !event.ctrlKey && !event.metaKey && !isLastChapter) {
        event.preventDefault();
        handleNextChapter();
      } else if (event.key === 'ArrowLeft' && !event.altKey && !event.ctrlKey && !event.metaKey && !isFirstChapter) {
        event.preventDefault();
        handlePrevChapter();
      } else if (event.key === 'Escape') {
        if (selectedVerses.length > 0) {
          setSelectedVerses([]);
        } else if (distractionFreeMode) {
          setDistractionFreeMode(false);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    bookModalVisible,
    searchModalVisible,
    translationModalVisible,
    favoritesModalVisible,
    cloudSyncModalVisible,
    aiModalVisible,
    optionsModalVisible,
    dailyVerseModalVisible,
    isFirstChapter,
    isLastChapter,
    handlePrevChapter,
    handleNextChapter,
    selectedVerses.length,
    distractionFreeMode,
    fontSize,
    setFontSize,
    theme.isDark,
    toggleDarkMode,
  ]);

  // Horizontal swipe gesture for previous/next chapter on touch devices (disabled on web/desktop mouse to avoid accidental flips)
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, gestureState) => {
          if (Platform.OS === 'web' || selectionMode) return false;
          const absDx = Math.abs(gestureState.dx);
          const absDy = Math.abs(gestureState.dy);
          return absDx > 36 && absDx > absDy * 2.0;
        },
        onPanResponderRelease: (_evt, gestureState) => {
          if (gestureState.dx < -70 && !isLastChapter) {
            handleNextChapter();
          } else if (gestureState.dx > 70 && !isFirstChapter) {
            handlePrevChapter();
          }
        },
      }),
    [selectionMode, isFirstChapter, isLastChapter, handlePrevChapter, handleNextChapter]
  );

  const handleStartMultiSelect = useCallback((verseNum: number) => {
    setSelectedVerses((prev) => (prev.includes(verseNum) ? prev : [...prev, verseNum]));
  }, []);

  const handleToggleMultiSelect = useCallback((verseNum: number) => {
    setSelectedVerses((prev) =>
      prev.includes(verseNum) ? prev.filter((n) => n !== verseNum) : [...prev, verseNum]
    );
  }, []);

  const handleCopySelectedVerses = async () => {
    if (!verses || selectedVerses.length === 0) return;
    const formatted = formatSelectedVersesForShare({
      bookId: currentBook.id,
      bookName: currentBook.name,
      chapter: currentChapter,
      translationId: currentTranslation,
      verses,
      selectedNumbers: selectedVerses,
    });
    const refLabel = formatSelectedVerseRange(currentBook.name, currentChapter, selectedVerses);
    await copyOrShareText(formatted, refLabel);
    setSelectedVerses([]);
    showToast(`${refLabel} copiado com link!`);
  };

  const handleHighlightSelectedVerses = () => {
    if (selectedVerses.length === 0) return;
    for (const vNum of selectedVerses) {
      if (!favoritesMap.has(vNum)) {
        toggleFavoriteMutation.mutate({ verse: vNum, color: VERSE_HIGHLIGHTS[0].color });
      }
    }
    const count = selectedVerses.length;
    setSelectedVerses([]);
    showToast(`${count} versículo(s) destacado(s)!`);
  };

  const handleCopyDeepLink = async () => {
    const sorted = [...selectedVerses].sort((a, b) => a - b);
    const link = buildPassageDeepLink(currentBook.id, currentChapter, sorted[0]);
    await copyToClipboard(link);
    setSelectedVerses([]);
    showToast(`Link copiado: ${link}`);
  };

  const handleCopyChapter = async () => {
    if (!verses || verses.length === 0) return;
    const formatted = formatChapterForShare({
      bookName: currentBook.name,
      chapter: currentChapter,
      translationId: currentTranslation,
      verses,
    });
    await copyOrShareText(formatted, `${currentBook.name} ${currentChapter}`);
    showToast(`Capítulo ${currentBook.name} ${currentChapter} copiado com referências!`);
  };

  const handleSpeakFromVerse = useCallback((verseNum: number) => {
    setAudioStartVerse(verseNum);
    setAudioTriggerKey((k) => k + 1);
    setAudioPlaying(true);
  }, []);

  const renderVerseItem = useCallback(
    ({ item }: { item: DbVerse }) => {
      const favInfo = favoritesMap.get(item.verse);
      return (
        <VerseItem
          verseNumber={item.verse}
          text={item.text}
          isFavorited={favoritesMap.has(item.verse)}
          highlightColor={favInfo?.color}
          note={favInfo?.note}
          tags={favInfo?.tags}
          isTarget={targetVerse === item.verse || activeAudioVerse === item.verse}
          selectionMode={selectionMode}
          isMultiSelected={selectedVerses.includes(item.verse)}
          onStartMultiSelect={handleStartMultiSelect}
          onToggleMultiSelect={handleToggleMultiSelect}
          onSpeakFromVerse={handleSpeakFromVerse}
        />
      );
    },
    [
      favoritesMap,
      targetVerse,
      activeAudioVerse,
      selectionMode,
      selectedVerses,
      handleStartMultiSelect,
      handleToggleMultiSelect,
      handleSpeakFromVerse,
    ]
  );

  const chapterHeader = useMemo(
    () => (
      <View style={styles.chapterHeader}>
        <Text style={[styles.eyebrowText, { color: theme.colors.textMuted }]}>
          {getBookEyebrow(currentBook.name, currentBook.testament)}
        </Text>

        <Text style={[styles.chapterDisplayTitle, { color: theme.colors.text }]}>
          {getChapterDisplayTitle(currentBook.name, currentChapter)}
        </Text>

        <Text style={[styles.chapterItalicSub, { color: theme.colors.textMuted }]}>
          {verses?.length ?? 0} versículos · {currentTranslation}
        </Text>

        <Text style={[styles.ornamentalGlyph, { color: theme.colors.gold }]}>✦ ✟ ✦</Text>
      </View>
    ),
    [theme.colors, currentBook.name, currentBook.testament, currentChapter, verses?.length, currentTranslation]
  );

  const chapterFooter = useMemo(
    () => (
      <View
        style={[
          styles.endOfChapterCard,
          { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
        ]}
      >
        <Text style={[styles.endOfChapterGlyph, { color: theme.colors.gold }]}>✦</Text>
        <Text style={[styles.endOfChapterTitle, { color: theme.colors.text }]}>
          Fim de {currentBook.name} {currentChapter}
        </Text>
        <Text style={[styles.endOfChapterSub, { color: theme.colors.textMuted }]}>
          {isLastChapter
            ? 'Você concluiu o último capítulo da Bíblia Sagrada!'
            : `Próximo: ${
                currentChapter < currentBook.chaptersCount
                  ? `${currentBook.name} ${currentChapter + 1}`
                  : `${CANONICAL_BOOKS.find((b) => b.id === currentBook.id + 1)?.name ?? 'Próximo Livro'} 1`
              }`}
        </Text>
        {!isLastChapter && (
          <TouchableOpacity
            style={[styles.nextChapterActionBtn, { backgroundColor: theme.colors.gold }]}
            onPress={handleNextChapter}
            accessibilityRole="button"
            accessibilityLabel="Continuar para o próximo capítulo"
          >
            <Text style={[styles.nextChapterActionBtnText, { color: theme.colors.onGold }]}>
              Continuar leitura
            </Text>
            <Ionicons name="chevron-forward" size={16} color={theme.colors.onGold} />
          </TouchableOpacity>
        )}
      </View>
    ),
    [theme.colors, currentBook, currentChapter, isLastChapter, handleNextChapter]
  );

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
      {...panResponder.panHandlers}
    >
      {/* Top Bar — Editorial Minimalist (Book Pill, Translation Pill, Search, Aa) */}
      {!distractionFreeMode && (
        <View style={[styles.headerBar, { backgroundColor: theme.colors.background }]}>
          <View style={styles.selectorsGroup}>
            <TouchableOpacity
              style={[
                styles.selectorPill,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
              onPress={() => setBookModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`Selecionar livro e capítulo. Atual: ${currentBook.name} capítulo ${currentChapter}`}
            >
              <Text
                style={[styles.selectorTitle, { color: theme.colors.text }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {currentBook.name} {currentChapter}
              </Text>
              <Ionicons name="chevron-down" size={16} color={theme.colors.gold} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.translationPill, { backgroundColor: theme.colors.goldBg }]}
              onPress={() => setTranslationModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`Tradução atual: ${currentTranslation}. Toque para alterar`}
            >
              <Text style={[styles.translationText, { color: theme.colors.goldText }]}>
                {currentTranslation}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => toggleDarkMode(theme.isDark)}
              accessibilityRole="button"
              accessibilityLabel={theme.isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            >
              <Ionicons
                name={theme.isDark ? 'sunny-outline' : 'moon-outline'}
                size={21}
                color={theme.colors.gold}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setSearchModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Buscar na Bíblia"
            >
              <Ionicons name="search-outline" size={22} color={theme.colors.text} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setOptionsModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Aparência do texto e opções de leitura"
            >
              <Text style={[styles.aaButtonText, { color: theme.colors.text }]}>Aa</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Subtle 2px Chapter Reading Progress Track */}
      {!distractionFreeMode && verses && verses.length > 0 && (
        <View style={[styles.readingProgressTrack, { backgroundColor: theme.colors.border }]}>
          <View
            style={[
              styles.readingProgressFill,
              {
                backgroundColor: theme.colors.gold,
                width: `${Math.min(100, Math.max(0, Math.round(scrollProgress * 100)))}%`,
              },
            ]}
          />
        </View>
      )}

      {/* Toast Feedback */}
      {toastMessage && (
        <View
          style={[
            styles.toastBanner,
            {
              backgroundColor: theme.colors.cardPastelGreen,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <Ionicons name="checkmark-circle" size={16} color={theme.colors.cardPastelGreenText} />
          <Text style={[styles.toastText, { color: theme.colors.cardPastelGreenText }]}>
            {toastMessage}
          </Text>
        </View>
      )}

      {/* Scripture Verses Virtualized List */}
      {isLoading ? (
        <LoadingState message={`Abrindo ${currentBook.name} ${currentChapter}...`} />
      ) : verses && verses.length > 0 ? (
        <FlatList
          ref={flatListRef}
          data={verses}
          keyExtractor={(item) => `${currentTranslation}-${currentBook.id}-${currentChapter}-${item.verse}`}
          renderItem={renderVerseItem}
          ListHeaderComponent={chapterHeader}
          ListFooterComponent={chapterFooter}
          contentContainerStyle={styles.versesContainer}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={120}
          onScroll={(e) => {
            const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
            const offsetY = contentOffset.y;
            const maxScroll = Math.max(1, contentSize.height - layoutMeasurement.height);
            const ratio = Math.min(1, Math.max(0, offsetY / maxScroll));
            if (
              Math.abs(ratio - lastScrollProgressRef.current) >= 0.02 ||
              ratio === 0 ||
              ratio === 1
            ) {
              lastScrollProgressRef.current = ratio;
              setScrollProgress(ratio);
            }
            if (offsetY > 420 && !showScrollTop) {
              setShowScrollTop(true);
            } else if (offsetY <= 420 && showScrollTop) {
              setShowScrollTop(false);
            }
          }}
          initialNumToRender={22}
          maxToRenderPerBatch={20}
          windowSize={9}
          removeClippedSubviews={false}
          onScrollToIndexFailed={(info) => {
            flatListRef.current?.scrollToOffset({
              offset: Math.max(0, info.averageItemLength * info.index),
              animated: true,
            });
          }}
        />
      ) : (
        <EmptyState
          title={`Capítulo ${currentChapter} indisponível`}
          message="Toque na tradução acima para selecionar ou baixar o texto bíblico completo."
        />
      )}

      {/* Quick Scroll-to-Top Floating Button on long chapters */}
      {showScrollTop && !distractionFreeMode && !selectionMode && !audioPlaying && (
        <TouchableOpacity
          style={[
            styles.scrollTopBtn,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
          onPress={() => flatListRef.current?.scrollToOffset({ offset: 0, animated: true })}
          accessibilityRole="button"
          accessibilityLabel="Voltar ao topo do capítulo"
        >
          <Ionicons name="arrow-up" size={18} color={theme.colors.gold} />
        </TouchableOpacity>
      )}

      {/* Multi-Verse Selection Floating Action Bar */}
      {selectionMode && (
        <View style={styles.floatingBarWrapper} pointerEvents="box-none">
          <View
            style={[
              styles.selectionBar,
              {
                backgroundColor: theme.colors.floatingBarBg,
                shadowColor: '#1C1917',
              },
            ]}
          >
            <View style={styles.selectionHeader}>
              <Text style={[styles.selectionRefText, { color: theme.colors.floatingBarAccent }]} numberOfLines={1}>
                {formatSelectedVerseRange(currentBook.name, currentChapter, selectedVerses)}
              </Text>
              <TouchableOpacity
                onPress={() => setSelectedVerses([])}
                accessibilityRole="button"
                accessibilityLabel="Cancelar seleção múltipla"
              >
                <Ionicons name="close-circle" size={22} color={theme.colors.floatingBarText} />
              </TouchableOpacity>
            </View>
            <View style={styles.selectionActions}>
              <TouchableOpacity
                style={[styles.selectionBtn, { backgroundColor: theme.colors.floatingBarAccent }]}
                onPress={handleCopySelectedVerses}
                accessibilityRole="button"
              >
                <Ionicons name="copy-outline" size={15} color={theme.colors.floatingBarOnAccent} />
                <Text style={[styles.selectionBtnText, { color: theme.colors.floatingBarOnAccent }]}>
                  Copiar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.selectionBtnOutline}
                onPress={handleHighlightSelectedVerses}
                accessibilityRole="button"
              >
                <Ionicons name="bookmark-outline" size={15} color={theme.colors.floatingBarText} />
                <Text style={[styles.selectionBtnText, { color: theme.colors.floatingBarText }]}>
                  Destacar
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.selectionBtnOutline}
                onPress={handleCopyDeepLink}
                accessibilityRole="button"
              >
                <Ionicons name="link-outline" size={15} color={theme.colors.floatingBarText} />
                <Text style={[styles.selectionBtnText, { color: theme.colors.floatingBarText }]}>
                  Link
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Floating Ink Pill Bottom Bar (Chapter Nav + Reading Time + Listen CTA) */}
      {!distractionFreeMode && !audioPlaying && !selectionMode && (
        <View style={styles.floatingBarWrapper} pointerEvents="box-none">
          <View
            style={[
              styles.floatingBar,
              {
                backgroundColor: theme.colors.floatingBarBg,
                shadowColor: '#1C1917',
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.floatingNavArrow, isFirstChapter && styles.disabledNavBtn]}
              onPress={handlePrevChapter}
              disabled={isFirstChapter}
              accessibilityRole="button"
              accessibilityLabel="Capítulo anterior"
            >
              <Ionicons name="chevron-back" size={22} color={theme.colors.floatingBarText} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.floatingCenterMeta}
              onPress={() => setBookModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`Capítulo ${currentChapter} de ${currentBook.chaptersCount}. Toque para mudar`}
            >
              <Text style={[styles.floatingChapterCount, { color: theme.colors.floatingBarText }]}>
                {currentChapter} de {currentBook.chaptersCount}
              </Text>
              <Text style={[styles.floatingReadingTime, { color: theme.colors.floatingBarAccent }]}>
                · {readingMinutes} min
              </Text>
            </TouchableOpacity>

            <View style={styles.floatingRightGroup}>
              <TouchableOpacity
                style={[
                  styles.listenPillBtn,
                  { backgroundColor: theme.colors.floatingBarAccent },
                ]}
                onPress={() => {
                  setAudioStartVerse(null);
                  setAudioTriggerKey((k) => k + 1);
                  setAudioPlaying(true);
                }}
                disabled={!verses || verses.length === 0}
                accessibilityRole="button"
                accessibilityLabel="Ouvir capítulo em áudio"
              >
                <Ionicons name="play" size={14} color={theme.colors.floatingBarOnAccent} />
                <Text
                  style={[styles.listenPillText, { color: theme.colors.floatingBarOnAccent }]}
                >
                  Ouvir
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.floatingNavArrow, isLastChapter && styles.disabledNavBtn]}
                onPress={handleNextChapter}
                disabled={isLastChapter}
                accessibilityRole="button"
                accessibilityLabel="Próximo capítulo"
              >
                <Ionicons name="chevron-forward" size={22} color={theme.colors.floatingBarText} />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* Floating Distraction-Free Exit Button */}
      {distractionFreeMode && (
        <View style={styles.floatingZenContainer} pointerEvents="box-none">
          <TouchableOpacity
            style={[
              styles.floatingZenPill,
              {
                backgroundColor: theme.colors.floatingBarBg,
                borderColor: theme.colors.border,
              },
            ]}
            onPress={() => setDistractionFreeMode(false)}
            accessibilityRole="button"
            accessibilityLabel="Sair do modo focado e restaurar menus"
          >
            <Ionicons name="contract-outline" size={16} color={theme.colors.floatingBarAccent} />
            <Text style={[styles.floatingZenText, { color: theme.colors.floatingBarText }]}>
              {currentBook.name} {currentChapter} · Sair do Modo Focado
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Floating Audio Reader Bar */}
      {audioPlaying && verses && (
        <AudioReaderBar
          bookName={currentBook.name}
          chapter={currentChapter}
          verses={verses}
          startVerseNumber={audioStartVerse}
          triggerKey={audioTriggerKey}
          onChapterFinished={() => {
            setAudioStartVerse(null);
            if (!isLastChapter) {
              handleNextChapter();
            } else {
              setAudioPlaying(false);
              setActiveAudioVerse(null);
            }
          }}
          onClose={() => {
            setAudioPlaying(false);
            setAudioStartVerse(null);
            setActiveAudioVerse(null);
          }}
          onActiveVerseChange={setActiveAudioVerse}
        />
      )}

      {/* Modals */}
      <BookSelectorModal visible={bookModalVisible} onClose={() => setBookModalVisible(false)} />
      <SearchModal visible={searchModalVisible} onClose={() => setSearchModalVisible(false)} />
      <TranslationPickerModal
        visible={translationModalVisible}
        onClose={() => setTranslationModalVisible(false)}
      />
      <FavoritesModal
        visible={favoritesModalVisible}
        onClose={() => setFavoritesModalVisible(false)}
      />
      <CloudSyncModal
        visible={cloudSyncModalVisible}
        onClose={() => setCloudSyncModalVisible(false)}
      />
      <AiAssistantModal visible={aiModalVisible} onClose={() => setAiModalVisible(false)} />
      <ReaderOptionsModal
        visible={optionsModalVisible}
        onClose={() => setOptionsModalVisible(false)}
        onOpenAi={() => setAiModalVisible(true)}
        onOpenCloud={() => setCloudSyncModalVisible(true)}
        onCopyChapter={handleCopyChapter}
        onStartAudio={() => setAudioPlaying(true)}
        onOpenDailyVerse={() => {
          setDailyModalTab('verse');
          setDailyVerseModalVisible(true);
        }}
        onOpenDailyQuote={() => {
          setDailyModalTab('quote');
          setDailyVerseModalVisible(true);
        }}
        onOpenFavorites={() => setFavoritesModalVisible(true)}
        onToggleDistractionFree={() => setDistractionFreeMode(true)}
      />
      <DailyVerseModal
        visible={dailyVerseModalVisible}
        initialTab={dailyModalTab}
        onClose={() => setDailyVerseModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 12,
    gap: 6,
  },
  selectorsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  selectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
    borderWidth: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  selectorTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 17,
    flexShrink: 1,
  },
  translationPill: {
    minHeight: 40,
    paddingHorizontal: 10,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  translationText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconButton: {
    width: 38,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  scrollTopBtn: {
    position: 'absolute',
    right: 16,
    bottom: 84,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
  },
  aaButtonText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 20,
  },
  readingProgressTrack: {
    height: 2,
    width: '100%',
    overflow: 'hidden',
  },
  readingProgressFill: {
    height: '100%',
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginHorizontal: 20,
    marginBottom: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  toastText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
    flex: 1,
  },
  versesContainer: {
    paddingHorizontal: 26,
    paddingTop: 8,
    paddingBottom: 120,
  },
  chapterHeader: {
    alignItems: 'center',
    paddingTop: 14,
    paddingBottom: 22,
  },
  eyebrowText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  chapterDisplayTitle: {
    fontFamily: fonts.displayMedium,
    fontSize: 42,
    lineHeight: 48,
    letterSpacing: -0.4,
    textAlign: 'center',
    marginTop: 6,
  },
  chapterItalicSub: {
    fontFamily: fonts.scriptureItalic,
    fontSize: 16,
    marginTop: 4,
  },
  ornamentalGlyph: {
    fontSize: 14,
    letterSpacing: 7,
    marginTop: 12,
  },
  endOfChapterCard: {
    marginTop: 32,
    marginBottom: 16,
    padding: 22,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  endOfChapterGlyph: {
    fontSize: 18,
  },
  endOfChapterTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 22,
    textAlign: 'center',
  },
  endOfChapterSub: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 14,
    textAlign: 'center',
  },
  nextChapterActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    marginTop: 8,
  },
  nextChapterActionBtnText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14,
  },
  floatingBarWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 12,
    alignItems: 'center',
  },
  floatingBar: {
    width: '100%',
    maxWidth: 520,
    height: 56,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 6,
    paddingRight: 6,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 8,
  },
  selectionBar: {
    width: '100%',
    maxWidth: 520,
    borderRadius: 22,
    paddingHorizontal: 14,
    paddingVertical: 12,
    gap: 10,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 18,
    elevation: 8,
  },
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  selectionRefText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14,
    flex: 1,
  },
  selectionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  selectionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
  },
  selectionBtnOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
  },
  selectionBtnText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
  floatingNavArrow: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledNavBtn: {
    opacity: 0.35,
  },
  floatingCenterMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 6,
    minHeight: 44,
  },
  floatingChapterCount: {
    fontFamily: fonts.scriptureRegular,
    fontSize: 16,
  },
  floatingReadingTime: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
  },
  floatingRightGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  listenPillBtn: {
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  listenPillText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14,
  },
  floatingZenContainer: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  floatingZenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  floatingZenText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
});
