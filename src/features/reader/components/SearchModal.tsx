import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { useVerseSearch } from '../hooks/useBibleReader';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { SearchVerseResult } from '@/src/shared/db/types';
import { useDatabase } from '@/src/shared/db/client';
import { SemanticSearchResult } from '@/src/shared/api/types';
import { parsePassageReference } from '@/src/shared/utils/passageParser';
import {
  matchLocalThemes,
  splitHighlightSegments,
} from '@/src/shared/utils/localBiblicalMatcher';

interface SearchModalProps {
  visible: boolean;
  onClose: () => void;
}

const POPULAR_THEMES = [
  'Ansiedade',
  'Paz',
  'Esperança',
  'Perdão',
  'Fé',
  'Sabedoria',
  'Amor',
  'Gratidão',
  'Família',
  'Proteção',
  'Oração',
  'Consolo',
];

const RECENT_SEARCHES_KEY = 'biblia_go_recent_searches';
type TestamentFilter = 'ALL' | 'OT' | 'NT';

export function SearchModal({ visible, onClose }: SearchModalProps) {
  const theme = useAppTheme();
  const { settingsRepository } = useDatabase();
  const [searchMode, setSearchMode] = useState<'fts' | 'semantic'>('fts');
  const [testamentFilter, setTestamentFilter] = useState<TestamentFilter>('ALL');
  const [query, setQuery] = useState('');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const goToPassage = useReaderStore((s) => s.goToPassage);

  // Load recent local searches from SQLite app_settings
  useEffect(() => {
    if (!visible || !settingsRepository) return;
    let active = true;
    void settingsRepository.get(RECENT_SEARCHES_KEY).then((raw) => {
      if (!active || !raw) return;
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((item): item is string => typeof item === 'string').slice(0, 8));
        }
      } catch {
        // Ignore malformed history
      }
    });
    return () => {
      active = false;
    };
  }, [visible, settingsRepository]);

  const saveRecentSearch = useCallback(
    (term: string) => {
      const cleaned = term.trim();
      if (cleaned.length < 2) return;
      setRecentSearches((prev) => {
        const next = [cleaned, ...prev.filter((t) => t.toLowerCase() !== cleaned.toLowerCase())].slice(0, 8);
        void settingsRepository?.set(RECENT_SEARCHES_KEY, JSON.stringify(next));
        return next;
      });
    },
    [settingsRepository]
  );

  const clearRecentSearches = () => {
    setRecentSearches([]);
    void settingsRepository?.delete(RECENT_SEARCHES_KEY);
  };

  // Direct passage jump (e.g. "Jo 3:16", "Sl 23", "Gn 1")
  const parsedPassage = useMemo(() => parsePassageReference(query), [query]);

  // FTS5 Local Search
  const { data: rawFtsResults, isLoading: isFtsLoading, isFetching: isFtsFetching } = useVerseSearch(
    searchMode === 'fts' ? query : ''
  );

  const ftsResults = useMemo(() => {
    if (!rawFtsResults) return [];
    if (testamentFilter === 'ALL') return rawFtsResults;
    return rawFtsResults.filter((item) =>
      testamentFilter === 'OT' ? item.book_id <= 39 : item.book_id >= 40
    );
  }, [rawFtsResults, testamentFilter]);

  // 100% Local Thematic Search (instant, zero network calls)
  const semanticResults: SemanticSearchResult[] = useMemo(() => {
    if (searchMode !== 'semantic' || query.trim().length < 2) return [];
    return matchLocalThemes(query.trim(), undefined, 0.5).map((m) => ({
      bookId: m.entry.bookId,
      bookName: m.entry.bookName,
      chapter: m.entry.chapter,
      verse: m.entry.verse,
      text: m.entry.text,
      similarityScore: m.score,
      themeTags: [m.entry.theme],
    }));
  }, [query, searchMode]);

  const handleQueryChange = (text: string) => {
    setQuery(text);
  };

  const handleClearQuery = () => {
    setQuery('');
  };

  const handleSelectFts = (item: SearchVerseResult) => {
    saveRecentSearch(query);
    goToPassage(item.book_id, item.chapter, item.verse);
    onClose();
    router.navigate('/(tabs)/bible');
  };

  const handleSelectSemantic = (item: SemanticSearchResult) => {
    saveRecentSearch(query);
    goToPassage(item.bookId, item.chapter, item.verse);
    onClose();
    router.navigate('/(tabs)/bible');
  };

  const handleSelectThemePill = (themeName: string) => {
    setQuery(themeName);
    saveRecentSearch(themeName);
  };

  const renderHighlightedText = (verseText: string) => {
    const segments = splitHighlightSegments(verseText, query);
    return (
      <Text
        style={[styles.verseText, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}
        numberOfLines={3}
      >
        {segments.map((seg, idx) =>
          seg.highlighted ? (
            <Text
              key={idx}
              style={{
                backgroundColor: theme.colors.goldBg,
                color: theme.colors.goldText,
                fontFamily: 'Nunito_800ExtraBold',
              }}
            >
              {seg.text}
            </Text>
          ) : (
            <Text key={idx}>{seg.text}</Text>
          )
        )}
      </Text>
    );
  };

  const renderFtsItem = ({ item }: { item: SearchVerseResult }) => (
    <TouchableOpacity
      style={[
        styles.resultCard,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
      onPress={() => handleSelectFts(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.book_name} ${item.chapter}:${item.verse}. ${item.text}`}
    >
      <View style={styles.resultHeader}>
        <Text style={[styles.reference, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
          {item.book_name} {item.chapter}:{item.verse}
        </Text>
        <View style={[styles.badge, { backgroundColor: theme.colors.surfaceMuted }]}>
          <Text style={[styles.badgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
            {item.book_abbrev}
          </Text>
        </View>
      </View>
      {renderHighlightedText(item.text)}
    </TouchableOpacity>
  );

  const renderSemanticItem = ({ item }: { item: SemanticSearchResult }) => (
    <TouchableOpacity
      style={[
        styles.resultCard,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
      onPress={() => handleSelectSemantic(item)}
      accessibilityRole="button"
      accessibilityLabel={`${item.bookName} ${item.chapter}:${item.verse}. Relevância ${Math.round(
        item.similarityScore * 100
      )}%. ${item.text}`}
    >
      <View style={styles.resultHeader}>
        <Text style={[styles.reference, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
          {item.bookName} {item.chapter}:{item.verse}
        </Text>
        <View style={[styles.scoreBadge, { backgroundColor: theme.colors.cardPastelGreen }]}>
          <Ionicons name="sparkles" size={12} color={theme.colors.cardPastelGreenText} />
          <Text style={[styles.scoreBadgeText, { color: theme.colors.cardPastelGreenText, fontFamily: 'Nunito_700Bold' }]}>
            {Math.round(item.similarityScore * 100)}% relevância
          </Text>
        </View>
      </View>

      {item.themeTags && item.themeTags.length > 0 && (
        <View style={styles.tagsRow}>
          {item.themeTags.map((t, idx) => (
            <View key={idx} style={[styles.miniTag, { backgroundColor: theme.colors.surfaceMuted }]}>
              <Text style={[styles.miniTagText, { color: theme.colors.gold, fontFamily: 'Nunito_600SemiBold' }]}>
                #{t}
              </Text>
            </View>
          ))}
        </View>
      )}

      {renderHighlightedText(item.text)}
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header Bar */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <View style={[styles.searchBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Ionicons name="search" size={20} color={theme.colors.textMuted} style={styles.searchIcon} />
            <TextInput
              autoFocus
              placeholder={
                searchMode === 'fts'
                  ? 'Buscar no texto bíblico... Ex: amor, princípio, Jo 3:16'
                  : 'Buscar por tema... Ex: consolo, paz, família'
              }
              placeholderTextColor={theme.colors.textMuted}
              value={query}
              onChangeText={handleQueryChange}
              onSubmitEditing={() => {
                saveRecentSearch(query);
                if (parsedPassage) {
                  goToPassage(parsedPassage.book.id, parsedPassage.chapter, parsedPassage.verse);
                  onClose();
                  router.navigate('/(tabs)/bible');
                }
              }}
              style={[styles.searchInput, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}
              returnKeyType="search"
              clearButtonMode="while-editing"
            />
            {query.length > 0 && (
              <TouchableOpacity
                onPress={handleClearQuery}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca"
                style={styles.clearButton}
              >
                <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar busca"
            style={styles.cancelButton}
          >
            <Text style={[styles.cancelText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
              Fechar
            </Text>
          </TouchableOpacity>
        </View>

        {/* Mode Selector Tabs */}
        <View style={[styles.tabBar, { backgroundColor: theme.colors.surfaceMuted }]}>
          <TouchableOpacity
            style={[
              styles.tabItem,
              searchMode === 'fts' && [styles.tabItemActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => setSearchMode('fts')}
            accessibilityRole="tab"
            accessibilityLabel="Busca textual na Bíblia"
          >
            <Ionicons
              name="book-outline"
              size={16}
              color={searchMode === 'fts' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.tabText,
                {
                  color: searchMode === 'fts' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: searchMode === 'fts' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Texto Bíblico
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabItem,
              searchMode === 'semantic' && [styles.tabItemActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => setSearchMode('semantic')}
            accessibilityRole="tab"
            accessibilityLabel="Busca por temas e sentimentos"
          >
            <Ionicons
              name="sparkles-outline"
              size={16}
              color={searchMode === 'semantic' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.tabText,
                {
                  color: searchMode === 'semantic' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: searchMode === 'semantic' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Temas & Momentos
            </Text>
          </TouchableOpacity>
        </View>

        {/* Testament Filter Chips for FTS Mode */}
        {searchMode === 'fts' && (
          <View style={styles.filterChipsRow}>
            {(
              [
                { id: 'ALL', label: 'Toda a Bíblia' },
                { id: 'OT', label: 'Antigo Testamento' },
                { id: 'NT', label: 'Novo Testamento' },
              ] as const
            ).map((opt) => {
              const active = testamentFilter === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={[
                    styles.testamentChip,
                    {
                      backgroundColor: active ? theme.colors.gold : theme.colors.surface,
                      borderColor: active ? theme.colors.gold : theme.colors.border,
                    },
                  ]}
                  onPress={() => setTestamentFilter(opt.id)}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.testamentChipText,
                      {
                        color: active ? theme.colors.onGold : theme.colors.textSecondary,
                        fontFamily: 'Nunito_700Bold',
                      },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Popular Theme Pills for Semantic Mode */}
        {searchMode === 'semantic' && (
          <View style={styles.themesSection}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.themesScroll}
            >
              {POPULAR_THEMES.map((themeName) => (
                <TouchableOpacity
                  key={themeName}
                  style={[
                    styles.themePill,
                    {
                      backgroundColor:
                        query.toLowerCase() === themeName.toLowerCase()
                          ? theme.colors.gold
                          : theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                  onPress={() => handleSelectThemePill(themeName)}
                  accessibilityRole="button"
                  accessibilityLabel={`Buscar tema ${themeName}`}
                >
                  <Text
                    style={[
                      styles.themePillText,
                      {
                        color:
                          query.toLowerCase() === themeName.toLowerCase()
                            ? theme.colors.onGold
                            : theme.colors.text,
                        fontFamily: 'Nunito_600SemiBold',
                      },
                    ]}
                  >
                    {themeName}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Recent Local Searches (when query is empty) */}
        {query.trim().length < 2 && recentSearches.length > 0 && (
          <View style={styles.recentSection}>
            <View style={styles.recentHeader}>
              <Text style={[styles.recentTitle, { color: theme.colors.textMuted, fontFamily: 'Nunito_700Bold' }]}>
                Buscas recentes
              </Text>
              <TouchableOpacity onPress={clearRecentSearches} accessibilityRole="button">
                <Text style={[styles.recentClear, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  Limpar
                </Text>
              </TouchableOpacity>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recentScroll}>
              {recentSearches.map((term) => (
                <TouchableOpacity
                  key={term}
                  style={[styles.themePill, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  onPress={() => setQuery(term)}
                  accessibilityRole="button"
                >
                  <Ionicons name="time-outline" size={13} color={theme.colors.textMuted} />
                  <Text style={[styles.themePillText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                    {term}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Instant Direct Passage Jump Card */}
        {parsedPassage && (
          <TouchableOpacity
            style={[
              styles.directJumpCard,
              {
                backgroundColor: theme.colors.cardPastelYellow,
                borderColor: theme.colors.gold,
              },
            ]}
            onPress={() => {
              saveRecentSearch(query);
              goToPassage(parsedPassage.book.id, parsedPassage.chapter, parsedPassage.verse ?? 1);
              onClose();
              router.navigate('/(tabs)/bible');
            }}
            accessibilityRole="button"
            accessibilityLabel={`Ir diretamente para ${parsedPassage.book.name} ${parsedPassage.chapter}${
              parsedPassage.verse ? `:${parsedPassage.verse}` : ''
            }`}
          >
            <View style={styles.directJumpLeft}>
              <View style={[styles.directJumpIconBadge, { backgroundColor: theme.colors.surface }]}>
                <Ionicons name="book" size={20} color={theme.colors.gold} />
              </View>
              <View style={styles.directJumpTextGroup}>
                <Text style={[styles.directJumpTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                  {parsedPassage.book.name} {parsedPassage.chapter}
                  {parsedPassage.verse ? `:${parsedPassage.verse}` : ''}
                </Text>
                <Text style={[styles.directJumpSub, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                  Toque para abrir este versículo diretamente na Bíblia
                </Text>
              </View>
            </View>
            <Ionicons name="arrow-forward-circle" size={26} color={theme.colors.gold} />
          </TouchableOpacity>
        )}

        {/* Content based on Mode */}
        {searchMode === 'fts' ? (
          isFtsLoading || isFtsFetching ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={theme.colors.gold} />
              <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: 'Nunito_600SemiBold' }]}>
                Pesquisando nas Escrituras locais...
              </Text>
            </View>
          ) : query.trim().length < 2 ? (
            <View style={styles.centered}>
              <Ionicons name="book-outline" size={48} color={theme.colors.gold} />
              <Text style={[styles.infoTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Busca Offline nas Escrituras
              </Text>
              <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                Digite pelo menos 2 letras para pesquisar instantaneamente em todos os 66 livros da Bíblia no seu dispositivo.
              </Text>
            </View>
          ) : ftsResults.length > 0 ? (
            <FlatList
              data={ftsResults}
              keyExtractor={(item) => String(item.id)}
              renderItem={renderFtsItem}
              contentContainerStyle={styles.listContent}
              keyboardShouldPersistTaps="handled"
              ListHeaderComponent={
                <Text style={[styles.countText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                  {ftsResults.length} resultado{ftsResults.length === 1 ? '' : 's'} encontrado{ftsResults.length === 1 ? '' : 's'}
                </Text>
              }
            />
          ) : (
            <View style={styles.centered}>
              <Ionicons name="search-outline" size={48} color={theme.colors.textMuted} />
              <Text style={[styles.infoTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Nenhum versículo encontrado
              </Text>
              <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                Tente outro termo ou mude o filtro de Testamento acima.
              </Text>
            </View>
          )
        ) : query.trim().length < 2 ? (
          <View style={styles.centered}>
            <Ionicons name="sparkles-outline" size={48} color={theme.colors.gold} />
            <Text style={[styles.infoTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              Busca Temática 100% Offline
            </Text>
            <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
              Escolha um dos temas acima ou digite o que está no seu coração para encontrar versículos curados instantaneamente.
            </Text>
          </View>
        ) : semanticResults.length > 0 ? (
          <FlatList
            data={semanticResults}
            keyExtractor={(item, idx) => `${item.bookId}-${item.chapter}-${item.verse}-${idx}`}
            renderItem={renderSemanticItem}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            ListHeaderComponent={
              <Text style={[styles.countText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                {semanticResults.length} passagem{semanticResults.length === 1 ? '' : 'ns'} temática{semanticResults.length === 1 ? '' : 's'}
              </Text>
            }
          />
        ) : (
          <View style={styles.centered}>
            <Ionicons name="search-outline" size={48} color={theme.colors.textMuted} />
            <Text style={[styles.infoTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              Nenhum tema encontrado
            </Text>
            <Text style={[styles.infoText, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
              Tente outro tema ou alterne para a aba Texto Bíblico para pesquisar a palavra exata em toda a Bíblia.
            </Text>
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    gap: 10,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    minHeight: 44,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 8 },
  clearButton: { padding: 4 },
  cancelButton: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  cancelText: { fontSize: 15 },
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: 14,
    marginTop: 10,
    padding: 4,
    borderRadius: 12,
    gap: 4,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 38,
    borderRadius: 9,
  },
  tabItemActive: {
    elevation: 1,
  },
  tabText: { fontSize: 13 },
  filterChipsRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
  },
  testamentChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  testamentChipText: { fontSize: 12 },
  themesSection: { paddingTop: 10 },
  themesScroll: { paddingHorizontal: 14, gap: 8 },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
  },
  themePillText: { fontSize: 13 },
  recentSection: { paddingTop: 10, gap: 6 },
  recentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  recentTitle: { fontSize: 12 },
  recentClear: { fontSize: 12 },
  recentScroll: { paddingHorizontal: 14, gap: 8 },
  directJumpCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 14,
    marginTop: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  directJumpLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  directJumpIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  directJumpTextGroup: { flex: 1 },
  directJumpTitle: { fontSize: 15 },
  directJumpSub: { fontSize: 12 },
  listContent: { padding: 14, gap: 10 },
  countText: { fontSize: 12, marginBottom: 4 },
  resultCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  resultHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reference: { fontSize: 15 },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: { fontSize: 11 },
  scoreBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  scoreBadgeText: { fontSize: 11 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  miniTagText: { fontSize: 11 },
  verseText: { fontSize: 15, lineHeight: 22 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  infoTitle: { fontSize: 18, textAlign: 'center' },
  infoText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
});
