import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Switch,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useAppTheme, useThemeStore, ColorModePreference } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { useDatabase } from '@/src/shared/db/client';
import { MonthlyReadingStats } from '@/src/shared/db/repositories/readingHistoryRepository';
import { BibleGoLogo } from '@/src/shared/components/BibleGoLogo';
import { CloudSyncModal } from '@/src/features/reader/components/CloudSyncModal';
import { TranslationPickerModal } from '@/src/features/reader/components/TranslationPickerModal';
import { FavoritesModal } from '@/src/features/reader/components/FavoritesModal';
import {
  ReadingNotificationService,
  REMINDER_ENABLED_KEY,
  REMINDER_TIME_KEY,
  REMINDER_PRESET_TIMES,
  parseReminderTime,
} from '@/src/features/plan/services/notificationService';

const LOCAL_NAME_SETTING_KEY = 'local_profile_name';

const THEME_MODES: {
  id: ColorModePreference;
  label: string;
  icon: 'sunny-outline' | 'moon-outline' | 'phone-portrait-outline';
}[] = [
  { id: 'light', label: 'Papel', icon: 'sunny-outline' },
  { id: 'dark', label: 'Vigília', icon: 'moon-outline' },
  { id: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
];

export function ProfileScreen() {
  const theme = useAppTheme();
  const themePreference = useThemeStore((s) => s.preference);
  const setThemePreference = useThemeStore((s) => s.setPreference);

  const { readingHistoryRepository, settingsRepository } = useDatabase();

  const fontSize = useReaderStore((s) => s.fontSize);
  const setFontSize = useReaderStore((s) => s.setFontSize);
  const fontFamilyPreference = useReaderStore((s) => s.fontFamilyPreference);
  const setFontFamilyPreference = useReaderStore((s) => s.setFontFamilyPreference);
  const redLetterEnabled = useReaderStore((s) => s.redLetterEnabled);
  const setRedLetterEnabled = useReaderStore((s) => s.setRedLetterEnabled);
  const currentTranslation = useReaderStore((s) => s.currentTranslation);

  const [localName, setLocalName] = useState('Leitor da Palavra');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [backupModalVisible, setBackupModalVisible] = useState(false);
  const [translationModalVisible, setTranslationModalVisible] = useState(false);
  const [favoritesModalVisible, setFavoritesModalVisible] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState('08:00');
  const [notifFeedback, setNotifFeedback] = useState<string | null>(null);
  const [monthlyStats, setMonthlyStats] = useState<MonthlyReadingStats>({
    chaptersThisMonth: 0,
    uniqueBooksThisMonth: 0,
    activeDaysThisMonth: 0,
    recentEntries: [],
  });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (settingsRepository) {
        void Promise.all([
          settingsRepository.get(LOCAL_NAME_SETTING_KEY),
          settingsRepository.get(REMINDER_ENABLED_KEY),
          settingsRepository.get(REMINDER_TIME_KEY),
        ]).then(([savedName, savedNotifEnabled, savedNotifTime]) => {
          if (!active) return;
          if (savedName && savedName.trim().length > 0) {
            setLocalName(savedName.trim());
          }
          setReminderEnabled(savedNotifEnabled === '1');
          if (savedNotifTime) setReminderTime(savedNotifTime);
        });
      }
      if (readingHistoryRepository) {
        void readingHistoryRepository.getMonthlyStats().then((stats) => {
          if (active) setMonthlyStats(stats);
        });
      }
      return () => {
        active = false;
      };
    }, [settingsRepository, readingHistoryRepository])
  );

  const showNotifFeedback = (msg: string) => {
    setNotifFeedback(msg);
    setTimeout(() => setNotifFeedback(null), 3200);
  };

  const handleToggleSystemReminder = async (val: boolean) => {
    if (val) {
      const { hour, minute } = parseReminderTime(reminderTime);
      const id = await ReadingNotificationService.scheduleDailyReminder(hour, minute);
      if (id) {
        setReminderEnabled(true);
        await settingsRepository?.set(REMINDER_ENABLED_KEY, '1');
        await settingsRepository?.set(REMINDER_TIME_KEY, reminderTime);
        showNotifFeedback(`Notificação diária agendada para as ${reminderTime}.`);
      } else {
        setReminderEnabled(false);
        await settingsRepository?.set(REMINDER_ENABLED_KEY, '0');
        showNotifFeedback('Permissão de notificações não concedida no sistema.');
      }
    } else {
      setReminderEnabled(false);
      await ReadingNotificationService.cancelDailyReminder();
      await settingsRepository?.set(REMINDER_ENABLED_KEY, '0');
      showNotifFeedback('Notificações diárias desativadas.');
    }
  };

  const handleSelectNotifTime = async (timeStr: string) => {
    setReminderTime(timeStr);
    await settingsRepository?.set(REMINDER_TIME_KEY, timeStr);
    if (reminderEnabled) {
      const { hour, minute } = parseReminderTime(timeStr);
      await ReadingNotificationService.scheduleDailyReminder(hour, minute);
      showNotifFeedback(`Horário atualizado para ${timeStr}.`);
    }
  };

  const handleTestSystemNotification = async () => {
    const res = await ReadingNotificationService.sendTestDailyVerseNotification();
    showNotifFeedback(res.message);
  };

  const handleSaveLocalName = async () => {
    const cleaned = nameDraft.trim() || 'Leitor da Palavra';
    setLocalName(cleaned);
    setEditingName(false);
    await settingsRepository?.set(LOCAL_NAME_SETTING_KEY, cleaned);
  };

  const initials = localName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'BG';

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: theme.colors.gold }]}>PERFIL LOCAL & AJUSTES</Text>
          <Text style={[styles.title, { color: theme.colors.text }]}>Perfil</Text>
        </View>

        {/* Local Profile Card (Zero Account / Zero API) */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <View style={styles.accountRow}>
            <View style={[styles.avatarCircle, { backgroundColor: theme.colors.goldBg }]}>
              <Text style={[styles.avatarText, { color: theme.colors.goldText }]}>{initials}</Text>
            </View>
            <View style={styles.accountInfo}>
              <Text style={[styles.accountName, { color: theme.colors.text }]}>{localName}</Text>
              <Text style={[styles.accountSub, { color: theme.colors.textMuted }]}>
                100% offline no dispositivo · sem conta externa
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => {
                setNameDraft(localName);
                setEditingName((prev) => !prev);
              }}
              style={styles.editIconBtn}
              accessibilityRole="button"
              accessibilityLabel="Editar nome do perfil local"
            >
              <Ionicons name="create-outline" size={20} color={theme.colors.gold} />
            </TouchableOpacity>
          </View>

          {editingName && (
            <View style={styles.nameEditorBox}>
              <TextInput
                value={nameDraft}
                onChangeText={setNameDraft}
                placeholder="Seu nome no aplicativo"
                placeholderTextColor={theme.colors.textMuted}
                style={[
                  styles.nameInput,
                  {
                    color: theme.colors.text,
                    borderColor: theme.colors.border,
                    backgroundColor: theme.colors.surfaceMuted,
                  },
                ]}
              />
              <TouchableOpacity
                style={[styles.primaryPillBtn, { backgroundColor: theme.colors.gold }]}
                onPress={() => void handleSaveLocalName()}
                accessibilityRole="button"
              >
                <Text style={[styles.primaryPillText, { color: theme.colors.onGold }]}>Salvar nome</Text>
              </TouchableOpacity>
            </View>
          )}

          <TouchableOpacity
            style={[styles.primaryPillBtn, { backgroundColor: theme.colors.gold }]}
            onPress={() => setBackupModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Exportar ou restaurar backup local em arquivo JSON"
          >
            <Ionicons name="file-tray-full-outline" size={18} color={theme.colors.onGold} />
            <Text style={[styles.primaryPillText, { color: theme.colors.onGold }]}>
              Backup & Restauração (.json)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Monthly Reading Activity Card */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            ATIVIDADE DO MÊS
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <View style={styles.statsGrid}>
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: theme.colors.gold }]}>
                  {monthlyStats.chaptersThisMonth}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>Capítulos</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: theme.colors.gold }]}>
                  {monthlyStats.uniqueBooksThisMonth}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>Livros</Text>
              </View>
              <View style={[styles.statDivider, { backgroundColor: theme.colors.border }]} />
              <View style={styles.statCell}>
                <Text style={[styles.statValue, { color: theme.colors.gold }]}>
                  {monthlyStats.activeDaysThisMonth}
                </Text>
                <Text style={[styles.statLabel, { color: theme.colors.textMuted }]}>Dias ativos</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Reading Preferences */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            PREFERÊNCIAS DE LEITURA
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            {/* Theme Mode */}
            <View style={styles.prefColumn}>
              <Text style={[styles.prefLabel, { color: theme.colors.text }]}>Aparência</Text>
              <View style={styles.segmentRow}>
                {THEME_MODES.map((mode) => {
                  const active = themePreference === mode.id;
                  return (
                    <TouchableOpacity
                      key={mode.id}
                      style={[
                        styles.segmentBtn,
                        {
                          backgroundColor: active ? theme.colors.goldBg : theme.colors.surfaceMuted,
                          borderColor: active ? theme.colors.gold : theme.colors.border,
                        },
                      ]}
                      onPress={() => setThemePreference(mode.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Tema ${mode.label}`}
                    >
                      <Ionicons
                        name={mode.icon}
                        size={16}
                        color={active ? theme.colors.goldText : theme.colors.textMuted}
                      />
                      <Text
                        style={[
                          styles.segmentText,
                          { color: active ? theme.colors.goldText : theme.colors.textSecondary },
                        ]}
                      >
                        {mode.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Scripture Typography */}
            <View style={[styles.rowDivider, { backgroundColor: theme.colors.border }]} />
            <View style={styles.prefRow}>
              <View>
                <Text style={[styles.prefLabel, { color: theme.colors.text }]}>Tipografia</Text>
                <Text style={[styles.prefSub, { color: theme.colors.textMuted }]}>
                  {fontFamilyPreference === 'serif' ? 'Newsreader (Clássica)' : 'Nunito (Moderna)'}
                </Text>
              </View>
              <View style={styles.inlineToggle}>
                <TouchableOpacity
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor:
                        fontFamilyPreference === 'serif' ? theme.colors.gold : theme.colors.surfaceMuted,
                    },
                  ]}
                  onPress={() => setFontFamilyPreference('serif')}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      {
                        color:
                          fontFamilyPreference === 'serif'
                            ? theme.colors.onGold
                            : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    Clássica
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.miniChip,
                    {
                      backgroundColor:
                        fontFamilyPreference === 'sans' ? theme.colors.gold : theme.colors.surfaceMuted,
                    },
                  ]}
                  onPress={() => setFontFamilyPreference('sans')}
                  accessibilityRole="button"
                >
                  <Text
                    style={[
                      styles.miniChipText,
                      {
                        color:
                          fontFamilyPreference === 'sans'
                            ? theme.colors.onGold
                            : theme.colors.textSecondary,
                      },
                    ]}
                  >
                    Moderna
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Font Size Stepper */}
            <View style={[styles.rowDivider, { backgroundColor: theme.colors.border }]} />
            <View style={styles.prefRow}>
              <Text style={[styles.prefLabel, { color: theme.colors.text }]}>Tamanho da fonte</Text>
              <View style={styles.stepperGroup}>
                <TouchableOpacity
                  style={[
                    styles.stepperBtn,
                    { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                  ]}
                  onPress={() => fontSize > 14 && setFontSize(fontSize - 1)}
                  disabled={fontSize <= 14}
                  accessibilityRole="button"
                  accessibilityLabel="Diminuir tamanho da fonte"
                >
                  <Ionicons name="remove" size={18} color={theme.colors.text} />
                </TouchableOpacity>
                <Text style={[styles.fontSizeValue, { color: theme.colors.gold }]}>{fontSize}px</Text>
                <TouchableOpacity
                  style={[
                    styles.stepperBtn,
                    { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                  ]}
                  onPress={() => fontSize < 30 && setFontSize(fontSize + 1)}
                  disabled={fontSize >= 30}
                  accessibilityRole="button"
                  accessibilityLabel="Aumentar tamanho da fonte"
                >
                  <Ionicons name="add" size={18} color={theme.colors.text} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Red Letter Words of Jesus */}
            <View style={[styles.rowDivider, { backgroundColor: theme.colors.border }]} />
            <TouchableOpacity
              style={styles.prefRow}
              onPress={() => setRedLetterEnabled(!redLetterEnabled)}
              accessibilityRole="button"
              accessibilityLabel="Alternar palavras de Jesus em cor vinho"
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.prefLabel, { color: theme.colors.text }]}>
                  Palavras de Jesus em vinho
                </Text>
                <Text style={[styles.prefSub, { color: theme.colors.textMuted }]}>
                  Destaque tradicional nos Evangelhos
                </Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: redLetterEnabled ? theme.colors.goldBg : theme.colors.surfaceMuted },
                ]}
              >
                <Text
                  style={[
                    styles.statusBadgeText,
                    { color: redLetterEnabled ? theme.colors.wine : theme.colors.textMuted },
                  ]}
                >
                  {redLetterEnabled ? 'Ativo' : 'Desativado'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* System Notifications Card */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            NOTIFICAÇÕES DO SISTEMA
          </Text>
          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <View style={styles.prefRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[styles.prefLabel, { color: theme.colors.text }]}>
                  Lembrete diário de leitura
                </Text>
                <Text style={[styles.prefSub, { color: theme.colors.textMuted }]}>
                  {reminderEnabled
                    ? `Ativo todos os dias às ${reminderTime} (notificação nativa)`
                    : 'Receba o Versículo do Dia direto no sistema'}
                </Text>
              </View>
              <Switch
                value={reminderEnabled}
                onValueChange={(val) => void handleToggleSystemReminder(val)}
                trackColor={{ false: theme.colors.border, true: theme.isDark ? '#5B4119' : '#FDE68A' }}
                thumbColor={reminderEnabled ? theme.colors.gold : '#F4F3F4'}
                accessibilityLabel="Ativar notificações diárias do sistema"
              />
            </View>

            <View style={styles.notifChipsRow}>
              {REMINDER_PRESET_TIMES.map((timeOption) => {
                const selected = reminderTime === timeOption;
                return (
                  <TouchableOpacity
                    key={timeOption}
                    style={[
                      styles.notifChip,
                      {
                        backgroundColor: selected ? theme.colors.gold : theme.colors.surfaceMuted,
                        borderColor: selected ? theme.colors.gold : theme.colors.border,
                      },
                    ]}
                    onPress={() => void handleSelectNotifTime(timeOption)}
                    accessibilityRole="button"
                    accessibilityLabel={`Horário do lembrete ${timeOption}`}
                  >
                    <Text
                      style={[
                        styles.notifChipText,
                        { color: selected ? theme.colors.onGold : theme.colors.textSecondary },
                      ]}
                    >
                      {timeOption}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={[
                styles.testNotifActionBtn,
                { backgroundColor: theme.colors.goldBg, borderColor: theme.colors.goldBorder },
              ]}
              onPress={() => void handleTestSystemNotification()}
              accessibilityRole="button"
              accessibilityLabel="Enviar notificação de teste no sistema"
            >
              <Ionicons name="notifications-outline" size={16} color={theme.colors.goldText} />
              <Text style={[styles.testNotifActionText, { color: theme.colors.goldText }]}>
                Testar notificação do sistema agora
              </Text>
            </TouchableOpacity>

            {notifFeedback && (
              <Text style={[styles.notifFeedbackText, { color: theme.colors.gold }]}>
                {notifFeedback}
              </Text>
            )}
          </View>
        </View>

        {/* Data & Offline Library */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            BIBLIOTECA & DADOS LOCAIS
          </Text>
          <View
            style={[
              styles.listCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            <TouchableOpacity
              style={[styles.listRow, { borderBottomColor: theme.colors.border, borderBottomWidth: 1 }]}
              onPress={() => setTranslationModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Gerenciar traduções offline"
            >
              <View style={styles.listRowLeft}>
                <Ionicons name="book-outline" size={20} color={theme.colors.gold} />
                <View>
                  <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                    Traduções da Bíblia (Offline)
                  </Text>
                  <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                    Atual: {currentTranslation} · ACF11 e ARA embutidas
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.listRow, { borderBottomColor: theme.colors.border, borderBottomWidth: 1 }]}
              onPress={() => setFavoritesModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Abrir favoritos e anotações"
            >
              <View style={styles.listRowLeft}>
                <Ionicons name="bookmark-outline" size={20} color={theme.colors.gold} />
                <View>
                  <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                    Favoritos, tags e notas de estudo
                  </Text>
                  <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                    Versículos destacados e reflexões locais
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.listRow}
              onPress={() => setBackupModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Abrir backup por arquivo JSON"
            >
              <View style={styles.listRowLeft}>
                <Ionicons name="file-tray-full-outline" size={20} color={theme.colors.gold} />
                <View>
                  <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                    Exportar / Restaurar Backup (.json)
                  </Text>
                  <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                    Transfira seus dados entre aparelhos sem internet
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Footer Brand */}
        <View style={styles.footerBrand}>
          <BibleGoLogo size="sm" variant="horizontal" showSubtitle />
          <Text style={[styles.versionText, { color: theme.colors.textMuted }]}>
            Edição Sagrada · v2.0 · 100% Local & Offline
          </Text>
        </View>
      </ScrollView>

      <CloudSyncModal visible={backupModalVisible} onClose={() => setBackupModalVisible(false)} />
      <TranslationPickerModal
        visible={translationModalVisible}
        onClose={() => setTranslationModalVisible(false)}
      />
      <FavoritesModal
        visible={favoritesModalVisible}
        onClose={() => setFavoritesModalVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 36,
    gap: 20,
  },
  headerBlock: { gap: 4 },
  eyebrow: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 32,
  },
  sectionBlock: { gap: 10 },
  sectionEyebrow: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 11,
    letterSpacing: 1.4,
    paddingHorizontal: 4,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 14,
  },
  accountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 18,
  },
  accountInfo: { flex: 1, gap: 2 },
  accountName: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 20,
  },
  accountSub: {
    fontFamily: fonts.uiRegular,
    fontSize: 13,
  },
  editIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nameEditorBox: { gap: 10 },
  nameInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: fonts.uiRegular,
    fontSize: 14,
  },
  primaryPillBtn: {
    minHeight: 46,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 16,
  },
  primaryPillText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statCell: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.displaySemiBold, fontSize: 26 },
  statLabel: { fontFamily: fonts.uiBold, fontSize: 12 },
  statDivider: { width: 1, height: 32 },
  prefColumn: { gap: 10 },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  prefLabel: { fontFamily: fonts.uiBold, fontSize: 15 },
  prefSub: { fontFamily: fonts.uiRegular, fontSize: 12, marginTop: 2 },
  rowDivider: { height: 1, width: '100%' },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentBtn: {
    flex: 1,
    minHeight: 42,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentText: { fontFamily: fonts.uiBold, fontSize: 13 },
  inlineToggle: { flexDirection: 'row', gap: 6 },
  miniChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChipText: { fontFamily: fonts.uiBold, fontSize: 12 },
  stepperGroup: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontSizeValue: { fontFamily: fonts.uiExtraBold, fontSize: 15, minWidth: 42, textAlign: 'center' },
  statusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  statusBadgeText: { fontFamily: fonts.uiBold, fontSize: 12 },
  listCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 15,
    gap: 12,
  },
  listRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  listRowTitle: { fontFamily: fonts.uiBold, fontSize: 15 },
  listRowSub: { fontFamily: fonts.uiRegular, fontSize: 13, marginTop: 2 },
  footerBrand: {
    alignItems: 'center',
    paddingTop: 12,
    gap: 6,
  },
  versionText: { fontFamily: fonts.uiSemiBold, fontSize: 12 },
  notifChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  notifChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 34,
    justifyContent: 'center',
  },
  notifChipText: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
  testNotifActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    minHeight: 44,
  },
  testNotifActionText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 13,
  },
  notifFeedbackText: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
});
