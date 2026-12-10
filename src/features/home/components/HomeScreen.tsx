import React, { useMemo, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme, useThemeStore } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { CANONICAL_BOOKS } from '@/src/shared/constants/books';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { useDatabase } from '@/src/shared/db/client';
import { useCurrentBook } from '@/src/features/reader/hooks/useBibleReader';
import {
  useReadingPlans,
  useReadingPlanProgress,
  usePlanDayReadings,
} from '@/src/features/plan/hooks/useReadingPlan';
import { getDailyVerse, formatDailyVerseShare } from '@/src/features/daily/utils/getDailyVerse';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';
import { speakText, stopSpeaking } from '@/src/shared/utils/speechHelper';
import { DailyVerseModal } from '@/src/features/daily/components/DailyVerseModal';
import { AiAssistantModal } from '@/src/features/reader/components/AiAssistantModal';

const WEEKDAY_INITIALS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function formatPtBrDate(date: Date): string {
  const weekdays = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const months = [
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
  ];
  return `${weekdays[date.getDay()]}, ${date.getDate()} de ${months[date.getMonth()]}`;
}

export function HomeScreen() {
  const theme = useAppTheme();
  const toggleDarkMode = useThemeStore((s) => s.toggleDarkMode);
  const { settingsRepository } = useDatabase();
  const user = useAuthStore((s) => s.user);
  const currentBook = useCurrentBook();
  const currentChapter = useReaderStore((s) => s.currentChapter);
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const targetVerse = useReaderStore((s) => s.targetVerse);
  const recentPassages = useReaderStore((s) => s.recentPassages);
  const goToPassage = useReaderStore((s) => s.goToPassage);

  const recentChips = useMemo(() => {
    return recentPassages
      .map((rp) => {
        const book = CANONICAL_BOOKS.find((b) => b.id === rp.bookId);
        return book ? { ...rp, bookName: book.name } : null;
      })
      .filter((item): item is { bookId: number; chapter: number; timestamp: number; bookName: string } => item !== null)
      .slice(0, 6);
  }, [recentPassages]);

  const [dailyModalVisible, setDailyModalVisible] = useState(false);
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [speakingVerse, setSpeakingVerse] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(false);
  const [localProfileName, setLocalProfileName] = useState<string | null>(null);
  const [savedActivePlanId, setSavedActivePlanId] = useState<string | null>(null);

  const [now, setNow] = useState<Date>(() => new Date());

  useFocusEffect(
    useCallback(() => {
      const freshNow = new Date();
      setNow((prev) =>
        prev.toDateString() !== freshNow.toDateString() || prev.getHours() !== freshNow.getHours()
          ? freshNow
          : prev
      );
      if (!settingsRepository) return;
      let active = true;
      void Promise.all([
        settingsRepository.get('local_profile_name'),
        settingsRepository.get('active_plan_id'),
      ])
        .then(([name, planId]) => {
          if (!active) return;
          const cleanedName = name?.trim() ?? '';
          setLocalProfileName(
            cleanedName.length > 0 && cleanedName !== 'Leitor da Palavra' ? cleanedName : null
          );
          if (planId) setSavedActivePlanId(planId);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [settingsRepository])
  );

  const dailyVerse = useMemo(() => getDailyVerse(now), [now]);

  const { data: plans } = useReadingPlans();
  const activePlan = useMemo(() => {
    if (!plans || plans.length === 0) return undefined;
    if (savedActivePlanId) {
      const matched = plans.find((p) => p.id === savedActivePlanId);
      if (matched) return matched;
    }
    return plans[0];
  }, [plans, savedActivePlanId]);
  const activePlanId = activePlan?.id ?? savedActivePlanId ?? 'nt_90_days';
  const { data: planProgress } = useReadingPlanProgress(activePlanId);
  const { data: planDays } = usePlanDayReadings(activePlanId);

  const effectiveName = localProfileName ?? user?.name ?? null;
  const firstName = effectiveName?.trim().split(/\s+/)[0];
  const greetingText = firstName ? `${getGreeting(now)}, ${firstName}` : getGreeting(now);
  const dateHeading = formatPtBrDate(now);

  const streakDays = planProgress?.streak ?? 0;
  const completedCount = planProgress?.completedDays ?? 0;
  const totalDays = planProgress?.totalDays ?? activePlan?.total_days ?? 90;
  const currentDayNum = Math.min(completedCount + 1, totalDays);
  const progressPercent = Math.min(100, Math.max(0, planProgress?.percent ?? 0));

  const todayReading = useMemo(() => {
    if (!planDays || planDays.length === 0) return null;
    return planDays.find((d) => d.is_completed === 0) ?? planDays[planDays.length - 1];
  }, [planDays]);

  // Build 7-day rolling window around current progress
  const weekWindow = useMemo(() => {
    const startIdx = Math.max(0, Math.floor((currentDayNum - 1) / 7) * 7);
    return WEEKDAY_INITIALS.map((label, idx) => {
      const dayIndex = startIdx + idx;
      const dayRow = planDays?.[dayIndex];
      const isDone = dayRow ? dayRow.is_completed === 1 : false;
      const isToday = dayRow ? dayRow.day_number === (todayReading?.day_number ?? currentDayNum) : idx === 0;
      return { label, isDone, isToday, key: `${label}-${idx}` };
    });
  }, [planDays, currentDayNum, todayReading]);

  const handleOpenDailyVerseInReader = () => {
    goToPassage(dailyVerse.bookId, dailyVerse.chapter, dailyVerse.verse);
    router.navigate('/(tabs)/bible');
  };

  const handleSpeakDailyVerse = () => {
    if (speakingVerse) {
      void stopSpeaking();
      setSpeakingVerse(false);
      return;
    }

    setSpeakingVerse(true);
    void speakText(
      `${dailyVerse.text}. ${dailyVerse.bookName}, capítulo ${dailyVerse.chapter}, versículo ${dailyVerse.verse}.`,
      {
        language: 'pt-BR',
        onDone: () => setSpeakingVerse(false),
        onStopped: () => setSpeakingVerse(false),
        onError: () => setSpeakingVerse(false),
      }
    );
  };

  const handleShareDailyVerse = async () => {
    const formatted = formatDailyVerseShare(dailyVerse);
    await copyOrShareText(formatted, `${dailyVerse.bookName} ${dailyVerse.chapter}:${dailyVerse.verse}`);
    setShareFeedback(true);
    setTimeout(() => setShareFeedback(false), 2400);
  };

  const handleContinueReading = () => {
    router.navigate('/(tabs)/bible');
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Greeting & Date Header */}
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <Text style={[styles.greetingText, { color: theme.colors.textMuted }]}>
              {greetingText}
            </Text>
            <Text style={[styles.dateHeading, { color: theme.colors.text }]} numberOfLines={1}>
              {dateHeading}
            </Text>
          </View>

          <View style={styles.headerRightActions}>
            <TouchableOpacity
              style={[
                styles.themeQuickBtn,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
              onPress={() => toggleDarkMode(theme.isDark)}
              accessibilityRole="button"
              accessibilityLabel={theme.isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            >
              <Ionicons
                name={theme.isDark ? 'sunny-outline' : 'moon-outline'}
                size={20}
                color={theme.colors.gold}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.streakPill, { backgroundColor: theme.colors.goldBg }]}
              onPress={() => router.navigate('/(tabs)/plan')}
              accessibilityRole="button"
              accessibilityLabel={`Sequência atual: ${streakDays} dias`}
            >
              <Ionicons name="flame-outline" size={18} color={theme.colors.goldText} />
              <Text style={[styles.streakText, { color: theme.colors.goldText }]}>
                {streakDays} {streakDays === 1 ? 'dia' : 'dias'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Share Toast */}
        {shareFeedback && (
          <View
            style={[
              styles.toastBanner,
              { backgroundColor: theme.colors.cardPastelGreen, borderColor: theme.colors.border },
            ]}
          >
            <Ionicons name="checkmark-circle" size={16} color={theme.colors.cardPastelGreenText} />
            <Text style={[styles.toastText, { color: theme.colors.cardPastelGreenText }]}>
              Versículo do dia pronto para compartilhar!
            </Text>
          </View>
        )}

        {/* Versículo do Dia Hero Card */}
        <View
          style={[
            styles.verseCard,
            {
              backgroundColor: theme.colors.goldBg,
              borderColor: theme.colors.goldBorder,
            },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.88}
            onPress={() => setDailyModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Versículo do dia: ${dailyVerse.text}, ${dailyVerse.bookName} ${dailyVerse.chapter}:${dailyVerse.verse}`}
          >
            <View style={styles.verseCardHeader}>
              <Text style={[styles.eyebrowGold, { color: theme.colors.goldText }]}>
                VERSÍCULO DO DIA
              </Text>
              <Text style={[styles.translationBadge, { color: theme.colors.goldText }]}>
                {currentTranslation}
              </Text>
            </View>

            <Text style={[styles.verseQuote, { color: theme.colors.text }]}>
              {`“${dailyVerse.text}”`}
            </Text>
          </TouchableOpacity>

          <View style={styles.verseCardFooter}>
            <TouchableOpacity
              onPress={handleOpenDailyVerseInReader}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Abrir ${dailyVerse.bookName} ${dailyVerse.chapter}:${dailyVerse.verse} no leitor`}
            >
              <Text style={[styles.verseReference, { color: theme.colors.goldText }]}>
                {dailyVerse.bookName} {dailyVerse.chapter}:{dailyVerse.verse}
              </Text>
            </TouchableOpacity>

            <View style={styles.verseActions}>
              <TouchableOpacity
                style={[
                  styles.circleActionBtn,
                  {
                    backgroundColor: theme.isDark ? theme.colors.surface : '#FFFFFF',
                    borderColor: theme.colors.goldBorder,
                    borderWidth: 1,
                  },
                ]}
                onPress={handleSpeakDailyVerse}
                accessibilityRole="button"
                accessibilityLabel="Ouvir versículo do dia"
              >
                <Ionicons
                  name={speakingVerse ? 'stop' : 'play'}
                  size={18}
                  color={theme.colors.goldText}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.circleActionBtn, { backgroundColor: theme.colors.gold }]}
                onPress={handleShareDailyVerse}
                accessibilityRole="button"
                accessibilityLabel="Compartilhar versículo do dia"
              >
                <Ionicons name="share-outline" size={19} color={theme.colors.onGold} />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Continuar Leitura Card */}
        <View
          style={[
            styles.surfaceCard,
            styles.continueCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <View style={[styles.bookIconBox, { backgroundColor: theme.colors.surfaceMuted }]}>
            <Ionicons name="book-outline" size={23} color={theme.colors.gold} />
          </View>

          <View style={styles.continueTextCol}>
            <Text style={[styles.captionMuted, { color: theme.colors.textMuted }]}>
              Continuar leitura
            </Text>
            <Text style={[styles.continuePassage, { color: theme.colors.text }]} numberOfLines={1}>
              {currentBook.name} {currentChapter}
              {targetVerse ? ` · v. ${targetVerse}` : ''}
            </Text>
          </View>

          <TouchableOpacity
            style={[styles.primaryPillBtn, { backgroundColor: theme.colors.gold }]}
            onPress={handleContinueReading}
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${currentBook.name} ${currentChapter}`}
          >
            <Text style={[styles.primaryPillText, { color: theme.colors.onGold }]}>Abrir</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Passages Quick Strip */}
        {recentChips.length > 1 && (
          <View style={styles.recentStripBlock}>
            <Text style={[styles.recentStripLabel, { color: theme.colors.textMuted }]}>
              LEITURAS RECENTES
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.recentStripScroll}
            >
              {recentChips.map((item) => {
                const isCurrent = item.bookId === currentBook.id && item.chapter === currentChapter;
                return (
                  <TouchableOpacity
                    key={`${item.bookId}-${item.chapter}`}
                    style={[
                      styles.recentStripChip,
                      {
                        backgroundColor: isCurrent ? theme.colors.goldBg : theme.colors.surface,
                        borderColor: isCurrent ? theme.colors.goldBorder : theme.colors.border,
                      },
                    ]}
                    onPress={() => {
                      goToPassage(item.bookId, item.chapter);
                      router.navigate('/(tabs)/bible');
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Abrir leitura recente ${item.bookName} ${item.chapter}`}
                  >
                    <Ionicons
                      name="time-outline"
                      size={13}
                      color={isCurrent ? theme.colors.goldText : theme.colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.recentStripChipText,
                        { color: isCurrent ? theme.colors.goldText : theme.colors.textSecondary },
                      ]}
                    >
                      {item.bookName} {item.chapter}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        )}

        {/* Active Reading Plan Card */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => router.navigate('/(tabs)/plan')}
          style={[
            styles.surfaceCard,
            styles.planCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Abrir plano de leitura ${activePlan?.title ?? 'Plano ativo'}`}
        >
          <View style={styles.planHeaderRow}>
            <Text style={[styles.planTitle, { color: theme.colors.text }]} numberOfLines={1}>
              {activePlan?.title ?? 'Novo Testamento em 90 Dias'}
            </Text>
            <Text style={[styles.planDayMeta, { color: theme.colors.textMuted }]}>
              Dia {currentDayNum} de {totalDays}
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: theme.colors.surfaceMuted }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.colors.gold,
                  width: `${Math.max(progressPercent, completedCount > 0 ? 6 : 0)}%`,
                },
              ]}
            />
          </View>

          <View style={styles.weekRow}>
            {weekWindow.map((day) => (
              <View key={day.key} style={styles.dayCol}>
                <View
                  style={[
                    styles.dayCircle,
                    day.isDone
                      ? { backgroundColor: theme.colors.gold }
                      : day.isToday
                        ? { borderWidth: 2, borderColor: theme.colors.gold }
                        : { borderWidth: 1, borderColor: theme.colors.border },
                  ]}
                >
                  {day.isDone && (
                    <Ionicons name="checkmark" size={14} color={theme.colors.onGold} />
                  )}
                </View>
                <Text
                  style={[
                    styles.dayLabel,
                    {
                      color: day.isToday ? theme.colors.gold : theme.colors.textMuted,
                      fontFamily: day.isToday ? fonts.uiExtraBold : fonts.uiBold,
                    },
                  ]}
                >
                  {day.label}
                </Text>
              </View>
            ))}
          </View>

          <Text style={[styles.todayReadingText, { color: theme.colors.textSecondary }]}>
            Hoje:{' '}
            <Text style={{ color: theme.colors.text, fontFamily: fonts.uiExtraBold }}>
              {todayReading?.passage_reference ?? 'Mateus 1–3'}
            </Text>
            {' · 4 min'}
          </Text>
        </TouchableOpacity>

        {/* 3 Quick-Action Pastel Cards */}
        <View style={styles.quickGrid}>
          <TouchableOpacity
            style={[styles.quickCard, { backgroundColor: theme.colors.cardPastelBlue }]}
            onPress={() => setAiModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Buscar por tema bíblico"
          >
            <Text style={[styles.quickCardText, { color: theme.colors.cardPastelBlueText }]}>
              Buscar por tema
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickCard, { backgroundColor: theme.colors.cardPastelGreen }]}
            onPress={() => router.push('/(tabs)/compare')}
            accessibilityRole="button"
            accessibilityLabel="Comparar versões da Bíblia"
          >
            <Text style={[styles.quickCardText, { color: theme.colors.cardPastelGreenText }]}>
              Comparar versões
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.quickCard, { backgroundColor: theme.colors.cardPastelPurple }]}
            onPress={() => router.push('/(tabs)/quiz')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Quiz do dia"
          >
            <Text style={[styles.quickCardText, { color: theme.colors.cardPastelPurpleText }]}>
              Quiz do dia
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <DailyVerseModal
        visible={dailyModalVisible}
        initialTab="verse"
        onClose={() => setDailyModalVisible(false)}
      />

      <AiAssistantModal visible={aiModalVisible} onClose={() => setAiModalVisible(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 32,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  themeQuickBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerLeft: {
    flex: 1,
    minWidth: 0,
  },
  greetingText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
  dateHeading: {
    fontFamily: fonts.displayMedium,
    fontSize: 28,
    letterSpacing: -0.3,
    marginTop: 2,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  streakText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14,
  },
  toastBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  toastText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
  verseCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingTop: 22,
    paddingHorizontal: 22,
    paddingBottom: 18,
    gap: 14,
  },
  verseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  eyebrowGold: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
    letterSpacing: 1.6,
  },
  translationBadge: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
  },
  verseQuote: {
    fontFamily: fonts.scriptureRegular,
    fontSize: 23,
    lineHeight: 32,
  },
  verseCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  verseReference: {
    fontFamily: fonts.scriptureItalic,
    fontSize: 16,
  },
  verseActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  circleActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surfaceCard: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 18,
  },
  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  bookIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  continueTextCol: {
    flex: 1,
    minWidth: 0,
  },
  captionMuted: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
  continuePassage: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 20,
    marginTop: 2,
  },
  primaryPillBtn: {
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryPillText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14,
  },
  planCard: {
    gap: 12,
  },
  planHeaderRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  planTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 19,
    flex: 1,
  },
  planDayMeta: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
  progressTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: 8,
    borderRadius: 4,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCol: {
    alignItems: 'center',
    gap: 4,
  },
  dayCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayLabel: {
    fontSize: 12,
  },
  todayReadingText: {
    fontFamily: fonts.uiRegular,
    fontSize: 14,
  },
  quickGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  quickCard: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    minHeight: 62,
    justifyContent: 'center',
  },
  quickCardText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 13,
    lineHeight: 17,
  },
  recentStripBlock: {
    gap: 8,
  },
  recentStripLabel: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11,
    letterSpacing: 1.4,
    paddingHorizontal: 2,
  },
  recentStripScroll: {
    gap: 8,
    paddingRight: 4,
  },
  recentStripChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    minHeight: 36,
  },
  recentStripChipText: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
});
