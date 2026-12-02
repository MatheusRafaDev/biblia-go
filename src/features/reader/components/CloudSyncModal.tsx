import React, { useState, useSyncExternalStore } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeStore } from '@/src/shared/hooks/useTheme';
import { useAuthStore } from '@/src/shared/stores/useAuthStore';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import {
  useDatabase,
  useFavoritesRepository,
  useReadingPlanRepository,
  useQuizRepository,
} from '@/src/shared/db/client';
import { api } from '@/src/shared/api/client';
import {
  performFullCloudSync,
  drainOfflineSyncQueue,
} from '@/src/shared/api/syncOrchestrator';
import {
  exportLocalUserData,
  validateBackupData,
  importLocalUserData,
} from '@/src/shared/utils/backupManager';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';
import { offlineQueue } from '@/src/shared/api/offlineQueue';

interface CloudSyncModalProps {
  visible: boolean;
  onClose: () => void;
}

export function CloudSyncModal({ visible, onClose }: CloudSyncModalProps) {
  const theme = useAppTheme();
  const { db } = useDatabase();
  const { user, isAuthenticated, setUser, logout, lastSyncedAt, setLastSyncedAt } = useAuthStore();
  const favRepo = useFavoritesRepository();
  const planRepo = useReadingPlanRepository();
  const quizRepo = useQuizRepository();

  const [activeSection, setActiveSection] = useState<'cloud' | 'local'>('cloud');

  // Cloud Auth & Sync state
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetCodeRequested, setResetCodeRequested] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Local Backup & Queue state
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showImportBox, setShowImportBox] = useState(false);
  const [backupJsonInput, setBackupJsonInput] = useState('');
  const queueCount = useSyncExternalStore(
    (onStoreChange) => offlineQueue.subscribe(() => onStoreChange()),
    () => offlineQueue.length,
    () => offlineQueue.length
  );

  const handleAuth = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      if (authMode === 'register') {
        const data = await api.register(name, email, password);
        setUser(data.user, data.token);
        setSuccessMessage('Conta criada com sucesso!');
      } else if (authMode === 'reset') {
        if (!resetCodeRequested) {
          const res = await api.forgotPassword(email);
          setResetCodeRequested(true);
          setSuccessMessage(
            res.devResetCode
              ? `${res.message} (Código dev: ${res.devResetCode})`
              : res.message
          );
        } else {
          const res = await api.resetPassword(email, resetCode, password);
          setResetCode('');
          setPassword('');
          setResetCodeRequested(false);
          setAuthMode('login');
          setSuccessMessage(res.message);
        }
      } else {
        const data = await api.login(email, password);
        setUser(data.user, data.token);
        setSuccessMessage('Login realizado com sucesso!');
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Falha na conexão com o servidor');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncNow = async () => {
    if (!user) return;
    setIsSyncing(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const readerState = useReaderStore.getState();
      const themePref = useThemeStore.getState().preference;
      await performFullCloudSync(user.id, lastSyncedAt, {
        apiClient: api,
        queue: offlineQueue,
        favoritesRepo: favRepo,
        readingPlanRepo: planRepo,
        quizRepo,
        getPreferences: () => ({
          themeMode: themePref,
          translationId: readerState.currentTranslation,
          fontSize: readerState.fontSize,
          lastBookId: readerState.currentBookId,
          lastChapter: readerState.currentChapter,
          updatedAt: new Date().toISOString(),
        }),
        applyPreferences: (prefs) => {
          if (prefs.themeMode) useThemeStore.getState().setPreference(prefs.themeMode);
          if (prefs.translationId) useReaderStore.getState().setTranslation(prefs.translationId);
          if (typeof prefs.fontSize === 'number') useReaderStore.getState().setFontSize(prefs.fontSize);
          if (typeof prefs.lastBookId === 'number' && typeof prefs.lastChapter === 'number') {
            useReaderStore.getState().goToPassage(prefs.lastBookId, prefs.lastChapter);
          }
        },
        onSyncedAt: setLastSyncedAt,
      });
      setSuccessMessage('Favoritos, planos, quiz e preferências sincronizados com sucesso!');
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `${err.message} Alterações salvas na fila offline.`
          : 'Falha ao sincronizar com o servidor. Alterações salvas na fila offline.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportBackup = async () => {
    if (!db) {
      setErrorMessage('Banco SQLite local ainda não inicializado.');
      return;
    }
    setIsExporting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const backup = await exportLocalUserData(db);
      const jsonString = JSON.stringify(backup, null, 2);
      await copyOrShareText(jsonString, 'Backup Bíblia Go JSON');
      setSuccessMessage(
        `Backup exportado com sucesso! (${backup.favorites.length} favoritos, ${backup.readingProgress.length} dias de plano, ${backup.quizScores.length} pontuações de quiz). Dados prontos para salvar ou compartilhar.`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Falha ao exportar backup local.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleImportBackup = async () => {
    if (!db) {
      setErrorMessage('Banco SQLite local ainda não inicializado.');
      return;
    }
    if (!backupJsonInput.trim()) {
      setErrorMessage('Cole o conteúdo JSON do backup para importar.');
      return;
    }
    setIsImporting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    try {
      const parsed = JSON.parse(backupJsonInput.trim());
      const validated = validateBackupData(parsed);
      const summary = await importLocalUserData(db, validated);
      setSuccessMessage(
        `Backup restaurado com sucesso! ${summary.favoritesImported} favoritos, ${summary.progressImported} dias de leitura e ${summary.quizScoresImported} recordes de quiz importados.`
      );
      setBackupJsonInput('');
      setShowImportBox(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Erro ao restaurar backup: ${err.message}`
          : 'Formato de backup JSON inválido.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleDrainQueue = async () => {
    if (offlineQueue.length === 0) return;
    if (!isAuthenticated || !user) {
      setErrorMessage('Faça login na aba Nuvem antes de sincronizar os itens da fila offline.');
      return;
    }

    setIsSyncing(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const result = await drainOfflineSyncQueue(user.id, {
        apiClient: api,
        queue: offlineQueue,
        favoritesRepo: favRepo,
        readingPlanRepo: planRepo,
        quizRepo,
        onSyncedAt: setLastSyncedAt,
      });
      if (result.remaining > 0 || result.failed > 0) {
        setErrorMessage(
          `Fila parcialmente processada: ${result.succeeded} enviados, ${result.remaining} pendentes, ${result.failed} falharam.`
        );
      } else {
        setSuccessMessage(
          `Fila sincronizada com sucesso: ${result.succeeded} item(ns) enviado(s) para a nuvem.`
        );
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Falha ao processar fila offline.');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleClearQueue = () => {
    offlineQueue.clear();
    setSuccessMessage('Fila offline descartada com sucesso.');
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
            Central de Dados & Nuvem
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Fechar sincronização"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {/* Section Switcher Tabs */}
        <View style={[styles.sectionTabs, { backgroundColor: theme.colors.surfaceMuted }]}>
          <TouchableOpacity
            style={[
              styles.sectionTab,
              activeSection === 'cloud' && [styles.sectionTabActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => {
              setActiveSection('cloud');
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            accessibilityRole="tab"
          >
            <Ionicons
              name="cloud-outline"
              size={18}
              color={activeSection === 'cloud' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.sectionTabText,
                {
                  color: activeSection === 'cloud' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: activeSection === 'cloud' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Nuvem
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sectionTab,
              activeSection === 'local' && [styles.sectionTabActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => {
              setActiveSection('local');
              setErrorMessage(null);
              setSuccessMessage(null);
            }}
            accessibilityRole="tab"
          >
            <Ionicons
              name="file-tray-full-outline"
              size={18}
              color={activeSection === 'local' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.sectionTabText,
                {
                  color: activeSection === 'local' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: activeSection === 'local' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Backup & Dados
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Feedback messages */}
          {successMessage && (
            <View style={[styles.messageBanner, { backgroundColor: theme.colors.cardPastelGreen, borderColor: '#A7F3D0' }]}>
              <Ionicons name="checkmark-circle" size={18} color="#2E7D32" />
              <Text style={[styles.successText, { color: '#1B5E20', fontFamily: 'Nunito_600SemiBold' }]}>
                {successMessage}
              </Text>
            </View>
          )}

          {errorMessage && (
            <View style={[styles.messageBanner, { backgroundColor: '#FEE2E2', borderColor: '#FECACA' }]}>
              <Ionicons name="alert-circle" size={18} color="#D85A38" />
              <Text style={[styles.errorText, { color: '#B91C1C', fontFamily: 'Nunito_600SemiBold' }]}>
                {errorMessage}
              </Text>
            </View>
          )}

          {activeSection === 'cloud' ? (
            isAuthenticated && user ? (
              /* Logged in state */
              <View style={styles.loggedContainer}>
                <View
                  style={[
                    styles.profileCard,
                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                  ]}
                >
                  <View style={[styles.avatarCircle, { backgroundColor: theme.colors.surfaceMuted }]}>
                    <Text style={[styles.avatarInitials, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                      {user.name.slice(0, 2).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.profileText}>
                    <Text style={[styles.profileName, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      {user.name}
                    </Text>
                    <Text style={[styles.profileEmail, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
                      {user.email}
                    </Text>
                  </View>
                </View>

                {/* Sync Status Box */}
                <View
                  style={[
                    styles.syncBox,
                    { backgroundColor: theme.colors.cardPastelGreen, borderColor: '#A7F3D0' },
                  ]}
                >
                  <Ionicons name="cloud-done-outline" size={28} color="#2E7D32" />
                  <View style={styles.syncTextGroup}>
                    <Text style={[styles.syncStatusTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      Sincronização em Nuvem Ativa
                    </Text>
                    <Text style={[styles.syncStatusSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                      {lastSyncedAt
                        ? `Última sincronização: ${new Date(lastSyncedAt).toLocaleTimeString('pt-BR')}`
                        : 'Nenhuma sincronização realizada nesta sessão.'}
                    </Text>
                  </View>
                </View>

                {/* Sync Button */}
                <TouchableOpacity
                  style={[styles.syncNowBtn, { backgroundColor: theme.colors.gold }]}
                  onPress={handleSyncNow}
                  disabled={isSyncing}
                  accessibilityRole="button"
                  accessibilityLabel="Sincronizar agora"
                >
                  {isSyncing ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="sync-outline" size={20} color="#FFFFFF" />
                      <Text style={[styles.syncNowText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                        Sincronizar Agora com a Nuvem
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {/* Logout */}
                <TouchableOpacity
                  style={[styles.logoutBtn, { borderColor: theme.colors.border }]}
                  onPress={logout}
                  accessibilityRole="button"
                  accessibilityLabel="Sair da conta"
                >
                  <Text style={[styles.logoutText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                    Desconectar Conta
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              /* Authentication form */
              <View style={styles.authContainer}>
                <View style={[styles.tabSelector, { backgroundColor: theme.colors.surfaceMuted }]}>
                  <TouchableOpacity
                    style={[styles.tabBtn, authMode === 'login' && [styles.tabBtnActive, { backgroundColor: theme.colors.surface }]]}
                    onPress={() => setAuthMode('login')}
                    accessibilityRole="tab"
                  >
                    <Text
                      style={[
                        styles.tabBtnText,
                        {
                          color: authMode === 'login' ? theme.colors.gold : theme.colors.textMuted,
                          fontFamily: authMode === 'login' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                        },
                      ]}
                    >
                      Entrar
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.tabBtn, authMode === 'register' && [styles.tabBtnActive, { backgroundColor: theme.colors.surface }]]}
                    onPress={() => setAuthMode('register')}
                    accessibilityRole="tab"
                  >
                    <Text
                      style={[
                        styles.tabBtnText,
                        {
                          color: authMode === 'register' ? theme.colors.gold : theme.colors.textMuted,
                          fontFamily: authMode === 'register' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                        },
                      ]}
                    >
                      Criar Conta
                    </Text>
                  </TouchableOpacity>
                </View>

                <Text style={[styles.formSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                  Sincronize seus versículos favoritos, anotações de estudo e progresso de leitura com segurança entre seus dispositivos.
                </Text>

                {authMode === 'register' && (
                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      Nome Completo
                    </Text>
                    <TextInput
                      placeholder="Seu nome..."
                      placeholderTextColor={theme.colors.textMuted}
                      value={name}
                      onChangeText={setName}
                      style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
                    />
                  </View>
                )}

                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                    Email
                  </Text>
                  <TextInput
                    placeholder="exemplo@email.com"
                    placeholderTextColor={theme.colors.textMuted}
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
                  />
                </View>

                {authMode === 'reset' && resetCodeRequested && (
                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      Código de Redefinição
                    </Text>
                    <TextInput
                      placeholder="Código recebido por e-mail"
                      placeholderTextColor={theme.colors.textMuted}
                      value={resetCode}
                      onChangeText={setResetCode}
                      autoCapitalize="characters"
                      style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
                    />
                  </View>
                )}

                {(authMode !== 'reset' || resetCodeRequested) && (
                  <View style={styles.inputGroup}>
                    <Text style={[styles.inputLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      {authMode === 'reset' ? 'Nova Senha' : 'Senha'}
                    </Text>
                    <TextInput
                      placeholder="Mínimo 6 caracteres"
                      placeholderTextColor={theme.colors.textMuted}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry
                      style={[styles.input, { color: theme.colors.text, borderColor: theme.colors.border }]}
                    />
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.submitBtn, { backgroundColor: theme.colors.gold }]}
                  onPress={handleAuth}
                  disabled={isLoading}
                  accessibilityRole="button"
                  accessibilityLabel={
                    authMode === 'login'
                      ? 'Entrar'
                      : authMode === 'register'
                        ? 'Criar conta'
                        : 'Redefinir senha'
                  }
                >
                  {isLoading ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={[styles.submitText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                      {authMode === 'login'
                        ? 'Entrar na Conta'
                        : authMode === 'register'
                          ? 'Cadastrar Conta'
                          : resetCodeRequested
                            ? 'Confirmar Nova Senha'
                            : 'Enviar Código de Redefinição'}
                    </Text>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={{ alignSelf: 'center', paddingVertical: 8 }}
                  onPress={() => {
                    setErrorMessage(null);
                    setSuccessMessage(null);
                    setResetCodeRequested(false);
                    setAuthMode(authMode === 'reset' ? 'login' : 'reset');
                  }}
                  accessibilityRole="button"
                >
                  <Text style={{ color: theme.colors.gold, fontFamily: 'Nunito_700Bold', fontSize: 13 }}>
                    {authMode === 'reset' ? 'Voltar para o login' : 'Esqueci minha senha'}
                  </Text>
                </TouchableOpacity>
              </View>
            )
          ) : (
            /* Local Backup & Offline Queue Section */
            <View style={styles.localContainer}>
              {/* Backup Local Box */}
              <View
                style={[
                  styles.backupCard,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="save-outline" size={22} color={theme.colors.gold} />
                  <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                    Backup & Restauração de Dados
                  </Text>
                </View>

                <Text style={[styles.cardDesc, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                  Exporte ou restaure seus dados (favoritos, destaques coloridos, anotações de estudo, progresso de leitura e histórico) com segurança em arquivo de backup.
                </Text>

                <View style={styles.backupActions}>
                  <TouchableOpacity
                    style={[styles.backupBtn, { backgroundColor: theme.colors.gold }]}
                    onPress={handleExportBackup}
                    disabled={isExporting}
                    accessibilityRole="button"
                    accessibilityLabel="Exportar dados locais para JSON"
                  >
                    {isExporting ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <>
                        <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                        <Text style={[styles.backupBtnText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                          Exportar Backup (Copiar JSON)
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.backupBtnSecondary, { borderColor: theme.colors.border }]}
                    onPress={() => setShowImportBox(!showImportBox)}
                    accessibilityRole="button"
                    accessibilityLabel="Restaurar dados locais a partir de JSON"
                  >
                    <Ionicons name="refresh-circle-outline" size={20} color={theme.colors.text} />
                    <Text style={[styles.backupBtnSecondaryText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                      {showImportBox ? 'Cancelar Restauração' : 'Restaurar de JSON...'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {showImportBox && (
                  <View style={styles.importBox}>
                    <Text style={[styles.importLabel, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                      Cole o JSON de backup abaixo:
                    </Text>
                    <TextInput
                      style={[
                        styles.importInput,
                        {
                          color: theme.colors.text,
                          borderColor: theme.colors.border,
                          backgroundColor: theme.colors.surfaceMuted,
                        },
                      ]}
                      placeholder='{"version": 1, "favorites": [...]}'
                      placeholderTextColor={theme.colors.textMuted}
                      multiline
                      numberOfLines={4}
                      value={backupJsonInput}
                      onChangeText={setBackupJsonInput}
                    />

                    <TouchableOpacity
                      style={[styles.confirmImportBtn, { backgroundColor: '#2E7D32' }]}
                      onPress={handleImportBackup}
                      disabled={isImporting}
                      accessibilityRole="button"
                      accessibilityLabel="Confirmar importação de backup"
                    >
                      {isImporting ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="checkmark-done" size={18} color="#FFFFFF" />
                          <Text style={[styles.confirmImportText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                            Validar e Restaurar Dados
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* Offline Request Queue Card */}
              <View
                style={[
                  styles.backupCard,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
              >
                <View style={styles.cardHeaderRow}>
                  <Ionicons name="wifi-outline" size={22} color={theme.colors.gold} />
                  <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                    Fila de Sincronização Pendente
                  </Text>
                </View>

                <Text style={[styles.cardDesc, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                  Quando você estiver sem internet, suas marcações e leituras são salvas com segurança no aparelho e sincronizadas automaticamente assim que a conexão retornar.
                </Text>

                <View style={styles.queueStatusRow}>
                  <Text style={[styles.queueCountLabel, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                    Itens pendentes na fila:
                  </Text>
                  <View style={[styles.queueBadge, { backgroundColor: theme.colors.surfaceMuted }]}>
                    <Text style={[styles.queueBadgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                      {queueCount}
                    </Text>
                  </View>
                </View>

                {queueCount > 0 && (
                  <View style={styles.queueActionsRow}>
                    <TouchableOpacity
                      style={[styles.drainBtn, { backgroundColor: theme.colors.gold }]}
                      onPress={handleDrainQueue}
                      disabled={isSyncing}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.drainBtnText, { color: '#FFFFFF', fontFamily: 'Nunito_700Bold' }]}>
                        Sincronizar Fila Agora
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.clearQueueBtn, { borderColor: theme.colors.border }]}
                      onPress={handleClearQueue}
                      accessibilityRole="button"
                    >
                      <Text style={[styles.clearQueueText, { color: '#D85A38', fontFamily: 'Nunito_600SemiBold' }]}>
                        Descartar
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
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
    fontSize: 18,
    flex: 1,
    marginRight: 8,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTabs: {
    flexDirection: 'row',
    padding: 4,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
  },
  sectionTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: 9,
    gap: 8,
  },
  sectionTabActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTabText: {
    fontSize: 13,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  messageBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  loggedContainer: {
    gap: 16,
  },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 14,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 18,
  },
  profileText: {
    gap: 2,
  },
  profileName: {
    fontSize: 17,
  },
  profileEmail: {
    fontSize: 14,
  },
  syncBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  syncTextGroup: {
    flex: 1,
    gap: 2,
  },
  syncStatusTitle: {
    fontSize: 15,
  },
  syncStatusSub: {
    fontSize: 13,
  },
  syncNowBtn: {
    flexDirection: 'row',
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  syncNowText: {
    fontSize: 15,
  },
  logoutBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  logoutText: {
    fontSize: 14,
  },
  authContainer: {
    gap: 14,
  },
  tabSelector: {
    flexDirection: 'row',
    borderRadius: 12,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
  },
  tabBtnActive: {
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 14,
  },
  formSub: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 14,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 46,
    fontSize: 15,
  },
  submitBtn: {
    minHeight: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  submitText: {
    fontSize: 15,
  },
  successText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  errorText: {
    fontSize: 13,
    lineHeight: 18,
    flex: 1,
  },
  localContainer: {
    gap: 16,
  },
  backupCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 12,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 16,
  },
  cardDesc: {
    fontSize: 13,
    lineHeight: 19,
  },
  backupActions: {
    gap: 8,
  },
  backupBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
    gap: 8,
  },
  backupBtnText: {
    fontSize: 14,
  },
  backupBtnSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    gap: 8,
  },
  backupBtnSecondaryText: {
    fontSize: 14,
  },
  importBox: {
    marginTop: 8,
    gap: 8,
  },
  importLabel: {
    fontSize: 13,
  },
  importInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 10,
    height: 90,
    fontSize: 12,
    textAlignVertical: 'top',
    fontFamily: 'monospace',
  },
  confirmImportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 42,
    borderRadius: 8,
    gap: 6,
  },
  confirmImportText: {
    fontSize: 14,
  },
  queueStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  queueCountLabel: {
    fontSize: 14,
  },
  queueBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  queueBadgeText: {
    fontSize: 13,
  },
  queueActionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  drainBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drainBtnText: {
    fontSize: 13,
  },
  clearQueueBtn: {
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearQueueText: {
    fontSize: 13,
  },
});
