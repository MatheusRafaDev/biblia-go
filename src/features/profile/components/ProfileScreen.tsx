import React, { useState, useEffect, useSyncExternalStore } from 'react';
import {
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
import { useAppTheme, useThemeStore, ColorModePreference } from '@/src/shared/hooks/useTheme';
import { fonts } from '@/src/shared/constants/typography';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { useDatabase } from '@/src/shared/db/client';
import { MonthlyReadingStats } from '@/src/shared/db/repositories/readingHistoryRepository';
import { api } from '@/src/shared/api/client';
import { offlineQueue } from '@/src/shared/api/offlineQueue';
import { BibleGoLogo } from '@/src/shared/components/BibleGoLogo';
import { CloudSyncModal } from '@/src/features/reader/components/CloudSyncModal';
import { TranslationPickerModal } from '@/src/features/reader/components/TranslationPickerModal';
import { FavoritesModal } from '@/src/features/reader/components/FavoritesModal';

const THEME_MODES: { id: ColorModePreference; label: string; icon: 'sunny-outline' | 'moon-outline' | 'phone-portrait-outline' }[] = [
  { id: 'light', label: 'Papel', icon: 'sunny-outline' },
  { id: 'dark', label: 'Vigília', icon: 'moon-outline' },
  { id: 'system', label: 'Sistema', icon: 'phone-portrait-outline' },
];

export function ProfileScreen() {
  const theme = useAppTheme();
  const themePreference = useThemeStore((s) => s.preference);
  const setThemePreference = useThemeStore((s) => s.setPreference);

  const { user, isAuthenticated, lastSyncedAt, setUser, logout } = useAuthStore();
  const { readingHistoryRepository } = useDatabase();
  const [monthlyStats, setMonthlyStats] = useState<MonthlyReadingStats>({
    chaptersThisMonth: 0,
    uniqueBooksThisMonth: 0,
    activeDaysThisMonth: 0,
    recentEntries: [],
  });

  useEffect(() => {
    if (!readingHistoryRepository) return;
    let active = true;
    void readingHistoryRepository.getMonthlyStats().then((stats) => {
      if (active) setMonthlyStats(stats);
    });
    return () => {
      active = false;
    };
  }, [readingHistoryRepository]);
  const fontSize = useReaderStore((s) => s.fontSize);
  const setFontSize = useReaderStore((s) => s.setFontSize);
  const fontFamilyPreference = useReaderStore((s) => s.fontFamilyPreference);
  const setFontFamilyPreference = useReaderStore((s) => s.setFontFamilyPreference);
  const redLetterEnabled = useReaderStore((s) => s.redLetterEnabled);
  const setRedLetterEnabled = useReaderStore((s) => s.setRedLetterEnabled);
  const currentTranslation = useReaderStore((s) => s.currentTranslation);

  const [cloudModalVisible, setCloudModalVisible] = useState(false);
  const [translationModalVisible, setTranslationModalVisible] = useState(false);
  const [favoritesModalVisible, setFavoritesModalVisible] = useState(false);
  const [accountAction, setAccountAction] = useState<'none' | 'password' | 'delete'>('none');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleChangePassword = async () => {
    setAccountBusy(true);
    setAccountFeedback(null);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      if (res.token && user) {
        setUser(user, res.token);
      }
      setCurrentPassword('');
      setNewPassword('');
      setAccountAction('none');
      setAccountFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setAccountFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao alterar senha.',
      });
    } finally {
      setAccountBusy(false);
    }
  };

  const handleLogoutOtherSessions = async () => {
    setAccountBusy(true);
    setAccountFeedback(null);
    try {
      const res = await api.logoutAll(true);
      if (res.token && user) {
        setUser(user, res.token);
      }
      setAccountFeedback({ type: 'ok', text: res.message });
    } catch (err) {
      setAccountFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao encerrar outras sessões.',
      });
    } finally {
      setAccountBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    setAccountBusy(true);
    setAccountFeedback(null);
    try {
      await api.deleteAccount(deletePassword);
      setDeletePassword('');
      setAccountAction('none');
      logout();
      setAccountFeedback({
        type: 'ok',
        text: 'Sua conta e dados em nuvem foram excluídos permanentemente.',
      });
    } catch (err) {
      setAccountFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao excluir conta.',
      });
    } finally {
      setAccountBusy(false);
    }
  };

  const pendingQueueCount = useSyncExternalStore(
    (onChange) => offlineQueue.subscribe(() => onChange()),
    () => offlineQueue.length,
    () => offlineQueue.length
  );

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
          <Text style={[styles.eyebrow, { color: theme.colors.gold }]}>CONTA & AJUSTES</Text>
          <Text style={[styles.title, { color: theme.colors.text }]}>Perfil</Text>
        </View>

        {/* Account & Cloud Sync Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <View style={styles.accountRow}>
            <View style={[styles.avatarCircle, { backgroundColor: theme.colors.goldBg }]}>
              <Text style={[styles.avatarText, { color: theme.colors.goldText }]}>
                {isAuthenticated && user ? user.name.slice(0, 2).toUpperCase() : 'BG'}
              </Text>
            </View>
            <View style={styles.accountInfo}>
              <Text style={[styles.accountName, { color: theme.colors.text }]}>
                {isAuthenticated && user ? user.name : 'Leitura offline local'}
              </Text>
              <Text style={[styles.accountSub, { color: theme.colors.textMuted }]}>
                {isAuthenticated && user
                  ? user.email
                  : 'Entre para sincronizar favoritos e planos entre aparelhos'}
              </Text>
            </View>
          </View>

          {lastSyncedAt && (
            <Text style={[styles.syncMeta, { color: theme.colors.textMuted }]}>
              Última sincronização: {new Date(lastSyncedAt).toLocaleString('pt-BR')}
            </Text>
          )}

          <View style={styles.accountActionsRow}>
            <TouchableOpacity
              style={[styles.primaryPillBtn, { backgroundColor: theme.colors.gold }]}
              onPress={() => setCloudModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={isAuthenticated ? 'Gerenciar sincronização e backup' : 'Entrar ou criar conta'}
            >
              <Ionicons name="cloud-outline" size={18} color={theme.colors.onGold} />
              <Text style={[styles.primaryPillText, { color: theme.colors.onGold }]}>
                {isAuthenticated ? 'Sincronizar & Backup' : 'Entrar / Backup'}
              </Text>
            </TouchableOpacity>

            {isAuthenticated && (
              <TouchableOpacity
                style={[styles.secondaryPillBtn, { borderColor: theme.colors.border }]}
                onPress={logout}
                accessibilityRole="button"
                accessibilityLabel="Sair da conta"
              >
                <Text style={[styles.secondaryPillText, { color: theme.colors.textSecondary }]}>
                  Sair
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Appearance & Reading Preferences */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            APARÊNCIA & LEITURA
          </Text>

          <View
            style={[
              styles.card,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
          >
            {/* Theme Mode Segmented Control */}
            <View style={styles.prefBlock}>
              <Text style={[styles.prefLabel, { color: theme.colors.text }]}>Tema</Text>
              <View style={styles.segmentedRow}>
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

        {/* Data & Offline Management */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            DADOS & BIBLIOTECA OFFLINE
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
                <Ionicons name="cloud-download-outline" size={20} color={theme.colors.gold} />
                <View>
                  <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                    Traduções da Bíblia
                  </Text>
                  <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                    Atual: {currentTranslation}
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
                    Favoritos e notas de estudo
                  </Text>
                  <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                    Versículos destacados e reflexões
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.listRow}
              onPress={() => setCloudModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Abrir backup JSON e fila offline"
            >
              <View style={styles.listRowLeft}>
                <Ionicons name="file-tray-full-outline" size={20} color={theme.colors.gold} />
                <View>
                  <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                    Backup JSON & Fila offline
                  </Text>
                  <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                    {pendingQueueCount > 0
                      ? `${pendingQueueCount} alteração(ões) aguardando sincronização`
                      : 'Exportar ou restaurar seus dados locais'}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Account Security & Deletion (App Store / Google Play Compliance) */}
        {accountFeedback && (
          <View
            style={[
              styles.feedbackBanner,
              {
                backgroundColor:
                  accountFeedback.type === 'ok'
                    ? theme.colors.cardPastelGreen
                    : theme.colors.cardPastelCoral,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <Text
              style={[
                styles.feedbackText,
                {
                  color:
                    accountFeedback.type === 'ok'
                      ? theme.colors.cardPastelGreenText
                      : theme.colors.wine,
                },
              ]}
            >
              {accountFeedback.text}
            </Text>
          </View>
        )}

        {isAuthenticated && (
          <View style={styles.sectionBlock}>
            <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
              SEGURANÇA DA CONTA
            </Text>
            <View
              style={[
                styles.card,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}
            >
              <TouchableOpacity
                style={styles.prefRow}
                onPress={() => {
                  setAccountFeedback(null);
                  setAccountAction((prev) => (prev === 'password' ? 'none' : 'password'));
                }}
                accessibilityRole="button"
                accessibilityLabel="Alterar senha da conta"
              >
                <View style={styles.listRowLeft}>
                  <Ionicons name="key-outline" size={20} color={theme.colors.gold} />
                  <Text style={[styles.prefLabel, { color: theme.colors.text }]}>Alterar senha</Text>
                </View>
                <Ionicons
                  name={accountAction === 'password' ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.colors.textMuted}
                />
              </TouchableOpacity>

              {accountAction === 'password' && (
                <View style={styles.accountFormBox}>
                  <TextInput
                    placeholder="Senha atual"
                    placeholderTextColor={theme.colors.textMuted}
                    secureTextEntry
                    value={currentPassword}
                    onChangeText={setCurrentPassword}
                    style={[
                      styles.accountInput,
                      {
                        color: theme.colors.text,
                        borderColor: theme.colors.border,
                        backgroundColor: theme.colors.surfaceMuted,
                      },
                    ]}
                  />
                  <TextInput
                    placeholder="Nova senha (mínimo 6 caracteres)"
                    placeholderTextColor={theme.colors.textMuted}
                    secureTextEntry
                    value={newPassword}
                    onChangeText={setNewPassword}
                    style={[
                      styles.accountInput,
                      {
                        color: theme.colors.text,
                        borderColor: theme.colors.border,
                        backgroundColor: theme.colors.surfaceMuted,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    style={[styles.primaryPillBtn, { backgroundColor: theme.colors.gold }]}
                    onPress={handleChangePassword}
                    disabled={accountBusy || !currentPassword || newPassword.length < 6}
                    accessibilityRole="button"
                  >
                    {accountBusy ? (
                      <ActivityIndicator size="small" color={theme.colors.onGold} />
                    ) : (
                      <Text style={[styles.primaryPillText, { color: theme.colors.onGold }]}>
                        Salvar nova senha
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}

              <View style={[styles.rowDivider, { backgroundColor: theme.colors.border }]} />

              <TouchableOpacity
                style={styles.prefRow}
                onPress={handleLogoutOtherSessions}
                disabled={accountBusy}
                accessibilityRole="button"
                accessibilityLabel="Encerrar todas as outras sessões ativas"
              >
                <View style={styles.listRowLeft}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={theme.colors.gold} />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.prefLabel, { color: theme.colors.text }]}>
                      Encerrar outras sessões
                    </Text>
                    <Text style={[styles.prefSub, { color: theme.colors.textMuted }]}>
                      Revoga tokens antigos em outros aparelhos
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
              </TouchableOpacity>

              <View style={[styles.rowDivider, { backgroundColor: theme.colors.border }]} />

              <TouchableOpacity
                style={styles.prefRow}
                onPress={() => {
                  setAccountFeedback(null);
                  setAccountAction((prev) => (prev === 'delete' ? 'none' : 'delete'));
                }}
                accessibilityRole="button"
                accessibilityLabel="Excluir conta permanentemente"
              >
                <View style={styles.listRowLeft}>
                  <Ionicons name="trash-outline" size={20} color={theme.colors.wine} />
                  <Text style={[styles.prefLabel, { color: theme.colors.wine }]}>
                    Excluir conta permanentemente
                  </Text>
                </View>
                <Ionicons
                  name={accountAction === 'delete' ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.colors.wine}
                />
              </TouchableOpacity>

              {accountAction === 'delete' && (
                <View style={styles.accountFormBox}>
                  <Text style={[styles.prefSub, { color: theme.colors.textSecondary }]}>
                    Esta ação apaga permanentemente sua conta e todos os dados salvos na nuvem.
                    Digite sua senha para confirmar:
                  </Text>
                  <TextInput
                    placeholder="Confirme sua senha"
                    placeholderTextColor={theme.colors.textMuted}
                    secureTextEntry
                    value={deletePassword}
                    onChangeText={setDeletePassword}
                    style={[
                      styles.accountInput,
                      {
                        color: theme.colors.text,
                        borderColor: theme.colors.wine,
                        backgroundColor: theme.colors.surfaceMuted,
                      },
                    ]}
                  />
                  <TouchableOpacity
                    style={[styles.primaryPillBtn, { backgroundColor: theme.colors.wine }]}
                    onPress={handleDeleteAccount}
                    disabled={accountBusy || !deletePassword}
                    accessibilityRole="button"
                  >
                    {accountBusy ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={[styles.primaryPillText, { color: '#FFFFFF' }]}>
                        Confirmar exclusão da conta
                      </Text>
                    )}
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        )}

        {/* Footer Brand */}
        <View style={styles.footerBrand}>
          <BibleGoLogo size="sm" variant="horizontal" showSubtitle />
          <Text style={[styles.versionText, { color: theme.colors.textMuted }]}>
            Edição Sagrada · v2.0 · 100% Offline-First
          </Text>
        </View>
      </ScrollView>

      <CloudSyncModal visible={cloudModalVisible} onClose={() => setCloudModalVisible(false)} />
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
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 36,
    gap: 18,
  },
  headerBlock: {
    gap: 4,
  },
  eyebrow: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
    letterSpacing: 1.6,
  },
  title: {
    fontFamily: fonts.displayMedium,
    fontSize: 34,
    letterSpacing: -0.3,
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
  accountInfo: {
    flex: 1,
    minWidth: 0,
  },
  accountName: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 20,
  },
  accountSub: {
    fontFamily: fonts.uiRegular,
    fontSize: 13,
    marginTop: 2,
  },
  syncMeta: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 12,
  },
  accountActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  primaryPillBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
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
  secondaryPillBtn: {
    minHeight: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  secondaryPillText: {
    fontFamily: fonts.uiBold,
    fontSize: 14,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionEyebrow: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
    letterSpacing: 1.4,
  },
  prefBlock: {
    gap: 10,
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  prefLabel: {
    fontFamily: fonts.uiBold,
    fontSize: 15,
  },
  prefSub: {
    fontFamily: fonts.uiRegular,
    fontSize: 12,
    marginTop: 2,
  },
  rowDivider: {
    height: 1,
  },
  segmentedRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  segmentText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 13,
  },
  inlineToggle: {
    flexDirection: 'row',
    gap: 6,
  },
  miniChip: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChipText: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepperBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontSizeValue: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 15,
    minWidth: 42,
    textAlign: 'center',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  statusBadgeText: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
  },
  listCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 15,
    minHeight: 60,
  },
  listRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  listRowTitle: {
    fontFamily: fonts.uiBold,
    fontSize: 15,
  },
  listRowSub: {
    fontFamily: fonts.uiRegular,
    fontSize: 13,
    marginTop: 2,
  },
  footerBrand: {
    alignItems: 'center',
    paddingTop: 12,
    gap: 6,
  },
  versionText: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 12,
  },
  feedbackBanner: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  feedbackText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
  },
  accountFormBox: {
    gap: 10,
    paddingTop: 4,
  },
  accountInput: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontFamily: fonts.uiRegular,
    fontSize: 14,
  },
  statsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 26,
  },
  statLabel: {
    fontFamily: fonts.uiBold,
    fontSize: 12,
  },
  statDivider: {
    width: 1,
    height: 32,
  },
});
