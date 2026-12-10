import React, { useState, useEffect, useCallback } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { Card } from '@/src/shared/components/Card';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { useBibleRepository } from '@/src/shared/db/client';
import {
  matchLocalThemes,
  extractSignificantTerms,
} from '@/src/shared/utils/localBiblicalMatcher';

interface AiAssistantModalProps {
  visible: boolean;
  onClose: () => void;
  initialQuery?: string;
}

interface LocalGuideCitation {
  bookId: number;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
}

interface LocalGuideResponse {
  answer: string;
  citations: LocalGuideCitation[];
  confidence: number;
  sourceLabel: string;
}

const SUGGESTIONS = [
  'Como lidar com a ansiedade segundo a Bíblia?',
  'O que é ter fé segundo as Escrituras?',
  'Qual o propósito do perdão entre irmãos?',
  'O que a Bíblia ensina sobre família e proteção?',
];

export function AiAssistantModal({ visible, onClose, initialQuery }: AiAssistantModalProps) {
  const theme = useAppTheme();
  const bibleRepo = useBibleRepository();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const goToPassage = useReaderStore((s) => s.goToPassage);

  const [question, setQuestion] = useState('');
  const [response, setResponse] = useState<LocalGuideResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleAsk = useCallback(async (queryText?: string) => {
    const trimmed = (queryText ?? question).trim();
    if (!trimmed) return;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const citations: LocalGuideCitation[] = [];
      const seen = new Set<string>();
      const pushUnique = (item: LocalGuideCitation) => {
        const key = `${item.bookId}:${item.chapter}:${item.verse}`;
        if (seen.has(key)) return;
        seen.add(key);
        citations.push(item);
      };

      // 1. Curated local themes (20 temas com filtro de stopwords)
      const themeMatches = matchLocalThemes(trimmed, undefined, 0.5);
      for (const m of themeMatches.slice(0, 3)) {
        pushUnique({
          bookId: m.entry.bookId,
          bookName: m.entry.bookName,
          chapter: m.entry.chapter,
          verse: m.entry.verse,
          text: m.entry.text,
        });
      }

      // 2. Local SQLite FTS5 search across the full offline Bible
      const significantTerms = extractSignificantTerms(trimmed);
      if (significantTerms.length > 0 && citations.length < 4) {
        const ftsQuery = significantTerms.slice(0, 3).join(' ');
        const ftsMatches = await bibleRepo.searchVerses(ftsQuery, currentTranslation, 4);
        for (const m of ftsMatches) {
          if (citations.length >= 4) break;
          pushUnique({
            bookId: m.book_id,
            bookName: m.book_name,
            chapter: m.chapter,
            verse: m.verse,
            text: m.text,
          });
        }
      }

      if (citations.length === 0) {
        setResponse({
          answer:
            `Não encontrei passagens diretamente ligadas a "${trimmed}" na base bíblica local. ` +
            'Tente perguntar por temas como ansiedade, fé, amor, paz, perdão, esperança, família, proteção, oração, sabedoria, força ou consolo.',
          citations: [],
          confidence: 0,
          sourceLabel: 'Guia Local Offline',
        });
        return;
      }

      const versesQuotes = citations
        .slice(0, 3)
        .map((c) => `• "${c.text}" (${c.bookName} ${c.chapter}:${c.verse})`)
        .join('\n\n');

      const themeNames = Array.from(new Set(themeMatches.slice(0, 2).map((m) => m.entry.theme)));
      const intro =
        themeNames.length > 0
          ? `Passagens sobre ${themeNames.join(' e ')} encontradas no seu banco bíblico offline:`
          : `Passagens localizadas no texto bíblico offline para "${trimmed}":`;

      setResponse({
        answer: `${intro}\n\n${versesQuotes}\n\nToque em qualquer referência abaixo para abrir o capítulo completo no leitor.`,
        citations,
        confidence: themeMatches.length > 0 ? themeMatches[0].score : 0.78,
        sourceLabel:
          themeMatches.length > 0
            ? 'Busca Temática & FTS5 (100% Local)'
            : 'Busca Textual FTS5 (100% Local)',
      });
    } catch (localErr) {
      setErrorMessage(
        localErr instanceof Error ? localErr.message : 'Falha ao consultar o banco local.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [bibleRepo, currentTranslation, question]);

  useEffect(() => {
    if (!visible) return;
    const preset = initialQuery?.trim();
    if (!preset) return;
    const timer = setTimeout(() => {
      setQuestion(preset);
      void handleAsk(preset);
    }, 0);
    return () => clearTimeout(timer);
    // Only auto-trigger when modal opens or initialQuery changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialQuery]);

  const handleOpenCitation = (bookId: number, chapter: number, verse: number) => {
    goToPassage(bookId, chapter, verse);
    onClose();
    router.navigate('/(tabs)/bible');
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <View style={styles.headerTitleGroup}>
            <Ionicons name="book-outline" size={22} color={theme.colors.gold} />
            <Text style={[styles.title, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              Guia Bíblico Local
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Fechar guia bíblico"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Welcome / Intro Card */}
          <Card style={[styles.introCard, { backgroundColor: theme.colors.cardPastelPurple }]}>
            <Text style={[styles.introTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              Estudo por Temas 100% Offline
            </Text>
            <Text style={[styles.introDesc, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
              Consulta instantânea nos temas bíblicos curados e na busca FTS5 da Bíblia completa salva no seu dispositivo — sem internet e sem API externa.
            </Text>
          </Card>

          {/* Suggestions */}
          {!response && !isLoading && (
            <View style={styles.suggestionsSection}>
              <Text style={[styles.sectionLabel, { color: theme.colors.textMuted, fontFamily: 'Nunito_700Bold' }]}>
                Sugestões de Estudo:
              </Text>
              <View style={styles.suggestionsList}>
                {SUGGESTIONS.map((s) => (
                  <TouchableOpacity
                    key={s}
                    style={[styles.suggestionChip, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                    onPress={() => {
                      setQuestion(s);
                      void handleAsk(s);
                    }}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.suggestionText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                      {s}
                    </Text>
                    <Ionicons name="arrow-forward" size={14} color={theme.colors.gold} />
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          )}

          {/* Error Banner */}
          {errorMessage && (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: theme.colors.cardPastelCoral, borderColor: theme.colors.wine },
              ]}
            >
              <Ionicons name="alert-circle" size={18} color={theme.colors.wine} />
              <Text style={[styles.errorText, { color: theme.colors.wine, fontFamily: 'Nunito_600SemiBold' }]}>
                {errorMessage}
              </Text>
            </View>
          )}

          {/* Loading */}
          {isLoading && (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={theme.colors.gold} />
              <Text style={[styles.loadingText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                Consultando as Escrituras localmente...
              </Text>
            </View>
          )}

          {/* Response Card */}
          {response && !isLoading && (
            <View style={styles.responseContainer}>
              <Card style={[styles.answerCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
                <View style={styles.answerHeader}>
                  <Ionicons name="library-outline" size={18} color={theme.colors.gold} />
                  <Text style={[styles.answerHeaderLabel, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                    {response.sourceLabel}
                  </Text>
                </View>

                <Text style={[styles.answerText, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}>
                  {response.answer}
                </Text>
              </Card>

              {/* Citations */}
              {response.citations.length > 0 && (
                <View style={styles.citationsSection}>
                  <Text style={[styles.sectionLabel, { color: theme.colors.textMuted, fontFamily: 'Nunito_700Bold' }]}>
                    Passagens Citadas (Toque para Ler):
                  </Text>

                  {response.citations.map((cit, idx) => (
                    <TouchableOpacity
                      key={`${cit.bookId}-${cit.chapter}-${cit.verse}-${idx}`}
                      style={[styles.citationCard, { backgroundColor: theme.colors.cardPastelYellow, borderColor: theme.colors.border }]}
                      onPress={() => handleOpenCitation(cit.bookId, cit.chapter, cit.verse)}
                      accessibilityRole="button"
                    >
                      <View style={styles.citationHeader}>
                        <Text style={[styles.citationRef, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                          {cit.bookName} {cit.chapter}:{cit.verse}
                        </Text>
                        <Ionicons name="open-outline" size={16} color={theme.colors.gold} />
                      </View>
                      <Text style={[styles.citationText, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}>
                        &ldquo;{cit.text}&rdquo;
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              <TouchableOpacity
                style={[styles.newQuestionBtn, { borderColor: theme.colors.border }]}
                onPress={() => {
                  setResponse(null);
                  setQuestion('');
                }}
                accessibilityRole="button"
              >
                <Text style={[styles.newQuestionText, { color: theme.colors.textSecondary, fontFamily: 'Nunito_600SemiBold' }]}>
                  Fazer Nova Consulta
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>

        {/* Input Bar */}
        <View style={[styles.inputBar, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }]}>
          <TextInput
            value={question}
            onChangeText={setQuestion}
            placeholder="Digite um tema ou pergunta bíblica..."
            placeholderTextColor={theme.colors.textMuted}
            style={[styles.textInput, { color: theme.colors.text, backgroundColor: theme.colors.background, borderColor: theme.colors.border }]}
            onSubmitEditing={() => void handleAsk()}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[
              styles.sendBtn,
              {
                backgroundColor: question.trim() ? theme.colors.gold : theme.colors.surfaceMuted,
              },
            ]}
            onPress={() => void handleAsk()}
            disabled={!question.trim() || isLoading}
            accessibilityRole="button"
            accessibilityLabel="Consultar guia bíblico"
          >
            <Ionicons
              name="send"
              size={18}
              color={question.trim() ? theme.colors.onGold : theme.colors.textMuted}
            />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 19 },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 28,
  },
  introCard: {
    padding: 16,
    borderRadius: 16,
    gap: 6,
  },
  introTitle: { fontSize: 16 },
  introDesc: { fontSize: 13, lineHeight: 19 },
  suggestionsSection: { gap: 10 },
  sectionLabel: { fontSize: 13 },
  suggestionsList: { gap: 8 },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 10,
  },
  suggestionText: { fontSize: 14, flex: 1 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorText: { fontSize: 13, flex: 1 },
  loadingBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 12,
  },
  loadingText: { fontSize: 14 },
  responseContainer: { gap: 14 },
  answerCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  answerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  answerHeaderLabel: { fontSize: 13 },
  answerText: { fontSize: 15, lineHeight: 23 },
  citationsSection: { gap: 10 },
  citationCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    gap: 6,
  },
  citationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  citationRef: { fontSize: 14 },
  citationText: { fontSize: 14, lineHeight: 21 },
  newQuestionBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newQuestionText: { fontSize: 14 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
