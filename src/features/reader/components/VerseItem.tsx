import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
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

const HIGHLIGHT_OPTIONS = [
  { label: 'Ouro', color: '#FEF08A' },
  { label: 'Oliva', color: '#BBF7D0' },
  { label: 'Celeste', color: '#BAE6FD' },
  { label: 'Coral', color: '#FECDD3' },
];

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
  const activeColor = highlightColor || (isFavorited ? '#FEF08A' : undefined);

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
        color: activeColor || '#FEF08A',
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
      {/* Verse Text Row */}
      <TouchableOpacity
        activeOpacity={0.65}
        onPress={handleToggle}
        accessibilityRole="button"
        accessibilityLabel={`Versículo ${verseNumber}: ${text}${note ? `. Anotação: ${note}` : ''}`}
        accessibilityHint="Toque para destacar, anotar, copiar ou comparar"
        style={[
          styles.verseRow,
          activeColor && !theme.isDark && { backgroundColor: activeColor + '85' },
          activeColor && theme.isDark && { backgroundColor: activeColor + '30' },
          isTarget && [
            styles.targetVerseRow,
            {
              borderLeftColor: theme.colors.gold,
              backgroundColor: theme.isDark ? '#262116' : '#FAF4E8',
            },
          ],
        ]}
      >
        {/* Subtle, Dignified Verse Number */}
        <Text
          style={[
            styles.verseNumber,
            {
              color: verseNumber === 1 ? theme.colors.gold : theme.colors.verseNumber,
              fontSize: verseNumber === 1 ? Math.max(12, fontSize - 2) : Math.max(11, fontSize - 4),
              fontFamily: 'Nunito_800ExtraBold',
            },
          ]}
        >
          {verseNumber}{' '}
        </Text>

        {/* Note indicator dot if exists */}
        {note && (
          <Ionicons name="bookmark" size={12} color={theme.colors.gold} style={styles.noteIndicator} />
        )}

        {/* Scripture Text */}
        <Text
          style={[
            styles.verseText,
            {
              color: theme.colors.text,
              fontSize,
              lineHeight: Math.round(fontSize * 1.78),
              fontFamily:
                fontFamilyPreference === 'serif'
                  ? Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' })
                  : 'Nunito_400Regular',
            },
          ]}
        >
          {text}
        </Text>
      </TouchableOpacity>

      {/* Note Preview if exists */}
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
            <Text style={[styles.noteAuthor, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
              Anotação de Estudo
            </Text>
          </View>
          <Text style={[styles.noteContent, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}>
            {note}
          </Text>
        </View>
      )}

      {/* Refined, Quiet Quick Action Strip (only shown on tap) */}
      {showActions && (
        <View
          style={[
            styles.actionsBar,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              shadowColor: theme.isDark ? '#000000' : '#1C1917',
            },
          ]}
        >
          <View style={styles.actionsTopRow}>
            {/* Highlighter Color Dots */}
            <View style={styles.colorsRow}>
              {HIGHLIGHT_OPTIONS.map((opt) => (
                <TouchableOpacity
                  key={opt.color}
                  style={[
                    styles.colorDot,
                    { backgroundColor: opt.color },
                    activeColor === opt.color && [styles.colorDotActive, { borderColor: theme.colors.gold }],
                  ]}
                  onPress={() => handleColorSelect(opt.color)}
                  accessibilityRole="button"
                  accessibilityLabel={`Destacar em ${opt.label}`}
                />
              ))}

              {activeColor && (
                <TouchableOpacity
                  style={styles.actionIconBtn}
                  onPress={() => handleColorSelect('')}
                  accessibilityRole="button"
                  accessibilityLabel="Remover destaque"
                >
                  <Ionicons name="close-circle-outline" size={20} color={theme.colors.textMuted} />
                </TouchableOpacity>
              )}
            </View>

            {/* Quick Action Icons */}
            <View style={styles.actionsIconsGroup}>
              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={() => setShowNoteInput((prev) => !prev)}
                accessibilityRole="button"
                accessibilityLabel="Anotar no versículo"
              >
                <Ionicons name="create-outline" size={18} color={theme.colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={handleCopy}
                accessibilityRole="button"
                accessibilityLabel="Copiar versículo para a área de transferência"
              >
                <Ionicons
                  name={copied ? 'checkmark-circle' : 'copy-outline'}
                  size={18}
                  color={copied ? '#15803D' : theme.colors.text}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={handleOpenShareCard}
                accessibilityRole="button"
                accessibilityLabel="Compartilhar ou criar cartão visual"
              >
                <Ionicons name="share-social-outline" size={18} color={theme.colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={handleCompare}
                accessibilityRole="button"
                accessibilityLabel="Comparar traduções"
              >
                <Ionicons name="git-compare-outline" size={18} color={theme.colors.text} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionIconBtn}
                onPress={() => setShowActions(false)}
                accessibilityRole="button"
                accessibilityLabel="Fechar ações"
              >
                <Ionicons name="close" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Copy Feedback Toast */}
          {copied && (
            <View style={[styles.copyToast, { backgroundColor: theme.colors.cardPastelGreen }]}>
              <Ionicons name="checkmark-circle" size={14} color="#15803D" />
              <Text style={[styles.copyToastText, { color: '#15803D', fontFamily: 'Nunito_700Bold' }]}>
                Versículo copiado para a área de transferência!
              </Text>
            </View>
          )}

          {/* Cross References Accordion */}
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
                  <Text style={[styles.crossRefToggleText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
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
                        <Text
                          style={[
                            styles.crossRefCitation,
                            { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' },
                          ]}
                        >
                          {ref.targetBookName} {ref.targetChapter}:{ref.targetVerse}
                        </Text>
                        {ref.theme && (
                          <View style={[styles.crossRefThemeBadge, { backgroundColor: theme.colors.cardPastelYellow }]}>
                            <Text
                              style={[
                                styles.crossRefThemeText,
                                { color: theme.colors.gold, fontFamily: 'Nunito_600SemiBold' },
                              ]}
                            >
                              {ref.theme}
                            </Text>
                          </View>
                        )}
                      </View>
                      {ref.previewText && (
                        <Text
                          style={[
                            styles.crossRefPreview,
                            { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' },
                          ]}
                          numberOfLines={2}
                        >
                          &ldquo;{ref.previewText}&rdquo;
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
                    fontFamily: 'Nunito_400Regular',
                  },
                ]}
                placeholder="Escreva sua reflexão ou nota teológica..."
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
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  <Text style={[styles.saveNoteText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                    Salvar Nota
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.cancelNoteBtn, { borderColor: theme.colors.border }]}
                  onPress={() => setShowNoteInput(false)}
                  accessibilityRole="button"
                >
                  <Text style={[styles.cancelNoteText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                    Cancelar
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}

      {/* Visual Verse Share Card Modal */}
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
    marginVertical: 1.5,
  },
  verseRow: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
  },
  targetVerseRow: {
    borderLeftWidth: 3.5,
    paddingLeft: 8,
  },
  verseNumber: {
    marginRight: 4,
    lineHeight: 22,
  },
  noteIndicator: {
    marginRight: 4,
  },
  verseText: {
    flexShrink: 1,
  },
  savedNoteCard: {
    marginTop: 4,
    marginHorizontal: 12,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  noteAuthor: {
    fontSize: 11,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  noteContent: {
    fontSize: 13,
    lineHeight: 18,
  },
  actionsBar: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 4,
    marginHorizontal: 6,
    gap: 8,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 3,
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
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorDotActive: {
    transform: [{ scale: 1.15 }],
  },
  actionsIconsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionIconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  noteInputContainer: {
    marginTop: 6,
    gap: 8,
  },
  noteTextInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    height: 64,
    fontSize: 13,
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
    minHeight: 34,
    borderRadius: 8,
    gap: 6,
  },
  saveNoteText: {
    fontSize: 12,
  },
  cancelNoteBtn: {
    paddingHorizontal: 12,
    minHeight: 34,
    borderWidth: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelNoteText: {
    fontSize: 12,
  },
  copyToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  copyToastText: {
    fontSize: 12,
  },
  crossRefSection: {
    marginTop: 4,
    gap: 6,
  },
  crossRefToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
  crossRefToggleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  crossRefToggleText: {
    fontSize: 12,
  },
  crossRefList: {
    gap: 6,
    marginTop: 2,
  },
  crossRefItem: {
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 4,
  },
  crossRefItemHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },
  crossRefCitation: {
    fontSize: 13,
  },
  crossRefThemeBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  crossRefThemeText: {
    fontSize: 11,
  },
  crossRefPreview: {
    fontSize: 12,
    lineHeight: 17,
  },
});
