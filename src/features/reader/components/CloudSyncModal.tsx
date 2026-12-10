import React, { useState } from 'react';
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
import { useQueryClient } from '@tanstack/react-query';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { useDatabase } from '@/src/shared/db/client';
import {
  exportLocalUserData,
  validateBackupData,
  importLocalUserData,
} from '@/src/shared/utils/backupManager';
import {
  exportLocalJsonFile,
  pickLocalJsonFile,
} from '@/src/shared/utils/localFileHelper';

interface CloudSyncModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * 100% Local Backup & Restore Center (v2).
 * Exports and restores favorites, study tags, notes, custom reading plans, quiz history,
 * monthly reading log, and app settings via local `.json` files — zero external server or API.
 */
export function CloudSyncModal({ visible, onClose }: CloudSyncModalProps) {
  const theme = useAppTheme();
  const { db } = useDatabase();
  const queryClient = useQueryClient();

  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [backupJsonInput, setBackupJsonInput] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const handleExportFile = async () => {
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
      const dateSlug = new Date().toISOString().slice(0, 10);
      const filename = `biblia-go-backup-${dateSlug}.json`;
      const method = await exportLocalJsonFile(filename, jsonString);

      setSuccessMessage(
        `${method === 'file' ? `Arquivo "${filename}" exportado` : 'Backup copiado'} com sucesso! ` +
          `(${backup.favorites.length} favoritos, ${backup.customPlans.length} planos personalizados, ` +
          `${backup.readingProgress.length} dias concluídos, ${backup.quizScores.length} quizzes e ` +
          `${backup.readingHistory.length} registros de leitura).`
      );
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Falha ao exportar backup local.');
    } finally {
      setIsExporting(false);
    }
  };

  const restoreFromJsonText = async (rawJson: string) => {
    if (!db) {
      setErrorMessage('Banco SQLite local ainda não inicializado.');
      return;
    }
    const parsed = JSON.parse(rawJson.trim());
    const validated = validateBackupData(parsed);
    const summary = await importLocalUserData(db, validated);
    await queryClient.invalidateQueries();
    setSuccessMessage(
      `Backup restaurado com sucesso! ${summary.favoritesImported} favoritos, ` +
        `${summary.customPlansImported} planos personalizados, ${summary.progressImported} dias, ` +
        `${summary.quizScoresImported} quizzes e ${summary.readingHistoryImported} capítulos do histórico importados.`
    );
  };

  const handleImportFile = async () => {
    setIsImporting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      const picked = await pickLocalJsonFile();
      if (!picked) return;
      await restoreFromJsonText(picked.content);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? `Erro ao importar arquivo: ${err.message}`
          : 'Arquivo de backup JSON inválido.'
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleImportPastedJson = async () => {
    if (!backupJsonInput.trim()) {
      setErrorMessage('Cole o conteúdo JSON do backup para importar.');
      return;
    }
    setIsImporting(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    try {
      await restoreFromJsonText(backupJsonInput);
      setBackupJsonInput('');
      setShowPasteBox(false);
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

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
            Backup & Dados Locais
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityRole="button"
            accessibilityLabel="Fechar central de backup"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* 100% Local Guarantee Banner */}
          <View
            style={[
              styles.infoBanner,
              { backgroundColor: theme.colors.cardPastelGreen, borderColor: theme.colors.border },
            ]}
          >
            <Ionicons name="shield-checkmark-outline" size={24} color={theme.colors.cardPastelGreenText} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.infoBannerTitle, { color: theme.colors.cardPastelGreenText, fontFamily: 'Nunito_800ExtraBold' }]}>
                100% Local · Sem Conta e Sem API
              </Text>
              <Text style={[styles.infoBannerSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                Todos os seus versículos, notas, tags, planos e progresso ficam salvos exclusivamente neste dispositivo. Para trocar de aparelho, salve e importe o arquivo .json abaixo.
              </Text>
            </View>
          </View>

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

          {/* Export Card */}
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              Exportar Backup Completo (.json)
            </Text>
            <Text style={[styles.cardSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
              Inclui favoritos, marcadores, anotações, tags de estudo, planos personalizados, dias concluídos, quiz, histórico mensal e preferências.
            </Text>
            <TouchableOpacity
              style={[styles.primaryBtn, { backgroundColor: theme.colors.gold }]}
              onPress={() => void handleExportFile()}
              disabled={isExporting}
              accessibilityRole="button"
              accessibilityLabel="Exportar backup em arquivo JSON"
            >
              {isExporting ? (
                <ActivityIndicator size="small" color={theme.colors.onGold} />
              ) : (
                <>
                  <Ionicons name="download-outline" size={19} color={theme.colors.onGold} />
                  <Text style={[styles.primaryBtnText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                    Salvar Arquivo de Backup (.json)
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Import Card */}
          <View style={[styles.card, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              Restaurar Backup Local
            </Text>
            <Text style={[styles.cardSub, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
              Selecione um arquivo .json exportado anteriormente (compatível com backups v1 e v2, sem duplicar registros).
            </Text>

            <TouchableOpacity
              style={[styles.secondaryBtn, { borderColor: theme.colors.gold, backgroundColor: theme.colors.goldBg }]}
              onPress={() => void handleImportFile()}
              disabled={isImporting}
              accessibilityRole="button"
              accessibilityLabel="Selecionar arquivo JSON de backup"
            >
              {isImporting ? (
                <ActivityIndicator size="small" color={theme.colors.goldText} />
              ) : (
                <>
                  <Ionicons name="folder-open-outline" size={19} color={theme.colors.goldText} />
                  <Text style={[styles.primaryBtnText, { color: theme.colors.goldText, fontFamily: 'Nunito_700Bold' }]}>
                    Escolher Arquivo .json do Aparelho
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.togglePasteBtn}
              onPress={() => setShowPasteBox((prev) => !prev)}
              accessibilityRole="button"
            >
              <Text style={[styles.togglePasteText, { color: theme.colors.textMuted, fontFamily: 'Nunito_700Bold' }]}>
                {showPasteBox ? 'Ocultar importação por texto' : 'Ou colar conteúdo JSON manualmente'}
              </Text>
            </TouchableOpacity>

            {showPasteBox && (
              <View style={styles.pasteBox}>
                <TextInput
                  multiline
                  placeholder="Cole aqui o conteúdo do arquivo JSON de backup..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={backupJsonInput}
                  onChangeText={setBackupJsonInput}
                  style={[
                    styles.jsonInput,
                    { color: theme.colors.text, borderColor: theme.colors.border, backgroundColor: theme.colors.background },
                  ]}
                />
                <TouchableOpacity
                  style={[styles.primaryBtn, { backgroundColor: theme.colors.gold }]}
                  onPress={() => void handleImportPastedJson()}
                  disabled={isImporting}
                  accessibilityRole="button"
                >
                  <Text style={[styles.primaryBtnText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                    Restaurar Texto JSON
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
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
  title: { fontSize: 19 },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 32,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
  },
  infoBannerTitle: { fontSize: 14, marginBottom: 4 },
  infoBannerSub: { fontSize: 13, lineHeight: 19 },
  messageBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  successText: { fontSize: 13, flex: 1, lineHeight: 19 },
  errorText: { fontSize: 13, flex: 1, lineHeight: 19 },
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 10,
  },
  cardTitle: { fontSize: 16 },
  cardSub: { fontSize: 13, lineHeight: 19 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 12,
    paddingHorizontal: 16,
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  primaryBtnText: { fontSize: 14 },
  togglePasteBtn: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  togglePasteText: { fontSize: 12 },
  pasteBox: { gap: 10 },
  jsonInput: {
    minHeight: 110,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 12,
    textAlignVertical: 'top',
  },
});
