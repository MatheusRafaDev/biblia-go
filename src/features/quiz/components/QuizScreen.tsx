import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { Card } from '@/src/shared/components/Card';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { parsePassageReference } from '@/src/shared/utils/passageParser';
import { QUIZ_QUESTIONS, QuizQuestion } from '../data/questions';
import { useQuizStats, useQuizHistory, useSaveQuizResult } from '../hooks/useQuiz';
import { calculateQuizPoints, getRankTitle, QuizDifficulty } from '../utils/quizScoring';

type QuizMode = 'home' | 'playing' | 'result';
type StudySubTab = 'questions' | 'themes';

interface StudyThemeItem {
  id: string;
  title: string;
  subtitle: string;
  icon: keyof typeof Ionicons.glyphMap;
  passages: {
    ref: string;
    bookId: number;
    chapter: number;
    verse: number;
    summary: string;
  }[];
}

const BIBLICAL_STUDY_THEMES: StudyThemeItem[] = [
  {
    id: 'graca',
    title: 'A Graça e a Salvação',
    subtitle: 'O plano redentor de Deus revelado em Jesus Cristo',
    icon: 'heart-outline',
    passages: [
      { ref: 'Efésios 2:8-9', bookId: 49, chapter: 2, verse: 8, summary: 'Pela graça sois salvos, por meio da fé; e isto não vem de vós, é dom de Deus.' },
      { ref: 'Romanos 5:1', bookId: 45, chapter: 5, verse: 1, summary: 'Tendo sido, pois, justificados pela fé, temos paz com Deus, por nosso Senhor Jesus Cristo.' },
      { ref: 'Tito 2:11', bookId: 56, chapter: 2, verse: 11, summary: 'Porque a graça de Deus se há manifestado, trazendo salvação a todos os homens.' },
    ],
  },
  {
    id: 'amor',
    title: 'O Amor Divino (Ágape)',
    subtitle: 'O mandamento supremo e a essência do caráter de Deus',
    icon: 'sparkles-outline',
    passages: [
      { ref: '1 João 4:7-8', bookId: 62, chapter: 4, verse: 7, summary: 'Amados, amemo-nos uns aos outros; porque o amor é de Deus.' },
      { ref: '1 Coríntios 13:4-7', bookId: 46, chapter: 13, verse: 4, summary: 'O amor é paciente, é benigno; não arde em ciúmes; não se ufana.' },
      { ref: 'João 3:16', bookId: 43, chapter: 3, verse: 16, summary: 'Porque Deus amou o mundo de tal maneira que deu o seu Filho unigênito.' },
    ],
  },
  {
    id: 'oracao',
    title: 'O Poder da Oração e Fé',
    subtitle: 'Comunhão sincera e constante com o Pai celestial',
    icon: 'hand-left-outline',
    passages: [
      { ref: 'Filipenses 4:6-7', bookId: 50, chapter: 4, verse: 6, summary: 'Não estejais inquietos por coisa alguma; antes as vossas petições sejam conhecidas diante de Deus.' },
      { ref: 'Hebreus 11:1', bookId: 58, chapter: 11, verse: 1, summary: 'Ora, a fé é o firme fundamento das coisas que se esperam, e a prova das coisas que se não veem.' },
      { ref: 'Mateus 6:9-13', bookId: 40, chapter: 6, verse: 9, summary: 'Pai nosso, que estás nos céus, santificado seja o teu nome.' },
    ],
  },
  {
    id: 'sabedoria',
    title: 'Sabedoria e Temor do Senhor',
    subtitle: 'Princípios e conselhos eternos para a caminhada diária',
    icon: 'bulb-outline',
    passages: [
      { ref: 'Provérbios 3:5-6', bookId: 20, chapter: 3, verse: 5, summary: 'Confia no Senhor de todo o teu coração, e não te estribes no teu próprio entendimento.' },
      { ref: 'Tiago 1:5', bookId: 59, chapter: 1, verse: 5, summary: 'E, se algum de vós tem falta de sabedoria, peça-a a Deus, que a todos dá liberalmente.' },
      { ref: 'Salmos 119:105', bookId: 19, chapter: 119, verse: 105, summary: 'Lâmpada para os meus pés é tua palavra, e luz para o meu caminho.' },
    ],
  },
];

