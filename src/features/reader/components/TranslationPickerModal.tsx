import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { KNOWN_TRANSLATIONS } from '@/src/shared/db/migrations';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useBibleRepository } from '@/src/shared/db/client';
import { useTranslationSync } from '../hooks/useBibleReader';
import { isBundledTranslation } from '../services/bundledBibles';
import { BibleSyncService } from '../services/bibleSyncService';
import { pickLocalJsonFile } from '@/src/shared/utils/localFileHelper';

interface TranslationPickerModalProps {
  visible: boolean;
  onClose: () => void;
}

export function TranslationPickerModal({ visible, onClose }: TranslationPickerModalProps) {
  const theme = useAppTheme();
  const repo = useBibleRepository();
  const queryClient = useQueryClient();
  const currentTranslation = useReaderStore((s) => s.currentTranslation);
  const setTranslation = useReaderStore((s) => s.setTranslation);
  const { downloadTranslation, isDownloading, progress } = useTranslationSync();

  const [importBusy, setImportBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data: dbTranslations, refetch } = useQuery({
    queryKey: ['db-translations'],
    queryFn: () => repo.getTranslations(),
  });

  const downloadedMap = new Map<string, boolean>();
  if (dbTranslations) {
    for (const t of dbTranslations) {
      downloadedMap.set(t.id, t.is_downloaded === 1);
    }
  }

  const handleSelect = async (id: string) => {
    const isInstalled = downloadedMap.get(id) ?? false;
    if (!isInstalled) {
      if (isBundledTranslation(id)) {
        const installedOk = await handleInstallBundled(id);
        if (!installedOk) return;
      } else {
        const importedOk = await handleImportLocalFile(id);
        if (!importedOk) return;
      }
    }
    setTranslation(id);
    onClose();
  };

  const handleInstallBundled = async (id: string): Promise<boolean> => {
    setFeedback(null);
    try {
      await downloadTranslation(id);
      await refetch();
      setFeedback({ type: 'ok', text: `Tradução ${id} instalada localmente e pronta offline!` });
      return true;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : `Não foi possível instalar ${id}.`,
      });
      return false;
    }
  };

  const handleImportLocalFile = async (translationId: string): Promise<boolean> => {
    setFeedback(null);
    setImportBusy(true);
    try {
      const picked = await pickLocalJsonFile();
      if (!picked) return false;
      const parsed = JSON.parse(picked.content);
      const service = new BibleSyncService(repo);
      const count = await service.importTranslationFromJson(translationId, parsed);
      await refetch();
      await queryClient.invalidateQueries();
      setFeedback({
        type: 'ok',
        text: `${translationId} importada do arquivo "${picked.filename}" (${count.toLocaleString('pt-BR')} versículos)!`,
      });
      return true;
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Arquivo JSON de tradução inválido.',
      });
      return false;
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <Text style={[styles.title, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
            Traduções Offline
          </Text>
          <TouchableOpacity
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar seleção de tradução"
            style={styles.closeButton}
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {(isDownloading || importBusy) && (
          <View style={[styles.progressBox, { backgroundColor: theme.colors.cardPastelYellow }]}>
            <ActivityIndicator size="small" color={theme.colors.gold} />
            <Text style={[styles.progressText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
              {importBusy ? 'Importando tradução local...' : progress.message || 'Indexando tradução local...'}
            </Text>
          </View>
        )}

        {feedback && (
          <View
            style={[
              styles.progressBox,
              {
                backgroundColor:
                  feedback.type === 'ok' ? theme.colors.cardPastelGreen : theme.colors.cardPastelCoral,
              },
            ]}
          >
            <Ionicons
              name={feedback.type === 'ok' ? 'checkmark-circle' : 'alert-circle'}
              size={18}
              color={feedback.type === 'ok' ? theme.colors.cardPastelGreenText : theme.colors.wine}
            />
            <Text
              style={[
                styles.progressText,
                {
                  color: feedback.type === 'ok' ? theme.colors.cardPastelGreenText : theme.colors.wine,
                  fontFamily: 'Nunito_600SemiBold',
                },
              ]}
            >
              {feedback.text}
            </Text>
          </View>
        )}

        <ScrollView contentContainerStyle={styles.list}>
          <Text style={[styles.helperText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
            ACF11 e ARA já vêm completas dentro do aplicativo (zero internet). Para outras versões, importe um arquivo .json local do seu dispositivo.
          </Text>

          {KNOWN_TRANSLATIONS.map((t) => {
            const isSelected = t.id === currentTranslation;
            const isDownloaded = downloadedMap.get(t.id) ?? false;
            const bundled = isBundledTranslation(t.id);

            return (
              <View
                key={t.id}
                style={[
                  styles.card,
                  {
                    backgroundColor: isSelected ? theme.colors.cardPastelYellow : theme.colors.surface,
                    borderColor: isSelected ? theme.colors.gold : theme.colors.border,
                  },
                ]}
              >
                <TouchableOpacity
                  style={styles.cardInfo}
                  onPress={() => void handleSelect(t.id)}
                  disabled={isDownloading || importBusy}
                  accessibilityRole="button"
                  accessibilityLabel={`${t.name}, código ${t.id}`}
                >
                  <View style={styles.cardHeader}>
                    <Text style={[styles.cardTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                      {t.id}
                    </Text>
                    {isDownloaded ? (
                      <View style={[styles.tag, { backgroundColor: theme.colors.cardPastelGreen }]}>
                        <Ionicons name="checkmark-circle" size={14} color="#2E7D32" />
                        <Text style={[styles.tagText, { color: '#2E7D32', fontFamily: 'Nunito_700Bold' }]}>
                          Offline
                        </Text>
                      </View>
                    ) : bundled ? (
                      <View style={[styles.tag, { backgroundColor: theme.colors.goldBg }]}>
                        <Ionicons name="cube-outline" size={13} color={theme.colors.goldText} />
                        <Text style={[styles.tagText, { color: theme.colors.goldText, fontFamily: 'Nunito_700Bold' }]}>
                          Embutida
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.tag, { backgroundColor: theme.colors.surfaceMuted }]}>
                        <Text style={[styles.tagText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
                          Arquivo Local
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text style={[styles.cardSubtitle, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
                    {t.name}
                  </Text>
                </TouchableOpacity>

                {!isDownloaded && bundled && (
                  <TouchableOpacity
                    style={[styles.downloadIconBtn, { backgroundColor: theme.colors.goldBg }]}
                    onPress={() => void handleInstallBundled(t.id)}
                    disabled={isDownloading || importBusy}
                    accessibilityRole="button"
                    accessibilityLabel={`Instalar versão embutida ${t.id}`}
                  >
                    <Ionicons name="download-outline" size={20} color={theme.colors.goldText} />
                  </TouchableOpacity>
                )}

                {!isDownloaded && !bundled && (
                  <TouchableOpacity
                    style={[styles.downloadIconBtn, { backgroundColor: theme.colors.surfaceMuted }]}
                    onPress={() => void handleImportLocalFile(t.id)}
                    disabled={isDownloading || importBusy}
                    accessibilityRole="button"
                    accessibilityLabel={`Importar arquivo JSON local para ${t.id}`}
                  >
                    <Ionicons name="folder-open-outline" size={20} color={theme.colors.gold} />
                  </TouchableOpacity>
                )}
              </View>
            );
          })}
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
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    gap: 10,
  },
  progressText: {
    fontSize: 13,
    flex: 1,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 4,
  },
  list: {
    padding: 16,
    gap: 12,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    minHeight: 56,
  },
  cardInfo: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 17,
  },
  cardSubtitle: {
    fontSize: 14,
  },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  tagText: {
    fontSize: 11,
  },
  downloadIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
});
