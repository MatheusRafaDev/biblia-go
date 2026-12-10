import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { Card } from '@/src/shared/components/Card';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import {
  useReadingPlans,
  useReadingPlanProgress,
  usePlanDayReadings,
  useToggleDayCompleted,
  useDeleteCustomPlan,
} from '../hooks/useReadingPlan';
import { DEFAULT_PLANS } from '../data/defaultPlans';
import {
  ReadingNotificationService,
  REMINDER_ENABLED_KEY,
  REMINDER_TIME_KEY,
  REMINDER_PRESET_TIMES,
  parseReminderTime,
} from '../services/notificationService';
import { CANONICAL_BOOKS } from '@/src/shared/constants/books';
import { getEarnedMilestones, getNextMilestone } from '../utils/streakMilestones';
import { CreateCustomPlanModal } from './CreateCustomPlanModal';
import { DailyVerseModal } from '@/src/features/daily/components/DailyVerseModal';
import { getDailyVerse } from '@/src/features/daily/utils/getDailyVerse';
import { getDailyQuote } from '@/src/features/daily/utils/getDailyQuote';
import { useDatabase } from '@/src/shared/db/client';

function normalizeBookLookup(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function ReadingPlanScreen() {
  const theme = useAppTheme();
  const { settingsRepository } = useDatabase();
  const [activePlanId, setActivePlanId] = useState<string>('nt_90_days');
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState<string>('08:00');
  const [reminderFeedback, setReminderFeedback] = useState<string | null>(null);
  const [createPlanModalVisible, setCreatePlanModalVisible] = useState(false);
  const [dailyModalVisible, setDailyModalVisible] = useState(false);
  const [dailyCardTab, setDailyCardTab] = useState<'verse' | 'quote'>('verse');
  const [confirmDeletePlan, setConfirmDeletePlan] = useState(false);
  const goToPassage = useReaderStore((s) => s.goToPassage);
  const deleteCustomPlanMutation = useDeleteCustomPlan();
  const isCustomPlan = useMemo(
    () => !DEFAULT_PLANS.some((p) => p.id === activePlanId),
    [activePlanId]
  );

  useFocusEffect(
    useCallback(() => {
      if (!settingsRepository) return;
      let active = true;
      void Promise.all([
        settingsRepository.get('active_plan_id'),
        settingsRepository.get(REMINDER_ENABLED_KEY),
        settingsRepository.get(REMINDER_TIME_KEY),
      ])
        .then(([savedPlan, savedEnabled, savedTime]) => {
          if (!active) return;
          if (savedPlan) setActivePlanId(savedPlan);
          setReminderEnabled(savedEnabled === '1');
          if (savedTime) setReminderTime(savedTime);
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [settingsRepository])
  );

  const handleSelectPlan = (id: string) => {
    setActivePlanId(id);
    setConfirmDeletePlan(false);
    settingsRepository?.set('active_plan_id', id).catch(() => {});
  };

  const handleConfirmDeleteCustomPlan = async () => {
    const planToRemove = activePlanId;
    setConfirmDeletePlan(false);
    await deleteCustomPlanMutation.mutateAsync(planToRemove);
    handleSelectPlan('nt_90_days');
  };

  const todayVerse = useMemo(() => getDailyVerse(), []);
  const todayQuote = useMemo(() => getDailyQuote(), []);

  const { data: plans } = useReadingPlans();
  const { data: progress } = useReadingPlanProgress(activePlanId);
  const { data: dayReadings, isLoading } = usePlanDayReadings(activePlanId);
  const toggleDayMutation = useToggleDayCompleted(activePlanId);

  const streak = progress?.streak ?? 0;
  const earnedMilestones = useMemo(() => getEarnedMilestones(streak), [streak]);
  const latestMilestone = earnedMilestones[earnedMilestones.length - 1];
  const nextMilestoneInfo = useMemo(() => getNextMilestone(streak), [streak]);

  const nextUncompletedDay = useMemo(
    () => dayReadings?.find((d) => d.is_completed === 0) ?? dayReadings?.[0],
    [dayReadings]
  );

  const showReminderFeedback = (msg: string) => {
    setReminderFeedback(msg);
    setTimeout(() => setReminderFeedback(null), 3200);
  };

  const handleToggleReminder = async (val: boolean) => {
    if (val) {
      const { hour, minute } = parseReminderTime(reminderTime);
      const scheduledId = await ReadingNotificationService.scheduleDailyReminder(hour, minute);
      if (scheduledId) {
        setReminderEnabled(true);
        await settingsRepository?.set(REMINDER_ENABLED_KEY, '1');
        await settingsRepository?.set(REMINDER_TIME_KEY, reminderTime);
        showReminderFeedback(`Lembrete diário ativado para as ${reminderTime}.`);
      } else {
        setReminderEnabled(false);
        await settingsRepository?.set(REMINDER_ENABLED_KEY, '0');
        showReminderFeedback('Permissão de notificações não concedida neste dispositivo.');
      }
    } else {
      setReminderEnabled(false);
      await ReadingNotificationService.cancelDailyReminder();
      await settingsRepository?.set(REMINDER_ENABLED_KEY, '0');
      showReminderFeedback('Lembrete diário desativado.');
    }
  };

  const handleSelectReminderTime = async (timeStr: string) => {
    setReminderTime(timeStr);
    await settingsRepository?.set(REMINDER_TIME_KEY, timeStr);
    if (reminderEnabled) {
      const { hour, minute } = parseReminderTime(timeStr);
      await ReadingNotificationService.scheduleDailyReminder(hour, minute);
      showReminderFeedback(`Horário do lembrete atualizado para ${timeStr}.`);
    }
  };

  const handleTestNotification = async () => {
    const res = await ReadingNotificationService.sendTestDailyVerseNotification();
    showReminderFeedback(res.message);
  };

  const handleOpenPassage = (passageRef: string) => {
    // Extract book name and chapter from passageRef, e.g. "Mateus 1-3" or "Salmos 23"
    const match = passageRef.match(/^(.+?)\s+(\d+)/);
    if (match) {
      const normalizedBookName = normalizeBookLookup(match[1]);
      const rawChapter = Number(match[2]);
      const foundBook = CANONICAL_BOOKS.find(
        (b) =>
          normalizeBookLookup(b.name) === normalizedBookName ||
          normalizeBookLookup(b.abbrev) === normalizedBookName
      );
      if (foundBook) {
        const chapter = Math.min(Math.max(1, rawChapter), foundBook.chaptersCount);
        goToPassage(foundBook.id, chapter);
        router.navigate('/(tabs)/bible');
      }
    }
  };

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.container, { backgroundColor: theme.colors.background }]}>
      {/* Top Editorial Header */}
      <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
        <View>
          <Text
            style={{
              fontFamily: fonts.uiExtraBold,
              fontSize: 11,
              letterSpacing: 1.6,
              color: theme.colors.gold,
            }}
          >
            JORNADA DIÁRIA
          </Text>
          <Text
            style={{
              fontFamily: fonts.displayMedium,
              fontSize: 30,
              color: theme.colors.text,
              letterSpacing: -0.3,
            }}
          >
            Planos
          </Text>
        </View>
        <TouchableOpacity
          style={[
            styles.newPlanBtn,
            { backgroundColor: theme.colors.goldBg, borderColor: theme.colors.goldBorder, borderRadius: 22, minHeight: 44, paddingHorizontal: 14 },
          ]}
          onPress={() => setCreatePlanModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Criar novo plano de leitura personalizado"
        >
          <Ionicons name="add" size={18} color={theme.colors.goldText} />
          <Text style={[styles.newPlanBtnText, { color: theme.colors.goldText, fontFamily: fonts.uiExtraBold }]}>
            Novo plano
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Plan Switcher Tabs */}
        <View style={[styles.planTabs, { backgroundColor: theme.colors.surfaceMuted }]}>
          {plans?.map((plan) => {
            const isActive = plan.id === activePlanId;
            return (
              <TouchableOpacity
                key={plan.id}
                style={[
                  styles.planTabBtn,
                  isActive && [styles.planTabBtnActive, { backgroundColor: theme.colors.surface }],
                ]}
                onPress={() => handleSelectPlan(plan.id)}
                accessibilityRole="tab"
                accessibilityLabel={plan.title}
              >
                <Text
                  style={[
                    styles.planTabText,
                    {
                      color: isActive ? theme.colors.gold : theme.colors.textMuted,
                      fontFamily: isActive ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                    },
                  ]}
                >
                  {plan.total_days} Dias
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Hero Progress & Streak Card */}
        <Card variant="pastelGreen" style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View style={styles.heroTextGroup}>
              <Text style={[styles.heroPlanTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
                {plans?.find((p) => p.id === activePlanId)?.title ?? 'Plano de Leitura'}
              </Text>
              <Text style={[styles.heroSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                {progress?.completedDays ?? 0} de {progress?.totalDays ?? 0} dias concluídos
              </Text>
            </View>

            {/* Constancy Badge */}
            <View style={[styles.streakBadge, { backgroundColor: theme.colors.cardPastelYellow }]}>
              <Text style={[styles.streakText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                📖 {progress?.streak ?? 0} dias de constância
              </Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View style={[styles.progressBarTrack, { backgroundColor: theme.colors.surface }]}>
            <View
              style={[
                styles.progressBarFill,
                { width: `${Math.min(progress?.percent ?? 0, 100)}%`, backgroundColor: theme.colors.gold },
              ]}
            />
          </View>
          <Text style={[styles.percentLabel, { color: theme.colors.textMuted, fontFamily: 'Nunito_700Bold' }]}>
            {progress?.percent ?? 0}% Concluído
          </Text>

          {isCustomPlan && (
            <View style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
              {confirmDeletePlan ? (
                <>
                  <TouchableOpacity
                    style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: theme.colors.surface }}
                    onPress={() => setConfirmDeletePlan(false)}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: theme.colors.textSecondary, fontFamily: 'Nunito_700Bold', fontSize: 12 }}>
                      Cancelar
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: theme.colors.wine }}
                    onPress={() => void handleConfirmDeleteCustomPlan()}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: theme.isDark ? '#1C1917' : '#FFFFFF', fontFamily: 'Nunito_700Bold', fontSize: 12 }}>
                      Confirmar exclusão
                    </Text>
                  </TouchableOpacity>
                </>
              ) : (
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4 }}
                  onPress={() => setConfirmDeletePlan(true)}
                  accessibilityRole="button"
                  accessibilityLabel="Excluir plano personalizado"
                >
                  <Ionicons name="trash-outline" size={14} color={theme.colors.wine} />
                  <Text style={{ color: theme.colors.wine, fontFamily: 'Nunito_700Bold', fontSize: 12 }}>
                    Excluir plano personalizado
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Active Milestone & Next Target */}
          {latestMilestone && (
            <View style={[styles.milestoneRow, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <Text style={styles.milestoneIcon}>{latestMilestone.icon}</Text>
              <View style={styles.milestoneTextGroup}>
                <Text style={[styles.milestoneTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  {latestMilestone.title} ({latestMilestone.daysRequired} dias)
                </Text>
                <Text style={[styles.milestoneDesc, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                  {nextMilestoneInfo
                    ? `Faltam ${nextMilestoneInfo.daysRemaining} dias para ${nextMilestoneInfo.nextMilestone.title}`
                    : 'Plano concluído com perseverança na Palavra! ✨'}
                </Text>
              </View>
            </View>
          )}
        </Card>

        {/* Continue Reading Action Card */}
        {nextUncompletedDay && (
          <View
            style={[
              styles.continueCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.continueHeader}>
              <View style={[styles.continueDayBadge, { backgroundColor: theme.colors.primaryLight }]}>
                <Ionicons name="bookmark" size={13} color={theme.colors.gold} />
                <Text style={[styles.continueDayText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  Dia {nextUncompletedDay.day_number}
                </Text>
              </View>
              <Text style={[styles.continueHint, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                Sua leitura atual
              </Text>
            </View>

            <Text style={[styles.continuePassageTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              {nextUncompletedDay.passage_reference}
            </Text>

            <TouchableOpacity
              style={[styles.continueActionBtn, { backgroundColor: theme.colors.gold }]}
              onPress={() => handleOpenPassage(nextUncompletedDay.passage_reference)}
              accessibilityRole="button"
              accessibilityLabel={`Continuar leitura: Dia ${nextUncompletedDay.day_number}, ${nextUncompletedDay.passage_reference}`}
            >
              <Text style={[styles.continueActionBtnText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                Ler Agora na Bíblia
              </Text>
              <Ionicons name="arrow-forward" size={16} color={theme.colors.onGold} />
            </TouchableOpacity>
          </View>
        )}

        {/* Daily System Notification Reminder Card */}
        <Card variant="surface" style={styles.reminderCard}>
          <View style={styles.reminderTopRow}>
            <View style={styles.reminderInfo}>
              <Ionicons name="notifications-outline" size={24} color={theme.colors.gold} />
              <View style={styles.reminderTextGroup}>
                <Text style={[styles.reminderTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  Notificações do Sistema
                </Text>
                <Text style={[styles.reminderSub, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
                  {reminderEnabled
                    ? `Lembrete diário ativo às ${reminderTime}`
                    : `Receba o versículo e lembrete às ${reminderTime}`}
                </Text>
              </View>
            </View>

            <Switch
              value={reminderEnabled}
              onValueChange={(val) => void handleToggleReminder(val)}
              trackColor={{ false: theme.colors.border, true: theme.isDark ? '#5B4119' : '#FDE68A' }}
              thumbColor={reminderEnabled ? theme.colors.gold : '#F4F3F4'}
              accessibilityLabel="Ativar lembrete diário de leitura"
            />
          </View>

          {/* Time Preset Chips */}
          <View style={styles.reminderTimeRow}>
            {REMINDER_PRESET_TIMES.map((timeOption) => {
              const selected = reminderTime === timeOption;
              return (
                <TouchableOpacity
                  key={timeOption}
                  style={[
                    styles.timeChip,
                    {
                      backgroundColor: selected ? theme.colors.gold : theme.colors.surfaceMuted,
                      borderColor: selected ? theme.colors.gold : theme.colors.border,
                    },
                  ]}
                  onPress={() => void handleSelectReminderTime(timeOption)}
                  accessibilityRole="button"
                  accessibilityLabel={`Definir horário do lembrete para ${timeOption}`}
                >
                  <Text
                    style={[
                      styles.timeChipText,
                      {
                        color: selected ? theme.colors.onGold : theme.colors.textSecondary,
                        fontFamily: selected ? 'Nunito_800ExtraBold' : 'Nunito_600SemiBold',
                      },
                    ]}
                  >
                    {timeOption}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.reminderFooterRow}>
            <TouchableOpacity
              style={[
                styles.testNotifBtn,
                { backgroundColor: theme.colors.goldBg, borderColor: theme.colors.goldBorder },
              ]}
              onPress={() => void handleTestNotification()}
              accessibilityRole="button"
              accessibilityLabel="Enviar notificação de teste no sistema"
            >
              <Ionicons name="paper-plane-outline" size={15} color={theme.colors.goldText} />
              <Text style={[styles.testNotifText, { color: theme.colors.goldText, fontFamily: 'Nunito_700Bold' }]}>
                Testar notificação agora
              </Text>
            </TouchableOpacity>
          </View>

          {reminderFeedback && (
            <Text style={[styles.reminderFeedbackText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
              {reminderFeedback}
            </Text>
          )}
        </Card>

        {/* Daily Devotional & Verse/Quote of the Day Card */}
        <View
          style={[
            styles.dailyVerseCard,
            { backgroundColor: theme.colors.cardPastelYellow, borderColor: theme.colors.border },
          ]}
        >
          <View style={styles.dailyVerseTop}>
            <View style={styles.dailyTabsInline}>
              <TouchableOpacity
                style={[
                  styles.dailyTabInlineBtn,
                  dailyCardTab === 'verse' && styles.dailyTabInlineBtnActive,
                ]}
                onPress={() => setDailyCardTab('verse')}
                accessibilityRole="tab"
                accessibilityState={{ selected: dailyCardTab === 'verse' }}
                accessibilityLabel="Exibir versículo do dia"
              >
                <Ionicons name="sunny" size={13} color={theme.colors.goldText} />
                <Text style={[styles.dailyTabInlineText, { color: theme.colors.goldText, fontFamily: 'Nunito_700Bold' }]}>
                  Versículo
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.dailyTabInlineBtn,
                  dailyCardTab === 'quote' && styles.dailyTabInlineBtnActive,
                ]}
                onPress={() => setDailyCardTab('quote')}
                accessibilityRole="tab"
                accessibilityState={{ selected: dailyCardTab === 'quote' }}
                accessibilityLabel="Exibir frase do dia"
              >
                <Ionicons name="chatbubble-ellipses-outline" size={13} color={theme.colors.goldText} />
                <Text style={[styles.dailyTabInlineText, { color: theme.colors.goldText, fontFamily: 'Nunito_700Bold' }]}>
                  Frase do Dia
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => setDailyModalVisible(true)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              accessibilityRole="button"
              accessibilityLabel={`Abrir ${dailyCardTab === 'verse' ? 'versículo do dia' : 'frase do dia'}`}
            >
              <Ionicons name="chevron-forward" size={18} color={theme.colors.goldText} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.85}
            onPress={() => setDailyModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel={`Abrir ${dailyCardTab === 'verse' ? 'versículo do dia' : 'frase do dia'}`}
          >
            {dailyCardTab === 'verse' ? (
              <>
                <Text
                  style={[styles.dailyVerseText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}
                  numberOfLines={2}
                >
                  &ldquo;{todayVerse.text}&rdquo;
                </Text>
                <Text style={[styles.dailyVerseRef, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  {todayVerse.bookName} {todayVerse.chapter}:{todayVerse.verse} • Toque para ver reflexão e oração ✨
                </Text>
              </>
            ) : (
              <>
                <Text
                  style={[styles.dailyVerseText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}
                  numberOfLines={2}
                >
                  &ldquo;{todayQuote.quote}&rdquo;
                </Text>
                <Text style={[styles.dailyVerseRef, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  — {todayQuote.author}{todayQuote.source ? ` (${todayQuote.source})` : ''} • Toque para ver reflexão ✨
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Days Checklist */}
        <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
          Cronograma de Leitura
        </Text>

        {isLoading ? (
          <ActivityIndicator size="large" color={theme.colors.gold} style={styles.loading} />
        ) : (
          <View style={styles.daysList}>
            {dayReadings?.map((item) => {
              const isDone = item.is_completed === 1;
              return (
                <View
                  key={item.id}
                  style={[
                    styles.dayRow,
                    {
                      backgroundColor: isDone ? theme.colors.cardPastelGreen : theme.colors.surface,
                      borderColor: isDone ? (theme.isDark ? '#065F46' : '#A7F3D0') : theme.colors.border,
                    },
                  ]}
                >
                  {/* Left: Checkbox */}
                  <TouchableOpacity
                    style={[
                      styles.checkbox,
                      {
                        backgroundColor: isDone ? theme.colors.gold : 'transparent',
                        borderColor: isDone ? theme.colors.gold : theme.colors.border,
                      },
                    ]}
                    onPress={() => toggleDayMutation.mutate(item.day_number)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isDone }}
                    accessibilityLabel={`Marcar dia ${item.day_number} como lido`}
                  >
                    {isDone && <Ionicons name="checkmark" size={16} color={theme.colors.onGold} />}
                  </TouchableOpacity>

                  {/* Middle: Day info and Passage reference */}
                  <TouchableOpacity
                    style={styles.dayInfo}
                    onPress={() => handleOpenPassage(item.passage_reference)}
                    accessibilityRole="button"
                    accessibilityLabel={`Ler dia ${item.day_number}: ${item.passage_reference}`}
                  >
                    <Text style={[styles.dayBadge, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                      Dia {item.day_number}
                    </Text>
                    <Text
                      style={[
                        styles.passageName,
                        {
                          color: theme.colors.text,
                          fontFamily: 'Nunito_600SemiBold',
                          textDecorationLine: isDone ? 'line-through' : 'none',
                        },
                      ]}
                    >
                      {item.passage_reference}
                    </Text>
                  </TouchableOpacity>

                  {/* Right: Open in Reader arrow */}
                  <TouchableOpacity
                    style={styles.openBtn}
                    onPress={() => handleOpenPassage(item.passage_reference)}
                    accessibilityRole="button"
                    accessibilityLabel="Abrir no leitor"
                  >
                    <Ionicons name="book-outline" size={20} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>

      <CreateCustomPlanModal
        visible={createPlanModalVisible}
        onClose={() => setCreatePlanModalVisible(false)}
        onPlanCreated={(newPlanId) => handleSelectPlan(newPlanId)}
      />

      <DailyVerseModal
        visible={dailyModalVisible}
        initialTab={dailyCardTab}
        onClose={() => setDailyModalVisible(false)}
      />
    </SafeAreaView>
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
    fontSize: 22,
  },
  newPlanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
  },
  newPlanBtnText: {
    fontSize: 13,
  },
  content: {
    padding: 16,
    gap: 16,
    paddingBottom: 40,
  },
  planTabs: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
  },
  planTabBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  planTabBtnActive: {
    elevation: 2,
  },
  planTabText: {
    fontSize: 14,
  },
  heroCard: {
    padding: 18,
    gap: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  heroTextGroup: {
    flex: 1,
    minWidth: 160,
  },
  heroPlanTitle: {
    fontSize: 18,
  },
  heroSub: {
    fontSize: 13,
    marginTop: 2,
  },
  streakBadge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
  },
  streakText: {
    fontSize: 13,
  },
  progressBarTrack: {
    height: 10,
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
  },
  percentLabel: {
    fontSize: 12,
    textAlign: 'right',
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 4,
  },
  milestoneIcon: {
    fontSize: 24,
  },
  milestoneTextGroup: {
    flex: 1,
    gap: 2,
  },
  milestoneTitle: {
    fontSize: 13,
  },
  milestoneDesc: {
    fontSize: 11,
  },
  continueCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 18,
    gap: 10,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
  },
  continueHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  continueDayBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  continueDayText: {
    fontSize: 12,
  },
  continueHint: {
    fontSize: 12,
  },
  continuePassageTitle: {
    fontSize: 20,
    marginTop: 2,
  },
  continueActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  continueActionBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
  },
  reminderCard: {
    flexDirection: 'column',
    padding: 16,
    gap: 12,
  },
  reminderTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reminderTimeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  timeChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
  },
  timeChipText: {
    fontSize: 12,
  },
  reminderFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  testNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 38,
  },
  testNotifText: {
    fontSize: 13,
  },
  reminderFeedbackText: {
    fontSize: 12,
  },
  reminderInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 8,
  },
  reminderTextGroup: {
    gap: 2,
  },
  reminderTitle: {
    fontSize: 15,
  },
  reminderSub: {
    fontSize: 12,
  },
  dailyVerseCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    gap: 8,
  },
  dailyVerseTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dailyTabsInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dailyTabInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  dailyTabInlineBtnActive: {
    backgroundColor: 'rgba(180, 83, 9, 0.12)',
  },
  dailyTabInlineText: {
    fontSize: 12,
  },
  dailyVerseBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dailyVerseBadgeText: {
    fontSize: 13,
  },
  dailyVerseText: {
    fontSize: 15,
    fontStyle: 'italic',
    lineHeight: 22,
  },
  dailyVerseRef: {
    fontSize: 12,
  },
  sectionTitle: {
    fontSize: 18,
    marginTop: 8,
  },
  loading: {
    marginVertical: 24,
  },
  daysList: {
    gap: 10,
  },
  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 60,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  dayInfo: {
    flex: 1,
  },
  dayBadge: {
    fontSize: 12,
  },
  passageName: {
    fontSize: 16,
    marginTop: 2,
  },
  openBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

