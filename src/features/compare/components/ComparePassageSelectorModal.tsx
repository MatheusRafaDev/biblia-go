import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { useDatabase } from '@/src/shared/db/client';
import { CANONICAL_BOOKS, BibleBook, BOOKS_BY_ID } from '@/src/shared/constants/books';
import { parsePassageReference } from '@/src/shared/utils/passageParser';
import { fetchChapterVerseCount } from '../utils/compareChapterHelper';

interface ComparePassageSelectorModalProps {
  visible: boolean;
  initialBookId: number;
  initialChapter: number;
  initialVerse: number;
  onClose: () => void;
  onSelect: (bookId: number, chapter: number, verse: number) => void;
}

export function ComparePassageSelectorModal({
  visible,
  initialBookId,
  initialChapter,
  initialVerse,
  onClose,
  onSelect,
}: ComparePassageSelectorModalProps) {
  const theme = useAppTheme();
  const { bibleRepository } = useDatabase();

  const [step, setStep] = useState<'book' | 'chapter' | 'verse'>('book');
  const [selectedBook, setSelectedBook] = useState<BibleBook>(
    BOOKS_BY_ID.get(initialBookId) ?? BOOKS_BY_ID.get(1)!
  );
  const [selectedChapter, setSelectedChapter] = useState(initialChapter);
  const [activeTestament, setActiveTestament] = useState<'OT' | 'NT'>(
    (BOOKS_BY_ID.get(initialBookId) ?? BOOKS_BY_ID.get(1)!).testament
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [verseCount, setVerseCount] = useState<number>(60);
  const [prevOpenKey, setPrevOpenKey] = useState<string | null>(
    visible ? `${initialBookId}-${initialChapter}` : null
  );
  const openKey = visible ? `${initialBookId}-${initialChapter}` : null;

  if (openKey !== prevOpenKey) {
    setPrevOpenKey(openKey);
    if (visible) {
      const book = BOOKS_BY_ID.get(initialBookId) ?? BOOKS_BY_ID.get(1)!;
      setSelectedBook(book);
      setSelectedChapter(Math.min(Math.max(1, initialChapter), book.chaptersCount));
      setActiveTestament(book.testament);
      setSearchQuery('');
      setStep('book');
    }
  }

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const fallback = selectedBook.id === 19 && selectedChapter === 119 ? 176 : 60;

    void fetchChapterVerseCount(bibleRepository, selectedBook.id, selectedChapter).then((count) => {
      if (active) {
        setVerseCount(count ?? fallback);
      }
    });

    return () => {
      active = false;
    };
  }, [visible, bibleRepository, selectedBook.id, selectedChapter]);

  const directPassageMatch = useMemo(() => {
    return parsePassageReference(searchQuery);
  }, [searchQuery]);

  const handleQuickJump = () => {
    if (!directPassageMatch) return;
    onSelect(directPassageMatch.book.id, directPassageMatch.chapter, directPassageMatch.verse ?? 1);
    setStep('book');
    onClose();
  };

  const filteredBooks = CANONICAL_BOOKS.filter((b) => {
    if (searchQuery.trim().length > 0) {
      return (
        b.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        b.abbrev.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return b.testament === activeTestament;
  });

  const handleSelectBook = (book: BibleBook) => {
    setSelectedBook(book);
    setSelectedChapter(1);
    setStep('chapter');
  };

  const handleSelectChapter = (ch: number) => {
    setSelectedChapter(ch);
    setStep('verse');
  };

  const handleSelectVerse = (v: number) => {
    onSelect(selectedBook.id, selectedChapter, v);
    setStep('book');
    onClose();
  };

  const handleClose = () => {
    setStep('book');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={handleClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          {step !== 'book' ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setStep(step === 'verse' ? 'chapter' : 'book')}
              accessibilityRole="button"
              accessibilityLabel="Voltar etapa"
            >
              <Ionicons name="arrow-back" size={24} color={theme.colors.text} />
              <Text
                style={[styles.backText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {step === 'verse' ? `${selectedBook.name} ${selectedChapter}` : 'Livros'}
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              Selecionar Passagem
            </Text>
          )}

          <TouchableOpacity
            style={styles.closeButton}
            onPress={handleClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar seleção"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {/* Step: Select Book */}
        {step === 'book' && (
          <View style={styles.content}>
            <View style={[styles.searchBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Ionicons name="search" size={20} color={theme.colors.textMuted} style={styles.searchIcon} />
              <TextInput
                placeholder="Buscar livro por nome ou sigla..."
                placeholderTextColor={theme.colors.textMuted}
                value={searchQuery}
                onChangeText={setSearchQuery}
                style={[styles.searchInput, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}
              />
            </View>

            {/* Quick Passage Jump Banner */}
            {directPassageMatch && (
              <TouchableOpacity
                style={[
                  styles.quickJumpBanner,
                  {
                    backgroundColor: theme.colors.surfaceMuted,
                    borderColor: theme.colors.gold,
                  },
                ]}
                onPress={handleQuickJump}
                accessibilityRole="button"
                accessibilityLabel={`Comparar diretamente ${directPassageMatch.book.name} ${directPassageMatch.chapter}:${directPassageMatch.verse ?? 1}`}
              >
                <View style={styles.quickJumpLeft}>
                  <Ionicons name="flash" size={18} color={theme.colors.gold} />
                  <View>
                    <Text style={[styles.quickJumpTitle, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                      Comparar: {directPassageMatch.book.name} {directPassageMatch.chapter}
                      {directPassageMatch.verse ? `:${directPassageMatch.verse}` : ''}
                    </Text>
                    <Text style={[styles.quickJumpSub, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
                      Toque para abrir este versículo diretamente
                    </Text>
                  </View>
                </View>
                <Ionicons name="arrow-forward" size={18} color={theme.colors.gold} />
              </TouchableOpacity>
            )}

            {searchQuery.trim().length === 0 && (
              <View style={[styles.tabBar, { backgroundColor: theme.colors.surfaceMuted }]}>
                <TouchableOpacity
                  style={[
                    styles.tabItem,
                    activeTestament === 'OT' && [styles.tabItemActive, { backgroundColor: theme.colors.surface }],
                  ]}
                  onPress={() => setActiveTestament('OT')}
                  accessibilityRole="tab"
                >
                  <Text
                    style={[
                      styles.tabText,
                      {
                        color: activeTestament === 'OT' ? theme.colors.gold : theme.colors.textMuted,
                        fontFamily: activeTestament === 'OT' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                      },
                    ]}
                  >
                    Antigo Testamento (39)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.tabItem,
                    activeTestament === 'NT' && [styles.tabItemActive, { backgroundColor: theme.colors.surface }],
                  ]}
                  onPress={() => setActiveTestament('NT')}
                  accessibilityRole="tab"
                >
                  <Text
                    style={[
                      styles.tabText,
                      {
                        color: activeTestament === 'NT' ? theme.colors.gold : theme.colors.textMuted,
                        fontFamily: activeTestament === 'NT' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                      },
                    ]}
                  >
                    Novo Testamento (27)
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            <ScrollView contentContainerStyle={styles.booksGrid}>
              {filteredBooks.map((b) => (
                <TouchableOpacity
                  key={b.id}
                  style={[
                    styles.bookCard,
                    {
                      backgroundColor: b.id === selectedBook.id ? theme.colors.surfaceMuted : theme.colors.surface,
                      borderColor: b.id === selectedBook.id ? theme.colors.gold : theme.colors.border,
                    },
                  ]}
                  onPress={() => handleSelectBook(b)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.bookName, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                    {b.name}
                  </Text>
                  <Text style={[styles.chaptersInfo, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
                    {b.chaptersCount} caps
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Step: Select Chapter */}
        {step === 'chapter' && (
          <View style={styles.content}>
            <View style={styles.badgeInfo}>
              <Text style={[styles.badgeTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                {selectedBook.name} — Selecione o Capítulo
              </Text>
            </View>
            <ScrollView contentContainerStyle={styles.numberGrid}>
              {Array.from({ length: selectedBook.chaptersCount }, (_, i) => i + 1).map((ch) => (
                <TouchableOpacity
                  key={ch}
                  style={[
                    styles.numberBox,
                    {
                      backgroundColor: ch === selectedChapter ? theme.colors.gold : theme.colors.surface,
                      borderColor: ch === selectedChapter ? theme.colors.gold : theme.colors.border,
                    },
                  ]}
                  onPress={() => handleSelectChapter(ch)}
                  accessibilityRole="button"
                  accessibilityLabel={`Capítulo ${ch}`}
                >
                  <Text
                    style={[
                      styles.numberText,
                      {
                        color: ch === selectedChapter ? theme.colors.onGold : theme.colors.text,
                        fontFamily: 'Nunito_700Bold',
                      },
                    ]}
                  >
                    {ch}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Step: Select Verse */}
        {step === 'verse' && (
          <View style={styles.content}>
            <View style={styles.badgeInfo}>
              <Text style={[styles.badgeTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                {selectedBook.name} {selectedChapter} — Selecione o Versículo
              </Text>
            </View>
            <ScrollView contentContainerStyle={styles.numberGrid}>
              {Array.from({ length: verseCount }, (_, i) => i + 1).map((v) => {
                const isInitialVerse =
                  selectedBook.id === initialBookId &&
                  selectedChapter === initialChapter &&
                  v === initialVerse;
                return (
                  <TouchableOpacity
                    key={v}
                    style={[
                      styles.numberBox,
                      {
                        backgroundColor: isInitialVerse ? theme.colors.gold : theme.colors.surface,
                        borderColor: isInitialVerse ? theme.colors.gold : theme.colors.border,
                      },
                    ]}
                    onPress={() => handleSelectVerse(v)}
                    accessibilityRole="button"
                    accessibilityLabel={`Versículo ${v}`}
                  >
                    <Text
                      style={[
                        styles.numberText,
                        {
                          color: isInitialVerse ? theme.colors.onGold : theme.colors.text,
                          fontFamily: 'Nunito_700Bold',
                        },
                      ]}
                    >
                      {v}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 18,
    flex: 1,
    marginRight: 8,
  },
  backButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 44,
    marginRight: 8,
  },
  backText: {
    fontSize: 16,
    flexShrink: 1,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    padding: 16,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 12,
    minHeight: 48,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  quickJumpBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    marginBottom: 12,
  },
  quickJumpLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  quickJumpTitle: {
    fontSize: 14,
  },
  quickJumpSub: {
    fontSize: 12,
  },
  tabBar: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
    marginBottom: 12,
  },
  tabItem: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  tabItemActive: {
    elevation: 2,
  },
  tabText: {
    fontSize: 13,
  },
  booksGrid: {
    paddingBottom: 24,
    gap: 8,
  },
  bookCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  bookName: {
    fontSize: 16,
  },
  chaptersInfo: {
    fontSize: 13,
  },
  badgeInfo: {
    alignItems: 'center',
    marginBottom: 16,
  },
  badgeTitle: {
    fontSize: 18,
    textAlign: 'center',
  },
  numberGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
    paddingBottom: 32,
  },
  numberBox: {
    width: 54,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontSize: 17,
  },
});

