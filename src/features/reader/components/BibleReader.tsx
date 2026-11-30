import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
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
import { estimateReadingTimeMinutes, formatReadingTime } from '../utils/readingTime';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';

export function BibleReader() {
  const theme = useAppTheme();

  const currentBook = useCurrentBook();
  const currentChapter = useReaderStore((s) => s.currentChapter);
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

  const currentTranslation = useReaderStore((s) => s.currentTranslation);

  const { data: verses, isLoading, refetch } = useChapterVerses();
  const { data: favorites } = useChapterFavorites();

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const favoritesMap = useMemo(() => {
    const map = new Map<number, { color: string | null; note: string | null }>();
    if (favorites) {
      for (const f of favorites) {
        map.set(f.verse, { color: f.highlight_color, note: f.note });
      }
    }
    return map;
  }, [favorites]);

  // Clear target verse highlight after 3.5s
  useEffect(() => {
    if (targetVerse) {
      const timer = setTimeout(() => {
        clearTargetVerse();
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [targetVerse, clearTargetVerse]);

  // Scroll to top when book or chapter changes
  useEffect(() => {
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentBook.id, currentChapter]);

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
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Top Header Bar - Quiet, Dignified & Minimal */}
      {!distractionFreeMode && (
        <View
          style={[
            styles.headerBar,
            {
              borderBottomColor: theme.colors.border,
              backgroundColor: theme.colors.background,
            },
          ]}
        >
          <View style={styles.selectorsGroup}>
            {/* Book & Chapter Selector Pill */}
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
                style={[styles.selectorTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {currentBook.name} {currentChapter}
              </Text>
              <Ionicons name="chevron-down" size={13} color={theme.colors.gold} />
            </TouchableOpacity>

            {/* Translation Picker Pill */}
            <TouchableOpacity
              style={[
                styles.translationPill,
                {
                  backgroundColor: theme.colors.surfaceMuted,
                  borderColor: theme.colors.border,
                },
              ]}
              onPress={() => setTranslationModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={`Tradução atual: ${currentTranslation}. Toque para alterar`}
            >
              <Text style={[styles.translationText, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                {currentTranslation}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Quiet, Essential Action Icons */}
          <View style={styles.headerActions}>
            {/* 🔍 Search */}
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setSearchModalVisible(true)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Buscar na Bíblia"
            >
              <Ionicons name="search-outline" size={20} color={theme.colors.text} />
            </TouchableOpacity>

            {/* 🎧 Audio Narration */}
            <TouchableOpacity
              style={[
                styles.iconButton,
                audioPlaying && { backgroundColor: theme.colors.cardPastelYellow },
              ]}
              onPress={() => setAudioPlaying((prev) => !prev)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel={audioPlaying ? 'Ocultar áudio' : 'Ouvir narração em áudio'}
            >
              <Ionicons
                name={audioPlaying ? 'volume-high' : 'volume-medium-outline'}
                size={21}
                color={audioPlaying ? theme.colors.gold : theme.colors.text}
              />
            </TouchableOpacity>

            {/* 🔖 Bookmarks & Notes */}
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setFavoritesModalVisible(true)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Ver versículos destacados e notas de estudo"
            >
              <Ionicons name="bookmark-outline" size={20} color={theme.colors.text} />
            </TouchableOpacity>

            {/* Aa Reading Options & Typography */}
            <TouchableOpacity
              style={styles.iconButton}
              onPress={() => setOptionsModalVisible(true)}
              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
              accessibilityRole="button"
              accessibilityLabel="Ajustes de leitura, tamanho de texto e opções"
            >
              <Ionicons name="text-outline" size={20} color={theme.colors.text} />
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
          <Ionicons name="checkmark-circle" size={16} color="#15803D" />
          <Text style={[styles.toastText, { color: '#14532D', fontFamily: 'Nunito_700Bold' }]}>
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
          {/* Reverent, Sacred Chapter Header */}
          <View style={styles.chapterHeader}>
            <Text
              style={[
                styles.testamentHeader,
                { color: theme.colors.textMuted, fontFamily: 'Nunito_700Bold' },
              ]}
            >
              {currentBook.testament === 'OT' ? 'ANTIGO TESTAMENTO' : 'NOVO TESTAMENTO'}
            </Text>
            <Text
              style={[
                styles.bookNameTitle,
                {
                  color: theme.colors.text,
                  fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
                },
              ]}
            >
              {currentBook.name}
            </Text>
            <View style={styles.chapterBadgeRow}>
              <View
                style={[
                  styles.chapterPill,
                  { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                ]}
              >
                <Text style={[styles.chapterSubtitle, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                  CAPÍTULO {currentChapter}
                </Text>
              </View>
            </View>

            {/* Sacred Ornamental Divider */}
            <View style={styles.ornamentalDividerContainer}>
              <View style={[styles.ornamentalLine, { backgroundColor: theme.colors.border }]} />
              <Text style={[styles.ornamentalGlyph, { color: theme.colors.gold }]}>✦ ✟ ✦</Text>
              <View style={[styles.ornamentalLine, { backgroundColor: theme.colors.border }]} />
            </View>

            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={12} color={theme.colors.gold} />
              <Text style={[styles.metaText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                {verses.length} versículos • {formatReadingTime(estimateReadingTimeMinutes(verses))}
              </Text>
            </View>
          </View>

          {/* Verses Flow */}
          {verses.map((v) => {
            const favInfo = favoritesMap.get(v.verse);
            return (
              <VerseItem
                key={v.verse}
                verseNumber={v.verse}
                text={v.text}
                isFavorited={favoritesMap.has(v.verse)}
                highlightColor={favInfo?.color}
                note={favInfo?.note}
                isTarget={targetVerse === v.verse || activeAudioVerse === v.verse}
              />
            );
          })}

          {/* End of Chapter Card */}
          <View
            style={[
              styles.endOfChapterCard,
              { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
            ]}
          >
            <Ionicons name="sparkles-outline" size={22} color={theme.colors.gold} />
            <Text style={[styles.endOfChapterTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              Fim de {currentBook.name} {currentChapter}
            </Text>
            <Text style={[styles.endOfChapterSub, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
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
                <Text style={[styles.nextChapterActionBtnText, { fontFamily: 'Nunito_700Bold' }]}>
                  Continuar Leitura
                </Text>
                <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
        </ScrollView>
      ) : (
        <View style={styles.emptyContainer}>
          <EmptyState
            title={`${currentBook.name} ${currentChapter} indisponível`}
            message="Conecte-se à internet para carregar este capítulo automaticamente ou baixe a tradução completa para leitura offline."
          />
          <View style={styles.emptyActionsRow}>
            <TouchableOpacity
              style={[styles.retryBtn, { backgroundColor: theme.colors.gold }]}
              onPress={() => refetch()}
              accessibilityRole="button"
              accessibilityLabel="Tentar carregar este capítulo novamente"
            >
              <Ionicons name="refresh" size={16} color="#FFFFFF" />
              <Text style={[styles.retryBtnText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                Carregar Capítulo
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.downloadAllBtn,
                { borderColor: theme.colors.gold, backgroundColor: theme.colors.surfaceMuted },
              ]}
              onPress={() => setTranslationModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Baixar tradução completa para leitura offline"
            >
              <Ionicons name="cloud-download-outline" size={16} color={theme.colors.gold} />
              <Text style={[styles.downloadAllBtnText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                Baixar Tradução Completa
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Floating Bottom Chapter Navigator Bar */}
      {!distractionFreeMode && (
        <View style={styles.bottomNavContainer} pointerEvents="box-none">
          <View
            style={[
              styles.bottomNavBar,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                shadowColor: theme.isDark ? '#000000' : '#1C1917',
              },
            ]}
          >
            <TouchableOpacity
              style={[styles.bottomNavBtn, isFirstChapter && styles.disabledNavBtn]}
              onPress={handlePrevChapter}
              disabled={isFirstChapter}
              accessibilityRole="button"
              accessibilityLabel="Capítulo anterior"
            >
              <Ionicons name="chevron-back" size={18} color={isFirstChapter ? theme.colors.textMuted : theme.colors.gold} />
              <Text
                style={[
                  styles.bottomNavBtnText,
                  {
                    color: isFirstChapter ? theme.colors.textMuted : theme.colors.text,
                    fontFamily: 'Nunito_700Bold',
                  },
                ]}
              >
                Anterior
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.bottomNavCenterBtn,
                { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
              ]}
              onPress={() => setBookModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Selecionar outro livro e capítulo"
            >
              <Ionicons name="book-outline" size={13} color={theme.colors.gold} />
              <Text
                style={[styles.bottomNavCenterText, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {currentBook.name} {currentChapter} de {currentBook.chaptersCount}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.bottomNavBtn, isLastChapter && styles.disabledNavBtn]}
              onPress={handleNextChapter}
              disabled={isLastChapter}
              accessibilityRole="button"
              accessibilityLabel="Próximo capítulo"
            >
              <Text
                style={[
                  styles.bottomNavBtnText,
                  {
                    color: isLastChapter ? theme.colors.textMuted : theme.colors.text,
                    fontFamily: 'Nunito_700Bold',
                  },
                ]}
              >
                Próximo
              </Text>
              <Ionicons name="chevron-forward" size={18} color={isLastChapter ? theme.colors.textMuted : theme.colors.gold} />
            </TouchableOpacity>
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
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
            onPress={() => setDistractionFreeMode(false)}
            accessibilityRole="button"
            accessibilityLabel="Sair do modo focado e restaurar menus"
          >
            <Ionicons name="contract-outline" size={16} color={theme.colors.gold} />
            <Text style={[styles.floatingZenText, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              {currentBook.name} {currentChapter} • Sair do Modo Focado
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
      <BookSelectorModal
        visible={bookModalVisible}
        onClose={() => setBookModalVisible(false)}
      />

      <SearchModal
        visible={searchModalVisible}
        onClose={() => setSearchModalVisible(false)}
      />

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

      <AiAssistantModal
        visible={aiModalVisible}
        onClose={() => setAiModalVisible(false)}
      />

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
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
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
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: 19,
    borderWidth: 1,
    flexShrink: 1,
  },
  selectorTitle: {
    fontSize: 15,
  },
  translationPill: {
    paddingHorizontal: 10,
    minHeight: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  translationText: {
    fontSize: 12,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  toastText: {
    fontSize: 13,
  },
  versesContainer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 90,
  },
  endOfChapterCard: {
    marginTop: 28,
    marginBottom: 20,
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  endOfChapterTitle: {
    fontSize: 18,
    textAlign: 'center',
  },
  endOfChapterSub: {
    fontSize: 13,
    textAlign: 'center',
  },
  nextChapterActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 12,
    marginTop: 8,
  },
  nextChapterActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  chapterHeader: {
    alignItems: 'center',
    marginTop: 22,
    marginBottom: 24,
    gap: 4,
  },
  testamentHeader: {
    fontSize: 11,
    letterSpacing: 2.5,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  bookNameTitle: {
    fontSize: 28,
    letterSpacing: 1.5,
    textAlign: 'center',
  },
  chapterBadgeRow: {
    marginVertical: 4,
  },
  chapterPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 14,
    borderWidth: 1,
  },
  chapterSubtitle: {
    fontSize: 12,
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  ornamentalDividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginVertical: 6,
    width: '60%',
  },
  ornamentalLine: {
    flex: 1,
    height: 1,
    opacity: 0.6,
  },
  ornamentalGlyph: {
    fontSize: 11,
    letterSpacing: 3,
    opacity: 0.85,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
  },
  metaText: {
    fontSize: 12,
  },
  bottomNavContainer: {
    position: 'absolute',
    bottom: 12,
    left: 16,
    right: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomNavBar: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 24,
    borderWidth: 1,
    elevation: 6,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
  },
  bottomNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    gap: 4,
  },
  bottomNavBtnText: {
    fontSize: 13,
  },
  disabledNavBtn: {
    opacity: 0.35,
  },
  bottomNavCenterBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    borderWidth: 1,
    flexShrink: 1,
  },
  bottomNavCenterText: {
    fontSize: 12,
  },
  floatingZenContainer: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingZenPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 24,
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  floatingZenText: {
    fontSize: 13,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    gap: 16,
  },
  emptyActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: -8,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  retryBtnText: {
    fontSize: 14,
  },
  downloadAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  downloadAllBtnText: {
    fontSize: 14,
  },
});
