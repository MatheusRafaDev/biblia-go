import React, { useState } from 'react';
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
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import {
  HIGHLIGHT_COLOR_FAMILIES,
  matchesHighlightFamily,
} from '@/src/shared/constants/theme';
import { BOOKS_BY_ID } from '@/src/shared/constants/books';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import {
  useAllFavorites,
  useUpdateFavoriteNote,
  useUpdateFavoriteTags,
} from '../hooks/useBibleReader';
import {
  PRESET_STUDY_TAGS,
  parseFavoriteTags,
} from '@/src/shared/db/repositories/favoritesRepository';
import { DbFavorite } from '@/src/shared/db/types';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';

interface FavoritesModalProps {
  visible: boolean;
  onClose: () => void;
}

export function FavoritesModal({ visible, onClose }: FavoritesModalProps) {
  const theme = useAppTheme();
  const goToPassage = useReaderStore((s) => s.goToPassage);
  const { data: favorites } = useAllFavorites();
  const updateNoteMutation = useUpdateFavoriteNote();
  const updateTagsMutation = useUpdateFavoriteTags();

  const [activeColorFilter, setActiveColorFilter] = useState<string>('todos');
  const [activeTagFilter, setActiveTagFilter] = useState<string>('todas');
  const [editingFavId, setEditingFavId] = useState<number | null>(null);
  const [noteText, setNoteText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const filtered = favorites?.filter((f) => {
    const matchesColor =
      activeColorFilter === 'todos' || matchesHighlightFamily(f.highlight_color, activeColorFilter);
    if (!matchesColor) return false;
    const favTags = parseFavoriteTags(f.tags);
    const matchesTag = activeTagFilter === 'todas' || favTags.includes(activeTagFilter);
    if (!matchesTag) return false;
    if (searchQuery.trim().length === 0) return true;
    const book = BOOKS_BY_ID.get(f.book_id);
    const bookName = book?.name.toLowerCase() ?? '';
    const fullRef = `${bookName} ${f.chapter}:${f.verse}`;
    const note = f.note?.toLowerCase() ?? '';
    const tagsStr = favTags.join(' ').toLowerCase();
    const q = searchQuery.toLowerCase().trim();
    return note.includes(q) || bookName.includes(q) || fullRef.includes(q) || tagsStr.includes(q);
  });

  const handleToggleItemTag = (item: DbFavorite, tag: string) => {
    const current = parseFavoriteTags(item.tags);
    const next = current.includes(tag) ? current.filter((t) => t !== tag) : [...current, tag];
    updateTagsMutation.mutate({
      translationId: item.translation_id,
      bookId: item.book_id,
      chapter: item.chapter,
      verse: item.verse,
      tags: next,
    });
  };

  const handleExportNotes = async () => {
    if (!favorites || favorites.length === 0) return;
    const lines = ['# Minhas Anotações de Estudo - Bíblia Go', ''];
    for (const fav of favorites) {
      const book = BOOKS_BY_ID.get(fav.book_id);
      const ref = `${book?.name ?? 'Livro'} ${fav.chapter}:${fav.verse}`;
      const favTags = parseFavoriteTags(fav.tags);
      lines.push(`## ${ref} (${fav.translation_id})`);
      if (favTags.length > 0) {
        lines.push(`Tags: ${favTags.map((t) => `#${t}`).join(' ')}`);
      }
      if (fav.note) {
        lines.push(`> 📝 ${fav.note}`);
      }
      lines.push('');
    }
    const output = lines.join('\n');
    await copyOrShareText(output, 'Minhas Anotações de Estudo - Bíblia Go');
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleOpenPassage = (item: DbFavorite) => {
    goToPassage(item.book_id, item.chapter, item.verse);
    onClose();
    router.navigate('/(tabs)/bible');
  };

  const handleStartEditNote = (item: DbFavorite) => {
    setEditingFavId(item.id);
    setNoteText(item.note ?? '');
  };

  const handleSaveNote = (item: DbFavorite) => {
    updateNoteMutation.mutate({
      translationId: item.translation_id,
      bookId: item.book_id,
      chapter: item.chapter,
      verse: item.verse,
      note: noteText,
    });
    setEditingFavId(null);
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <Text
            style={[styles.title, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            Versículos Destacados ({filtered?.length ?? 0})
          </Text>
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.exportBtn, { backgroundColor: theme.colors.cardPastelYellow, borderColor: theme.colors.border }]}
              onPress={handleExportNotes}
              accessibilityRole="button"
              accessibilityLabel="Exportar todas as anotações em Markdown"
            >
              <Ionicons name="share-outline" size={15} color={theme.colors.gold} />
              <Text style={[styles.exportBtnText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                Exportar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityRole="button"
              accessibilityLabel="Fechar favoritos"
            >
              <Ionicons name="close" size={26} color={theme.colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Copy Feedback */}
        {copied && (
          <View
            style={[
              styles.copyToast,
              { backgroundColor: theme.colors.cardPastelGreen, borderColor: theme.colors.border },
            ]}
          >
            <Ionicons name="checkmark-circle" size={16} color={theme.colors.cardPastelGreenText} />
            <Text style={[styles.copyToastText, { color: theme.colors.cardPastelGreenText, fontFamily: 'Nunito_700Bold' }]}>
              Anotações exportadas em Markdown para a área de transferência!
            </Text>
          </View>
        )}

        {/* Color Filters */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[
              styles.filterChip,
              {
                backgroundColor: activeColorFilter === 'todos' ? theme.colors.gold : theme.colors.surface,
                borderColor: activeColorFilter === 'todos' ? theme.colors.gold : theme.colors.border,
              },
            ]}
            onPress={() => setActiveColorFilter('todos')}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.filterChipText,
                {
                  color: activeColorFilter === 'todos' ? theme.colors.onGold : theme.colors.text,
                  fontFamily: 'Nunito_700Bold',
                },
              ]}
            >
              Todos
            </Text>
          </TouchableOpacity>

          {HIGHLIGHT_COLOR_FAMILIES.map((c) => (
            <TouchableOpacity
              key={c.id}
              style={[
                styles.filterColorDot,
                { backgroundColor: c.color, borderColor: theme.colors.border },
                activeColorFilter === c.id && [styles.filterColorDotActive, { borderColor: theme.colors.gold }],
              ]}
              onPress={() => setActiveColorFilter(activeColorFilter === c.id ? 'todos' : c.id)}
              accessibilityRole="button"
              accessibilityLabel={`Filtrar cor ${c.label}`}
            />
          ))}
        </View>

        {/* Study Tags Filter Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tagFilterRow}
        >
          {(['todas', ...PRESET_STUDY_TAGS] as const).map((tag) => {
            const active = activeTagFilter === tag;
            return (
              <TouchableOpacity
                key={tag}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? theme.colors.gold : theme.colors.surface,
                    borderColor: active ? theme.colors.gold : theme.colors.border,
                  },
                ]}
                onPress={() => setActiveTagFilter(tag)}
                accessibilityRole="button"
              >
                <Text
                  style={[
                    styles.filterChipText,
                    {
                      color: active ? theme.colors.onGold : theme.colors.textSecondary,
                      fontFamily: 'Nunito_700Bold',
                    },
                  ]}
                >
                  {tag === 'todas' ? 'Todas as tags' : `#${tag}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Search Input Box */}
        <View style={[styles.searchBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
          <Ionicons name="search" size={18} color={theme.colors.textMuted} style={styles.searchIcon} />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Buscar por anotação ou livro..."
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.searchInput, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}
            clearButtonMode="while-editing"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')} accessibilityLabel="Limpar busca">
              <Ionicons name="close-circle" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {/* List */}
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          {filtered && filtered.length > 0 ? (
            filtered.map((item) => {
              const book = BOOKS_BY_ID.get(item.book_id);
              const isEditing = editingFavId === item.id;

              return (
                <View
                  key={item.id}
                  style={[
                    styles.favCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                      borderLeftColor: item.highlight_color ?? theme.colors.gold,
                      borderLeftWidth: 6,
                    },
                  ]}
                >
                  <TouchableOpacity onPress={() => handleOpenPassage(item)} style={styles.cardHeader}>
                    <Text style={[styles.cardRef, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                      {book?.name ?? 'Livro'} {item.chapter}:{item.verse}
                    </Text>
                    <Ionicons name="arrow-forward" size={16} color={theme.colors.textMuted} />
                  </TouchableOpacity>

                  {/* Study Tags */}
                  <View style={styles.cardTagsRow}>
                    {PRESET_STUDY_TAGS.map((tag) => {
                      const hasTag = parseFavoriteTags(item.tags).includes(tag);
                      return (
                        <TouchableOpacity
                          key={tag}
                          style={[
                            styles.cardTagPill,
                            {
                              backgroundColor: hasTag ? theme.colors.goldBg : theme.colors.surfaceMuted,
                              borderColor: hasTag ? theme.colors.gold : theme.colors.border,
                            },
                          ]}
                          onPress={() => handleToggleItemTag(item, tag)}
                          accessibilityRole="button"
                        >
                          <Text
                            style={[
                              styles.cardTagText,
                              {
                                color: hasTag ? theme.colors.goldText : theme.colors.textMuted,
                                fontFamily: 'Nunito_700Bold',
                              },
                            ]}
                          >
                            #{tag}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  {/* Note preview or editor */}
                  {isEditing ? (
                    <View style={styles.editNoteContainer}>
                      <TextInput
                        value={noteText}
                        onChangeText={setNoteText}
                        placeholder="Escreva sua anotação ou reflexão de estudo..."
                        placeholderTextColor={theme.colors.textMuted}
                        style={[styles.noteInput, { color: theme.colors.text, borderColor: theme.colors.border }]}
                        multiline
                      />
                      <View style={styles.noteEditActions}>
                        <TouchableOpacity
                          style={[styles.noteBtn, { backgroundColor: theme.colors.surfaceMuted }]}
                          onPress={() => setEditingFavId(null)}
                        >
                          <Text style={[styles.noteBtnText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                            Cancelar
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={[styles.noteBtn, { backgroundColor: theme.colors.gold }]}
                          onPress={() => handleSaveNote(item)}
                        >
                          <Text style={[styles.noteBtnText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                            Salvar Anotação
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : item.note ? (
                    <TouchableOpacity onPress={() => handleStartEditNote(item)} style={styles.notePreviewBox}>
                      <Ionicons name="document-text-outline" size={16} color={theme.colors.primary} />
                      <Text style={[styles.notePreviewText, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}>
                        {item.note}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity onPress={() => handleStartEditNote(item)} style={styles.addNoteBtn}>
                      <Ionicons name="add" size={16} color={theme.colors.textMuted} />
                      <Text style={[styles.addNoteText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                        Adicionar anotação de estudo...
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              );
            })
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="bookmark-outline" size={48} color={theme.colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Nenhum versículo destacado
              </Text>
              <Text style={[styles.emptySub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                No leitor bíblico, toque sobre qualquer versículo para marcá-lo com cores ou adicionar reflexões.
              </Text>
            </View>
          )}
        </ScrollView>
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
  title: {
    fontSize: 20,
    flex: 1,
    marginRight: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
  },
  exportBtnText: {
    fontSize: 12,
  },
  closeBtn: {
    minWidth: 40,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copyToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  copyToastText: {
    fontSize: 13,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginBottom: 6,
    paddingHorizontal: 12,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 12,
  },
  filterChip: {
    paddingHorizontal: 14,
    minHeight: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipText: {
    fontSize: 13,
  },
  filterColorDot: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  filterColorDotActive: {
    borderColor: '#3B6EF5',
    transform: [{ scale: 1.15 }],
  },
  list: {
    padding: 16,
    gap: 12,
    paddingBottom: 40,
  },
  favCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
  },
  cardRef: {
    fontSize: 16,
  },
  notePreviewBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#F5F5FA',
    marginTop: 4,
  },
  notePreviewText: {
    fontSize: 14,
    lineHeight: 20,
    flex: 1,
  },
  addNoteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 36,
  },
  addNoteText: {
    fontSize: 13,
  },
  editNoteContainer: {
    marginTop: 6,
    gap: 8,
  },
  noteInput: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    minHeight: 70,
    textAlignVertical: 'top',
  },
  noteEditActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 8,
  },
  noteBtn: {
    paddingHorizontal: 14,
    minHeight: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteBtnText: {
    fontSize: 13,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    textAlign: 'center',
  },
  emptySub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  tagFilterRow: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 8,
    alignItems: 'center',
  },
  cardTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
    marginBottom: 4,
  },
  cardTagPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  cardTagText: {
    fontSize: 11,
  },
});

