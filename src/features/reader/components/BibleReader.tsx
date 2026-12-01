import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { CANONICAL_BOOKS } from '@/src/shared/constants/books';
import {
  useChapterVerses,
  useChapterFavorites,
  useCurrentBook,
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
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';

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

  const currentBook = useCurrentBook();
  const currentChapter = useReaderStore((s) => s.currentChapter);
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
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
  const [copyFeedback, setCopyFeedback] = useState(false);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [activeAudioVerse, setActiveAudioVerse] = useState<number | null>(null);
  const [distractionFreeMode, setDistractionFreeMode] = useState(false);

  const { data: verses, isLoading } = useChapterVerses();
  const { data: favorites } = useChapterFavorites();

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const versesListOffsetRef = useRef(0);
  const verseYPositionsRef = useRef<Record<number, number>>({});

  const scrollToVerseNumber = (verseNum: number) => {
    const relativeY = verseYPositionsRef.current[verseNum];
    if (relativeY !== undefined) {
      const targetY = Math.max(0, versesListOffsetRef.current + relativeY - 88);
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    }
  };

  const favoritesMap = useMemo(() => {
    const map = new Map<number, { color: string | null; note: string | null }>();
    if (favorites) {
      for (const f of favorites) {
        map.set(f.verse, { color: f.highlight_color, note: f.note });
      }
    }
    return map;
  }, [favorites]);

  const readingMinutes = useMemo(() => {
    if (!verses || verses.length === 0) return 1;
    return Math.max(1, estimateReadingTimeMinutes(verses));
  }, [verses]);

  // Auto-scroll to targetVerse or activeAudioVerse, and clear highlight after 3.5s
  useEffect(() => {
    const focusVerse = targetVerse ?? activeAudioVerse;
    if (focusVerse && verses && verses.length > 0) {
      const scrollTimer = setTimeout(() => {
        scrollToVerseNumber(focusVerse);
      }, 120);
      return () => clearTimeout(scrollTimer);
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

  // Reset verse layout map and scroll to top when book or chapter changes (unless jumping to a target verse)
  useEffect(() => {
    verseYPositionsRef.current = {};
    if (!targetVerse) {
      scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }
  }, [currentBook.id, currentChapter, targetVerse]);

  // Seamless chapter navigation (crosses book boundaries)
  const handlePrevChapter = () => {
    if (currentChapter > 1) {
      setChapter(currentChapter - 1);
    } else if (currentBook.id > 1) {
      const prevBook = CANONICAL_BOOKS.find((b) => b.id === currentBook.id - 1);
      if (prevBook) {
        goToPassage(prevBook.id, prevBook.chaptersCount);
      }
    }
  };

  const handleNextChapter = () => {
    if (currentChapter < currentBook.chaptersCount) {
      setChapter(currentChapter + 1);
    } else if (currentBook.id < 66) {
      const nextBook = CANONICAL_BOOKS.find((b) => b.id === currentBook.id + 1);
      if (nextBook) {
        goToPassage(nextBook.id, 1);
      }
    }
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
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2500);
  };

  const isFirstChapter = currentBook.id === 1 && currentChapter === 1;
  const isLastChapter = currentBook.id === 66 && currentChapter === currentBook.chaptersCount;

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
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

      {/* Copy Feedback Toast */}
      {copyFeedback && (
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
            Capítulo {currentBook.name} {currentChapter} copiado com referências!
          </Text>
        </View>
      )}

      {/* Scripture Verses Content */}
      {isLoading ? (
        <LoadingState message={`Abrindo ${currentBook.name} ${currentChapter}...`} />
      ) : verses && verses.length > 0 ? (
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.versesContainer}
          showsVerticalScrollIndicator={false}
        >
          {/* Editorial Book-like Chapter Header */}
          <View style={styles.chapterHeader}>
            <Text style={[styles.eyebrowText, { color: theme.colors.textMuted }]}>
              {getBookEyebrow(currentBook.name, currentBook.testament)}
            </Text>

            <Text style={[styles.chapterDisplayTitle, { color: theme.colors.text }]}>
              {getChapterDisplayTitle(currentBook.name, currentChapter)}
            </Text>

            <Text style={[styles.chapterItalicSub, { color: theme.colors.textMuted }]}>
              {verses.length} versículos · {currentTranslation}
            </Text>

            <Text style={[styles.ornamentalGlyph, { color: theme.colors.gold }]}>✦ ✟ ✦</Text>
          </View>

          {/* Verses Flow */}
          <View
            style={styles.versesList}
            onLayout={(e) => {
              versesListOffsetRef.current = e.nativeEvent.layout.y;
            }}
          >
            {verses.map((v) => {
              const favInfo = favoritesMap.get(v.verse);
              return (
                <View
                  key={v.verse}
                  onLayout={(e) => {
                    verseYPositionsRef.current[v.verse] = e.nativeEvent.layout.y;
                    if (targetVerse === v.verse) {
                      scrollToVerseNumber(v.verse);
                    }
                  }}
                >
                  <VerseItem
                    verseNumber={v.verse}
                    text={v.text}
                    isFavorited={favoritesMap.has(v.verse)}
                    highlightColor={favInfo?.color}
                    note={favInfo?.note}
                    isTarget={targetVerse === v.verse || activeAudioVerse === v.verse}
                  />
                </View>
              );
            })}
          </View>

          {/* End of Chapter Card */}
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
        </ScrollView>
      ) : (
        <EmptyState
          title={`Capítulo ${currentChapter} indisponível`}
          message="Toque na tradução acima para selecionar ou baixar o texto bíblico completo."
        />
      )}

      {/* Floating Ink Pill Bottom Bar (Chapter Nav + Reading Time + Listen CTA) */}
      {!distractionFreeMode && !audioPlaying && (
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
                onPress={() => setAudioPlaying(true)}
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
          onClose={() => {
            setAudioPlaying(false);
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
    paddingTop: 12,
    paddingBottom: 8,
    paddingLeft: 20,
    paddingRight: 12,
  },
  selectorsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  selectorPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    flexShrink: 1,
  },
  selectorTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 19,
  },
  translationPill: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  translationText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 13,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  aaButtonText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 20,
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
  },
  versesContainer: {
    paddingHorizontal: 26,
    paddingTop: 8,
    paddingBottom: 108,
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
  versesList: {
    gap: 4,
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