export function QuizScreen() {
  const theme = useAppTheme();
  const [mode, setMode] = useState<QuizMode>('home');
  const [activeSubTab, setActiveSubTab] = useState<StudySubTab>('questions');
  const [selectedCategory, setSelectedCategory] = useState<string>('todos');

  // Game state
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [selectedAnswerIndex, setSelectedAnswerIndex] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [currentStreak, setCurrentStreak] = useState(0);
  const [isAnswered, setIsAnswered] = useState(false);

  const { data: stats } = useQuizStats();
  const { data: history } = useQuizHistory();
  const saveResultMutation = useSaveQuizResult();
  const goToPassage = useReaderStore((s) => s.goToPassage);

  const handleOpenReferenceInReader = (reference: string) => {
    const parsed = parsePassageReference(reference);
    if (parsed) {
      goToPassage(parsed.book.id, parsed.chapter, parsed.verse);
      router.navigate('/(tabs)/bible');
    }
  };

  const activeQuestions: QuizQuestion[] =
    selectedCategory === 'todos'
      ? QUIZ_QUESTIONS
      : QUIZ_QUESTIONS.filter((q) => q.category === selectedCategory);

  const currentQuestion = activeQuestions[currentQuestionIndex] ?? activeQuestions[0];

  const handleStartGame = (category: string) => {
    setSelectedCategory(category);
    setCurrentQuestionIndex(0);
    setSelectedAnswerIndex(null);
    setScore(0);
    setCorrectCount(0);
    setCurrentStreak(0);
    setIsAnswered(false);
    setMode('playing');
  };

  const handleSelectAnswer = (index: number) => {
    if (isAnswered) return;
    setSelectedAnswerIndex(index);
    setIsAnswered(true);

    if (index === currentQuestion.correctIndex) {
      const nextStreak = currentStreak + 1;
      const pts = calculateQuizPoints({
        basePoints: 10,
        difficulty: (currentQuestion.difficulty as QuizDifficulty) || 'facil',
        currentStreak: nextStreak,
        timeSpentSeconds: 5,
      });
      setScore((prev) => prev + pts.totalPoints);
      setCurrentStreak(nextStreak);
      setCorrectCount((prev) => prev + 1);
    } else {
      setCurrentStreak(0);
    }
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex + 1 < activeQuestions.length) {
      setCurrentQuestionIndex((prev) => prev + 1);
      setSelectedAnswerIndex(null);
      setIsAnswered(false);
    } else {
      // Game ended
      saveResultMutation.mutate({
        category: selectedCategory,
        score,
        totalQuestions: activeQuestions.length,
        correctAnswers: correctCount,
      });
      setMode('result');
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Top Editorial Header with Back Navigation */}
      <View style={[styles.header, { borderBottomColor: theme.colors.border, flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
        <TouchableOpacity
          style={{
            width: 44,
            height: 44,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: theme.colors.surface,
            alignItems: 'center',
            justifyContent: 'center',
          }}
          onPress={() => {
            if (mode !== 'home') {
              setMode('home');
            } else if (router.canGoBack()) {
              router.back();
            } else {
              router.navigate('/(tabs)/explore');
            }
          }}
          accessibilityRole="button"
          accessibilityLabel="Voltar"
        >
          <Ionicons name="chevron-back" size={20} color={theme.colors.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fonts.uiExtraBold, fontSize: 11, letterSpacing: 1.5, color: theme.colors.gold }}>
            CONHECIMENTO BÍBLICO
          </Text>
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: fonts.displayMedium, fontSize: 28 }]}>
            Quiz & Estudo
          </Text>
        </View>
      </View>

      {/* Sub Tabs: Perguntas vs Temas Fundamentais */}
      {mode === 'home' && (
        <View style={[styles.subTabBar, { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border }]}>
          <TouchableOpacity
            style={[
              styles.subTabItem,
              activeSubTab === 'questions' && [styles.subTabItemActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => setActiveSubTab('questions')}
            accessibilityRole="tab"
            accessibilityLabel="Aba Perguntas e Desafios Bíblicos"
          >
            <Ionicons
              name="school-outline"
              size={16}
              color={activeSubTab === 'questions' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.subTabText,
                {
                  color: activeSubTab === 'questions' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: activeSubTab === 'questions' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Perguntas Bíblicas
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.subTabItem,
              activeSubTab === 'themes' && [styles.subTabItemActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => setActiveSubTab('themes')}
            accessibilityRole="tab"
            accessibilityLabel="Aba Temas e Doutrinas Fundamentais"
          >
            <Ionicons
              name="book-outline"
              size={16}
              color={activeSubTab === 'themes' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.subTabText,
                {
                  color: activeSubTab === 'themes' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: activeSubTab === 'themes' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Temas Fundamentais
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {mode === 'home' && activeSubTab === 'themes' && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={[styles.sectionSubtitle, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
            Explore as principais doutrinas e ensinamentos bíblicos com passagens de apoio para meditação.
          </Text>

          {BIBLICAL_STUDY_THEMES.map((themeItem) => (
            <Card key={themeItem.id} variant="surface" style={styles.themeStudyCard}>
              <View style={styles.themeStudyHeader}>
                <View style={[styles.themeStudyIconBadge, { backgroundColor: theme.colors.cardPastelYellow }]}>
                  <Ionicons name={themeItem.icon} size={22} color={theme.colors.gold} />
                </View>
                <View style={styles.themeStudyTitleGroup}>
                  <Text style={[styles.themeStudyTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                    {themeItem.title}
                  </Text>
                  <Text style={[styles.themeStudySub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                    {themeItem.subtitle}
                  </Text>
                </View>
              </View>

              <View style={styles.passagesList}>
                {themeItem.passages.map((p, pIdx) => (
                  <TouchableOpacity
                    key={pIdx}
                    style={[
                      styles.passageItemRow,
                      {
                        backgroundColor: theme.colors.surfaceMuted,
                        borderColor: theme.colors.border,
                      },
                    ]}
                    onPress={() => {
                      goToPassage(p.bookId, p.chapter, p.verse);
                      router.navigate('/(tabs)/bible');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Ler ${p.ref} no texto bíblico`}
                  >
                    <View style={styles.passageItemInfo}>
                      <Text style={[styles.passageItemRef, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                        {p.ref}
                      </Text>
                      <Text
                        style={[styles.passageItemSummary, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}
                        numberOfLines={2}
                      >
                        &ldquo;{p.summary}&rdquo;
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={theme.colors.gold} />
                  </TouchableOpacity>
                ))}
              </View>
            </Card>
          ))}
        </ScrollView>
      )}

      {mode === 'home' && activeSubTab === 'questions' && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Stats Card */}
          <Card variant="pastelYellow" style={styles.statsCard}>
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Ionicons name="ribbon-outline" size={24} color={theme.colors.gold} />
                <Text style={[styles.statValue, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                  {stats?.highestScore ?? 0}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                  Pontos
                </Text>
              </View>

              <View style={styles.statItem}>
                <Ionicons name="book-outline" size={24} color={theme.colors.gold} />
                <Text style={[styles.statValue, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                  {stats?.totalGames ?? 0}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                  Estudos
                </Text>
              </View>

              <View style={styles.statItem}>
                <Ionicons name="checkmark-done-outline" size={24} color="#15803D" />
                <Text style={[styles.statValue, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                  {stats?.averagePercent ?? 0}%
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                  Aproveitamento
                </Text>
              </View>
            </View>
          </Card>

          {/* Rank Title & Mastery Card */}
          <Card variant="surface" style={styles.rankCard}>
            <View style={styles.rankRow}>
              <Ionicons name="school-outline" size={26} color={theme.colors.gold} />
              <View style={styles.rankTextGroup}>
                <Text style={[styles.rankTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                  Nível de Conhecimento: {getRankTitle(stats?.highestScore ?? 0)}
                </Text>
                <Text style={[styles.rankSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                  Responda perguntas bíblicas com fundamentação direta nos livros sagrados.
                </Text>
              </View>
            </View>
          </Card>

          {/* Categories Section */}
          <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
            Áreas de Estudo
          </Text>

          <View style={styles.categoriesGrid}>
            <TouchableOpacity
              style={[styles.categoryCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              onPress={() => handleStartGame('todos')}
              accessibilityRole="button"
              accessibilityLabel="Estudar todas as perguntas da Bíblia"
            >
              <Ionicons name="library-outline" size={30} color={theme.colors.gold} />
              <Text style={[styles.categoryTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Toda a Bíblia
              </Text>
              <Text style={[styles.categorySub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                {QUIZ_QUESTIONS.length} perguntas
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.categoryCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              onPress={() => handleStartGame('antigo_testamento')}
              accessibilityRole="button"
              accessibilityLabel="Estudar perguntas do Antigo Testamento"
            >
              <Ionicons name="document-text-outline" size={30} color={theme.colors.gold} />
              <Text style={[styles.categoryTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Antigo Testamento
              </Text>
              <Text style={[styles.categorySub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                Criação, Patriarcas, Reis
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.categoryCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              onPress={() => handleStartGame('novo_testamento')}
              accessibilityRole="button"
              accessibilityLabel="Estudar perguntas do Novo Testamento"
            >
              <Ionicons name="heart-outline" size={30} color={theme.colors.gold} />
              <Text style={[styles.categoryTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Novo Testamento
              </Text>
              <Text style={[styles.categorySub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                Evangelhos, Atos e Cartas
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.categoryCard, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
              onPress={() => handleStartGame('personagens')}
              accessibilityRole="button"
              accessibilityLabel="Estudar perguntas sobre Personagens Bíblicos"
            >
              <Ionicons name="people-outline" size={30} color={theme.colors.gold} />
              <Text style={[styles.categoryTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Personagens Bíblicos
              </Text>
              <Text style={[styles.categorySub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                Abraão, Davi, Paulo e profetas
              </Text>
            </TouchableOpacity>
          </View>

          {/* Recent Games History */}
          {history && history.length > 0 && (
            <View style={styles.historySection}>
              <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Histórico Recente
              </Text>
              <View style={styles.historyList}>
                {history.slice(0, 5).map((h) => (
                  <View
                    key={h.id}
                    style={[styles.historyRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  >
                    <View style={styles.historyInfo}>
                      <Text style={[styles.historyCategory, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                        {h.category.replace('_', ' ').toUpperCase()}
                      </Text>
                      <Text style={[styles.historyDate, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
                        {h.played_at ? new Date(h.played_at).toLocaleDateString('pt-BR') : 'Hoje'}
                      </Text>
                    </View>
                    <View style={[styles.scoreBadge, { backgroundColor: theme.colors.primaryLight }]}>
                      <Text style={[styles.scoreBadgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                        {h.correct_answers != null
                          ? `${h.correct_answers}/${h.total_questions} (${h.score} pts)`
                          : h.score > h.total_questions
                            ? `${h.score} pts`
                            : `${h.score} / ${h.total_questions}`}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      )}

      {mode === 'playing' && currentQuestion && (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Header indicator */}
          <View style={styles.gameTopBar}>
            <TouchableOpacity
              onPress={() => setMode('home')}
              style={styles.exitButton}
              accessibilityRole="button"
              accessibilityLabel="Sair do quiz"
            >
              <Ionicons name="close" size={24} color={theme.colors.text} />
            </TouchableOpacity>

            <Text style={[styles.questionCounter, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
              Pergunta {currentQuestionIndex + 1} de {activeQuestions.length}
            </Text>

            <View style={[styles.currentScoreBadge, { backgroundColor: theme.colors.surfaceMuted }]}>
              <Text style={[styles.currentScoreText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                {score} pts
              </Text>
            </View>
          </View>

          {/* Streak bonus banner */}
          {currentStreak >= 2 && (
            <View style={[styles.streakBanner, { backgroundColor: '#FEF8E7', borderColor: '#F59E0B' }]}>
              <Ionicons name="flame" size={20} color="#D97706" />
              <Text style={[styles.streakBannerText, { color: '#B45309', fontFamily: 'Nunito_700Bold' }]}>
                Sequência de {currentStreak} acertos seguidos! Multiplicador de bônus ativo 🔥
              </Text>
            </View>
          )}

          {/* Question Card */}
          <Card variant="surface" style={styles.questionCard}>
            <Text style={[styles.questionText, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              {currentQuestion.question}
            </Text>
          </Card>

          {/* Options */}
          <View style={styles.optionsList}>
            {currentQuestion.options.map((option, idx) => {
              const isSelected = selectedAnswerIndex === idx;
              const isCorrect = idx === currentQuestion.correctIndex;

              let bgColor = theme.colors.surface;
              let borderColor = theme.colors.border;

              if (isAnswered) {
                if (isCorrect) {
                  bgColor = theme.colors.cardPastelGreen;
                  borderColor = '#2E7D32';
                } else if (isSelected) {
                  bgColor = theme.colors.cardPastelCoral;
                  borderColor = '#D85A38';
                }
              }

              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.optionButton, { backgroundColor: bgColor, borderColor }]}
                  onPress={() => handleSelectAnswer(idx)}
                  disabled={isAnswered}
                  accessibilityRole="button"
                  accessibilityLabel={`Opção ${idx + 1}: ${option}`}
                >
                  <View style={[styles.optionLetter, { backgroundColor: theme.colors.surfaceMuted }]}>
                    <Text style={[styles.letterText, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      {String.fromCharCode(65 + idx)}
                    </Text>
                  </View>
                  <Text style={[styles.optionText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                    {option}
                  </Text>
                  {isAnswered && isCorrect && (
                    <Ionicons name="checkmark-circle" size={22} color="#2E7D32" style={styles.feedbackIcon} />
                  )}
                  {isAnswered && isSelected && !isCorrect && (
                    <Ionicons name="close-circle" size={22} color="#D85A38" style={styles.feedbackIcon} />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Explanation Banner */}
          {isAnswered && (
            <Card variant="surface" style={styles.explanationCard}>
              <View style={styles.expHeader}>
                <View style={styles.expHeaderLeft}>
                  <Ionicons name="book-outline" size={18} color={theme.colors.gold} />
                  <Text style={[styles.expRef, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                    {currentQuestion.reference}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[styles.readRefBtn, { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border }]}
                  onPress={() => handleOpenReferenceInReader(currentQuestion.reference)}
                  accessibilityRole="button"
                  accessibilityLabel={`Ler ${currentQuestion.reference} no leitor bíblico`}
                >
                  <Text style={[styles.readRefBtnText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                    Ler no Texto
                  </Text>
                  <Ionicons name="arrow-forward" size={13} color={theme.colors.gold} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.expText, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}>
                {currentQuestion.explanation}
              </Text>
            </Card>
          )}

          {/* Next Button */}
          {isAnswered && (
            <TouchableOpacity
              style={[styles.nextButton, { backgroundColor: theme.colors.gold }]}
              onPress={handleNextQuestion}
              accessibilityRole="button"
              accessibilityLabel="Avançar para a próxima pergunta"
            >
              <Text style={[styles.nextButtonText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                {currentQuestionIndex + 1 === activeQuestions.length ? 'Ver Resultado' : 'Próxima Pergunta'}
              </Text>
              <Ionicons name="arrow-forward" size={18} color={theme.colors.onGold} />
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {mode === 'result' && (
        <View style={styles.resultContainer}>
          <Card variant="surface" style={styles.resultCard}>
            <Ionicons name="trophy" size={60} color={theme.colors.gold} />
            <Text style={[styles.resultTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              {getRankTitle(score)}
            </Text>
            <Text style={[styles.resultScore, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
              {score} Pontos
            </Text>
            <Text style={[styles.resultSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_600SemiBold' }]}>
              {correctCount} de {activeQuestions.length} perguntas corretas ({Math.round((correctCount / activeQuestions.length) * 100)}%)
            </Text>

            <TouchableOpacity
              style={[styles.replayButton, { backgroundColor: theme.colors.gold }]}
              onPress={() => setMode('home')}
              accessibilityRole="button"
              accessibilityLabel="Voltar ao início do quiz"
            >
              <Ionicons name="reload" size={18} color={theme.colors.onGold} />
              <Text style={[styles.replayText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                Jogar Novamente
              </Text>
            </TouchableOpacity>
          </Card>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 22,
  },
  subTabBar: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
  },
  subTabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 8,
  },
  subTabItemActive: {
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
  },
  subTabText: {
    fontSize: 13,
  },
  sectionSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  themeStudyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 14,
  },
  themeStudyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  themeStudyIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeStudyTitleGroup: {
    flex: 1,
    gap: 2,
  },
  themeStudyTitle: {
    fontSize: 17,
  },
  themeStudySub: {
    fontSize: 13,
  },
  passagesList: {
    gap: 8,
  },
  passageItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  passageItemInfo: {
    flex: 1,
    gap: 4,
    marginRight: 8,
  },
  passageItemRef: {
    fontSize: 14,
  },
  passageItemSummary: {
    fontSize: 13,
    lineHeight: 18,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  statsCard: {
    padding: 16,
  },
  rankCard: {
    padding: 14,
    borderRadius: 14,
  },
  rankRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rankTextGroup: {
    flex: 1,
    gap: 2,
  },
  rankTitle: {
    fontSize: 15,
  },
  rankSub: {
    fontSize: 12,
  },
  streakBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  streakBannerText: {
    fontSize: 13,
    flex: 1,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  statItem: {
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 18,
    marginTop: 2,
  },
  statLabel: {
    fontSize: 12,
  },
  sectionTitle: {
    fontSize: 18,
    marginTop: 6,
  },
  categoriesGrid: {
    gap: 12,
  },
  categoryCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 80,
    justifyContent: 'center',
    gap: 4,
  },
  categoryTitle: {
    fontSize: 17,
  },
  categorySub: {
    fontSize: 13,
  },
  historySection: {
    marginTop: 10,
    gap: 10,
  },
  historyList: {
    gap: 8,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  historyInfo: {
    flex: 1,
    marginRight: 8,
  },
  historyCategory: {
    fontSize: 14,
  },
  historyDate: {
    fontSize: 12,
    marginTop: 2,
  },
  scoreBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  scoreBadgeText: {
    fontSize: 13,
  },
  gameTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
  },
  exitButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  questionCounter: {
    fontSize: 15,
  },
  currentScoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  currentScoreText: {
    fontSize: 13,
  },
  questionCard: {
    padding: 20,
    borderRadius: 16,
  },
  questionText: {
    fontSize: 18,
    lineHeight: 26,
  },
  optionsList: {
    gap: 12,
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    minHeight: 56,
    gap: 12,
  },
  optionLetter: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  letterText: {
    fontSize: 14,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 22,
  },
  feedbackIcon: {
    marginLeft: 6,
  },
  explanationCard: {
    padding: 16,
    borderRadius: 14,
    gap: 6,
  },
  expHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  expHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  readRefBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
  },
  readRefBtnText: {
    fontSize: 12,
  },
  expRef: {
    fontSize: 14,
  },
  expText: {
    fontSize: 14,
    lineHeight: 20,
  },
  nextButton: {
    flexDirection: 'row',
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  nextButtonText: {
    fontSize: 16,
  },
  resultContainer: {
    flex: 1,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  resultCard: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
    padding: 28,
    gap: 12,
  },
  resultTitle: {
    fontSize: 24,
    marginTop: 8,
  },
  resultScore: {
    fontSize: 36,
  },
  resultSub: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  replayButton: {
    flexDirection: 'row',
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
    marginTop: 12,
    width: '100%',
  },
  replayText: {
    fontSize: 16,
  },
});
