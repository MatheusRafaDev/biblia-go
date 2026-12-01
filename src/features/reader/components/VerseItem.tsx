import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { VERSE_HIGHLIGHTS } from '@/src/shared/constants/theme';
import { fonts } from '@/src/shared/constants/typography';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { copyToClipboard } from '@/src/shared/utils/clipboardHelper';
import { useCurrentBook, useToggleFavorite, useUpdateFavoriteNote } from '../hooks/useBibleReader';
import { getCrossReferences } from '../data/crossReferences';
import { VerseShareCardModal } from './VerseShareCardModal';

interface VerseItemProps {
  verseNumber: number;
  text: string;
  isFavorited?: boolean;
  highlightColor?: string | null;
  note?: string | null;
  isTarget?: boolean;
}

// Map legacy/saved highlight colors to the Edição Sagrada palette (Papel & Vigília)
function resolveHighlightBg(color: string | null | undefined, isDark: boolean): string | undefined {
  if (!color) return undefined;
  const normalized = color.toUpperCase();
  const match = VERSE_HIGHLIGHTS.find((h) => h.color.toUpperCase() === normalized);
  if (match) {
    return isDark ? match.darkColor : match.color;
  }
  // Legacy color mappings
  if (normalized === '#FEF08A' || normalized === '#FFF59D') {
    return isDark ? VERSE_HIGHLIGHTS[0].darkColor : VERSE_HIGHLIGHTS[0].color;
  }
  if (normalized === '#BBF7D0' || normalized === '#A7F3D0') {
    return isDark ? VERSE_HIGHLIGHTS[1].darkColor : VERSE_HIGHLIGHTS[1].color;
  }
  if (normalized === '#BAE6FD') {
    return isDark ? VERSE_HIGHLIGHTS[2].darkColor : VERSE_HIGHLIGHTS[2].color;
  }
  if (normalized === '#FECDD3' || normalized === '#FFE0B2') {
    return isDark ? VERSE_HIGHLIGHTS[3].darkColor : VERSE_HIGHLIGHTS[3].color;
  }
  return isDark ? `${color}35` : color;
}

// Lightweight red-letter detection for well-known direct words of Jesus in the 4 Gospels (books 40–43)
function isGospelRedLetterVerse(bookId: number, text: string): boolean {
  if (bookId < 40 || bookId > 43) return false;
  return (
    /em verdade,? em verdade/i.test(text) ||
    /vinde a mim/i.test(text) ||
    /eu sou o caminho|eu sou o pão|eu sou a luz|eu sou o bom pastor|eu sou a ressurreição|eu sou a videira/i.test(text) ||
    /bem-aventurados os/i.test(text) ||
    /deixo-vos a paz/i.test(text) ||
    /pai nosso/i.test(text)
  );
}

function VerseItemComponent({
  verseNumber,
  text,
  isFavorited = false,
  highlightColor,
  note,
  isTarget = false,
}: VerseItemProps) {
  const theme = useAppTheme();
  const fontSize = useReaderStore((s) => s.fontSize);
  const fontFamilyPreference = useReaderStore((s) => s.fontFamilyPreference);
  const redLetterEnabled = useReaderStore((s) => s.redLetterEnabled);
  const currentChapter = useReaderStore((s) => s.currentChapter);
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const goToPassage = useReaderStore((s) => s.goToPassage);
  const currentBook = useCurrentBook();

  const toggleFavoriteMutation = useToggleFavorite();
  const updateNoteMutation = useUpdateFavoriteNote();
  const [showActions, setShowActions] = useState(false);
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [noteDraft, setNoteDraft] = useState(note || '');
  const [showCardModal, setShowCardModal] = useState(false);
  const [showCrossRefs, setShowCrossRefs] = useState(false);
  const [copied, setCopied] = useState(false);

  const crossRefs = getCrossReferences(currentBook.id, currentChapter, verseNumber);
  const activeColor = highlightColor || (isFavorited ? VERSE_HIGHLIGHTS[0].color : undefined);
  const resolvedHighlightBg = resolveHighlightBg(activeColor, theme.isDark);
  const useRedLetter = redLetterEnabled && isGospelRedLetterVerse(currentBook.id, text);

  const handleColorSelect = (color: string) => {
    toggleFavoriteMutation.mutate({ verse: verseNumber, color });
    setShowActions(false);
  };

  const handleToggle = () => {
    setShowActions((prev) => !prev);
    setShowNoteInput(false);
    setShowCrossRefs(false);
  };

  const handleSaveNote = () => {
    if (!isFavorited) {
      toggleFavoriteMutation.mutate({
        verse: verseNumber,
        color: activeColor || VERSE_HIGHLIGHTS[0].color,
      });
    }
    updateNoteMutation.mutate({
      bookId: currentBook.id,
      chapter: currentChapter,
      verse: verseNumber,
      note: noteDraft.trim(),
    });
    setShowNoteInput(false);
    setShowActions(false);
  };

  const handleCopy = async () => {
    const success = await copyToClipboard(
      `"${text}" — ${currentBook.name} ${currentChapter}:${verseNumber} (${currentTranslation})`
    );
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenShareCard = () => {
    setShowActions(false);
    setShowCardModal(true);
  };

  const handleCompare = () => {
    setShowActions(false);
    router.push({
      pathname: '/(tabs)/compare',
      params: {
        bookId: String(currentBook.id),
        chapter: String(currentChapter),
        verse: String(verseNumber),
      },
    });
  };

  return (
    <View style={styles.container}>
      {/* Scripture Verse Flow (Book-grade Newsreader typography + inline superscript verse number) */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityLabel={`Versículo ${verseNumber}: ${text}${note ? `. Anotação: ${note}` : ''}`}
        accessibilityHint="Toque para marcar, favoritar, anotar, compartilhar ou comparar"
        style={[
          styles.verseRow,
          resolvedHighlightBg && { backgroundColor: resolvedHighlightBg },
          isTarget && [
            styles.targetVerseRow,
            {
              borderLeftColor: theme.colors.gold,
              backgroundColor: theme.colors.goldBg,
            },
          ],
        ]}
      >
        <Text
          style={[
            styles.verseParagraph,
            {
              color: useRedLetter ? theme.colors.wine : theme.colors.text,
              fontSize,
              lineHeight: Math.round(fontSize * 1.62),
              fontFamily:
                fontFamilyPreference === 'serif' ? fonts.scriptureRegular : fonts.uiRegular,
            },
          ]}
        >
          <Text style={[styles.verseNumber, { color: theme.colors.verseNumber }]}>
            {verseNumber}
            {'  '}
          </Text>
          {text}
          {isFavorited && (
            <Text style={[styles.bookmarkGlyph, { color: theme.colors.gold }]}>{'  '}🔖</Text>
          )}
        </Text>
      </TouchableOpacity>

      {/* Saved Study Note Preview */}
      {note && (
        <View
          style={[
            styles.savedNoteCard,
            {
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.noteHeader}>
            <Ionicons name="document-text-outline" size={13} color={theme.colors.gold} />
            <Text style={[styles.noteAuthor, { color: theme.colors.gold }]}>
              Anotação de Estudo
            </Text>
          </View>
          <Text style={[styles.noteContent, { color: theme.colors.text }]}>{note}</Text>
        </View>
      )}

      {/* Contextual Verse Action Strip */}
      {showActions && (
        <View
          style={[
            styles.actionsBar,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              shadowColor: '#1C1917',
            },
          ]}
        >
          <View style={styles.actionsTopRow}>
            {/* 4 Edição Sagrada Marker Swatches */}
            <View style={styles.colorsRow}>
              {VERSE_HIGHLIGHTS.map((opt) => {
                const isSelected = activeColor?.toUpperCase() === opt.color.toUpperCase();
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: opt.color,
                        borderColor: isSelected ? theme.colors.gold : theme.colors.border,
                      },
                      isSelected && styles.colorDotActive,
                    ]}
                    onPress={() => handleColorSelect(opt.color)}
                    accessibilityRole="button"
                    accessibilityLabel={`Destacar em ${opt.label}`}
                  />
                );
              })}

              {isFavorited && (
                <TouchableOpacity
                  style={styles.actionIconBtn}
                  onPress={() => handleColorSelect('')}
                  accessibilityRole="button"
                  accessibilityLabel="Remover marcador e favorito"
                >
                  <Ionicons name="trash-outline" size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Quick Contextual Actions */}
            <View style={styles.actionsIconsGroup}>
              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={() => setShowNoteInput((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Anotar no versículo"
              >
                <Ionicons name="create-outline" size={20} color={theme.colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={handleCopy}
                accessibilityRole="button"
                accessibilityLabel="Copiar versículo"
              >
                <Ionicons
                  name={copied ? 'checkmark-circle' : 'copy-outline'}
                  size={20}
                  color={copied ? theme.colors.cardPastelGreenText : theme.colors.text}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={handleOpenShareCard}
                accessibilityRole="button"
                accessibilityLabel="Compartilhar versículo"
              >
                <Ionicons name="share-outline" size={20} color={theme.colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={handleCompare}
                accessibilityRole="button"
                accessibilityLabel="Comparar versões deste versículo"
              >
                <Ionicons name="git-compare-outline" size={20} color={theme.colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={() => setShowActions(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar barra contextual"
              >
                <Ionicons name="close" size={20} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {copied && (
            <View style={[styles.copyToast, { backgroundColor: theme.colors.cardPastelGreen }]}>
              <Ionicons name="checkmark-circle" size={14} color={theme.colors.cardPastelGreenText} />
              <Text style={[styles.copyToastText, { color: theme.colors.cardPastelGreenText }]}>
                Versículo copiado!
              </Text>
            </View>
          )}

          {/* Cross References */}
          {crossRefs.length > 0 && (
            <View style={styles.crossRefSection}>
              <TouchableOpacity
                style={[
                  styles.crossRefToggleBtn,
                  { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                ]}
                onPress={() => setShowCrossRefs(!showCrossRefs)}
                accessibilityRole="button"
                accessibilityLabel="Alternar referências cruzadas"
              >
                <View style={styles.crossRefToggleLeft}>
                  <Ionicons name="link-outline" size={14} color={theme.colors.gold} />
                  <Text style={[styles.crossRefToggleText, { color: theme.colors.gold }]}>
                    Referências Cruzadas ({crossRefs.length})
                  </Text>
                </View>
                <Ionicons
                  name={showCrossRefs ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={theme.colors.gold}
                />
              </TouchableOpacity>

              {showCrossRefs && (
                <View style={styles.crossRefList}>
                  {crossRefs.map((ref, idx) => (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.crossRefItem,
                        { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                      ]}
                      onPress={() => {
                        setShowActions(false);
                        goToPassage(ref.targetBookId, ref.targetChapter, ref.targetVerse);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Ir para ${ref.targetBookName} ${ref.targetChapter}:${ref.targetVerse}`}
                    >
                      <View style={styles.crossRefItemHeader}>
                        <Text style={[styles.crossRefCitation, { color: theme.colors.gold }]}>
                          {ref.targetBookName} {ref.targetChapter}:{ref.targetVerse}
                        </Text>
                        {ref.theme && (
                          <View style={[styles.crossRefThemeBadge, { backgroundColor: theme.colors.goldBg }]}>
                            <Text style={[styles.crossRefThemeText, { color: theme.colors.goldText }]}>
                              {ref.theme}
                            </Text>
                          </View>
                        )}
                      </View>
                      {ref.previewText && (
                        <Text
                          style={[styles.crossRefPreview, { color: theme.colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {`“${ref.previewText}”`}
                        </Text>
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
          )}

          {/* Inline Note Editor */}
          {showNoteInput && (
            <View style={styles.noteInputContainer}>
              <TextInput
                style={[
                  styles.noteTextInput,
                  {
                    color: theme.colors.text,
                    backgroundColor: theme.colors.surfaceMuted,
                    borderColor: theme.colors.border,
                  },
                ]}
                placeholder="Escreva sua reflexão ou nota de estudo..."
                placeholderTextColor={theme.colors.textMuted}
                multiline
                value={noteDraft}
                onChangeText={setNoteDraft}
              />
              <View style={styles.noteActionsRow}>
                <TouchableOpacity
                  style={[styles.saveNoteBtn, { backgroundColor: theme.colors.gold }]}
                  onPress={handleSaveNote}
                  accessibilityRole="button"
                >
                  <Ionicons name="checkmark" size={16} color={theme.colors.onGold} />
                  <Text style={[styles.saveNoteText, { color: theme.colors.onGold }]}>
                    Salvar Nota
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.cancelNoteBtn, { borderColor: theme.colors.border }]}
                  onPress={() => setShowNoteInput(false)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.cancelNoteText, { color: theme.colors.textMuted }]}>
                    Cancelar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {showCardModal && (
        <VerseShareCardModal
          visible={showCardModal}
          bookName={currentBook.name}
          chapter={currentChapter}
          verse={verseNumber}
          text={text}
          translation={currentTranslation}
          onClose={() => setShowCardModal(false)}
        />
      )}
    </View>
  );
}

export const VerseItem = React.memo(VerseItemComponent);

const styles = StyleSheet.create({
  container: {
    marginVertical: 2,
  },
  verseRow: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    marginHorizontal: -8,
    borderRadius: 8,
  },
  targetVerseRow: {
    borderLeftWidth: 3,
    paddingLeft: 10,
  },
  verseParagraph: {
    flexShrink: 1,
  },
  verseNumber: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11,
  },
  bookmarkGlyph: {
    fontSize: 13,
  },
  savedNoteCard: {
    marginTop: 6,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 4,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  noteAuthor: {
    fontFamily: fonts.uiBold,
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  noteContent: {
    fontFamily: fonts.uiRegular,
    fontSize: 13,
    lineHeight: 19,
  },
  actionsBar: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 6,
    gap: 10,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 4,
  },
  actionsTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  colorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  colorDotActive: {
    borderWidth: 2.5,
    transform: [{ scale: 1.1 }],
  },
  actionsIconsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  actionIconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
  },
  noteInputContainer: {
    gap: 8,
  },
  noteTextInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    height: 72,
    fontSize: 14,
    fontFamily: fonts.uiRegular,
    textAlignVertical: 'top',
  },
  noteActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  saveNoteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 40,
    borderRadius: 20,
    gap: 6,
  },
  saveNoteText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 13,
  },
  cancelNoteBtn: {
    paddingHorizontal: 14,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelNoteText: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 13,
  },
  copyToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  copyToastText: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
  crossRefSection: {
    gap: 6,
  },
  crossRefToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    minHeight: 40,
    borderRadius: 10,
    borderWidth: 1,
  },
  crossRefToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  crossRefToggleText: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
  crossRefList: {
    gap: 6,
  },
  crossRefItem: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 4,
  },
  crossRefItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  crossRefCitation: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
  crossRefThemeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  crossRefThemeText: {
    fontFamily: fonts.uiBold,
    fontSize: 11,
  },
  crossRefPreview: {
    fontFamily: fonts.scriptureRegular,
    fontSize: 14,
    lineHeight: 20,
  },
});
