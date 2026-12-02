import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme, useThemeStore } from '@/src/shared/hooks/useTheme';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { BibleGoLogo } from '@/src/shared/components/BibleGoLogo';

interface ReaderOptionsModalProps {
  visible: boolean;
  onClose: () => void;
  onOpenAi: () => void;
  onOpenCloud: () => void;
  onCopyChapter: () => void;
  onStartAudio?: () => void;
  onOpenDailyVerse?: () => void;
  onOpenDailyQuote?: () => void;
  onOpenFavorites?: () => void;
  onToggleDistractionFree?: () => void;
}

export function ReaderOptionsModal({
  visible,
  onClose,
  onOpenAi,
  onOpenCloud,
  onCopyChapter,
  onStartAudio,
  onOpenDailyVerse,
  onOpenDailyQuote,
  onOpenFavorites,
  onToggleDistractionFree,
}: ReaderOptionsModalProps) {
  const theme = useAppTheme();
  const themePreference = useThemeStore((s) => s.preference);
  const setThemePreference = useThemeStore((s) => s.setPreference);

  const fontSize = useReaderStore((s) => s.fontSize);
  const setFontSize = useReaderStore((s) => s.setFontSize);
  const fontFamilyPreference = useReaderStore((s) => s.fontFamilyPreference);
  const setFontFamilyPreference = useReaderStore((s) => s.setFontFamilyPreference);
  const redLetterEnabled = useReaderStore((s) => s.redLetterEnabled);
  const setRedLetterEnabled = useReaderStore((s) => s.setRedLetterEnabled);

  const handleDecreaseFont = () => {
    if (fontSize > 14) setFontSize(fontSize - 2);
  };

  const handleIncreaseFont = () => {
    if (fontSize < 28) setFontSize(fontSize + 2);
  };

  const handleToggleTheme = () => {
    const next = themePreference === 'dark' ? 'light' : 'dark';
    setThemePreference(next);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              Opções de Leitura
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} accessibilityLabel="Fechar opções">
              <Ionicons name="close" size={22} color={theme.colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetScroll}>
            {/* Font Size Selector */}
          <View style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}>
            <View style={styles.rowLabelGroup}>
              <Ionicons name="text-outline" size={20} color={theme.colors.text} />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Tamanho do Texto
              </Text>
            </View>
            <View style={styles.stepperGroup}>
              <TouchableOpacity
                style={[styles.stepperBtn, { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border }]}
                onPress={handleDecreaseFont}
                disabled={fontSize <= 14}
                accessibilityLabel="Diminuir fonte"
              >
                <Ionicons name="remove" size={18} color={fontSize <= 14 ? theme.colors.textMuted : theme.colors.text} />
              </TouchableOpacity>
              <Text style={[styles.fontSizeLabel, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                {fontSize}pt
              </Text>
              <TouchableOpacity
                style={[styles.stepperBtn, { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border }]}
                onPress={handleIncreaseFont}
                disabled={fontSize >= 28}
                accessibilityLabel="Aumentar fonte"
              >
                <Ionicons name="add" size={18} color={fontSize >= 28 ? theme.colors.textMuted : theme.colors.text} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Typography Style Selector */}
          <View style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}>
            <View style={styles.rowLabelGroup}>
              <Ionicons name="book-outline" size={20} color={theme.colors.text} />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Estilo de Letra
              </Text>
            </View>
            <View style={styles.segmentedGroup}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                  fontFamilyPreference === 'serif' && {
                    backgroundColor: theme.colors.gold,
                    borderColor: theme.colors.gold,
                  },
                ]}
                onPress={() => setFontFamilyPreference('serif')}
                accessibilityRole="button"
                accessibilityLabel="Estilo serifa clássica bíblica"
              >
                <Text
                  style={[
                    styles.segmentBtnText,
                    {
                      color: fontFamilyPreference === 'serif' ? '#FFFFFF' : theme.colors.text,
                      fontFamily: 'Nunito_700Bold',
                    },
                  ]}
                >
                  Clássica
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                  fontFamilyPreference === 'sans' && {
                    backgroundColor: theme.colors.gold,
                    borderColor: theme.colors.gold,
                  },
                ]}
                onPress={() => setFontFamilyPreference('sans')}
                accessibilityRole="button"
                accessibilityLabel="Estilo moderno sem serifa"
              >
                <Text
                  style={[
                    styles.segmentBtnText,
                    {
                      color: fontFamilyPreference === 'sans' ? '#FFFFFF' : theme.colors.text,
                      fontFamily: 'Nunito_700Bold',
                    },
                  ]}
                >
                  Moderna
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Theme Mode Toggle */}
          <TouchableOpacity
            style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
            onPress={handleToggleTheme}
            accessibilityRole="button"
            accessibilityLabel="Alternar tema Papel ou Vigília"
          >
            <View style={styles.rowLabelGroup}>
              <Ionicons
                name={theme.isDark ? 'sunny-outline' : 'moon-outline'}
                size={20}
                color={theme.colors.gold}
              />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Tema Visual
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: theme.colors.goldBg }]}>
              <Text style={[styles.badgeText, { color: theme.colors.goldText, fontFamily: 'Nunito_800ExtraBold' }]}>
                {theme.isDark ? 'Vigília (Escuro)' : 'Papel (Claro)'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Red Letter (Words of Jesus in Wine) Toggle */}
          <TouchableOpacity
            style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
            onPress={() => setRedLetterEnabled(!redLetterEnabled)}
            accessibilityRole="button"
            accessibilityLabel="Alternar palavras de Jesus em cor vinho"
          >
            <View style={styles.rowLabelGroup}>
              <Ionicons name="color-palette-outline" size={20} color={theme.colors.wine} />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Palavras de Jesus (Vinho)
              </Text>
            </View>
            <View
              style={[
                styles.badge,
                { backgroundColor: redLetterEnabled ? theme.colors.goldBg : theme.colors.surfaceMuted },
              ]}
            >
              <Text
                style={[
                  styles.badgeText,
                  {
                    color: redLetterEnabled ? theme.colors.wine : theme.colors.textMuted,
                    fontFamily: 'Nunito_800ExtraBold',
                  },
                ]}
              >
                {redLetterEnabled ? 'Ativo' : 'Desativado'}
              </Text>
            </View>
          </TouchableOpacity>

          {/* Distraction Free Mode */}
          {onToggleDistractionFree && (
            <TouchableOpacity
              style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
              onPress={() => {
                onClose();
                onToggleDistractionFree();
              }}
              accessibilityRole="button"
              accessibilityLabel="Ativar Modo Leitura Focada sem distrações"
            >
              <View style={styles.rowLabelGroup}>
                <Ionicons name="expand-outline" size={20} color={theme.colors.gold} />
                <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  Modo Focado (Tela Limpa)
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: theme.colors.cardPastelYellow }]}>
                <Text style={[styles.badgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  Imersivo
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Saved Verses & Study Notes */}
          {onOpenFavorites && (
            <TouchableOpacity
              style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
              onPress={() => {
                onClose();
                onOpenFavorites();
              }}
              accessibilityRole="button"
              accessibilityLabel="Ver versículos destacados e notas de estudo"
            >
              <View style={styles.rowLabelGroup}>
                <Ionicons name="bookmark-outline" size={20} color={theme.colors.gold} />
                <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  Versículos Salvos & Notas
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          )}

          {/* Copy Chapter Action */}
          <TouchableOpacity
            style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
            onPress={() => {
              onClose();
              onCopyChapter();
            }}
            accessibilityRole="button"
            accessibilityLabel="Copiar todo o capítulo para a área de transferência"
          >
            <View style={styles.rowLabelGroup}>
              <Ionicons name="copy-outline" size={20} color={theme.colors.text} />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Copiar Capítulo Completo
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          {/* Audio Narration Action */}
          {onStartAudio && (
            <TouchableOpacity
              style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
              onPress={() => {
                onClose();
                onStartAudio();
              }}
              accessibilityRole="button"
              accessibilityLabel="Ouvir leitura em áudio do capítulo"
            >
              <View style={styles.rowLabelGroup}>
                <Ionicons name="volume-medium-outline" size={20} color={theme.colors.gold} />
                <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  Ouvir Capítulo (Áudio)
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: theme.colors.cardPastelYellow }]}>
                <Text style={[styles.badgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  Voz & Áudio
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Daily Verse & Devotional */}
          {onOpenDailyVerse && (
            <TouchableOpacity
              style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
              onPress={() => {
                onClose();
                onOpenDailyVerse();
              }}
              accessibilityRole="button"
              accessibilityLabel="Abrir Versículo do Dia e Devocional Diário"
            >
              <View style={styles.rowLabelGroup}>
                <Ionicons name="sunny-outline" size={20} color={theme.colors.gold} />
                <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  Versículo do Dia & Devocional
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: theme.colors.cardPastelYellow }]}>
                <Text style={[styles.badgeText, { color: '#B45309', fontFamily: 'Nunito_700Bold' }]}>
                  Hoje
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Daily Quote / Sabedoria Cristã */}
          {onOpenDailyQuote && (
            <TouchableOpacity
              style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
              onPress={() => {
                onClose();
                onOpenDailyQuote();
              }}
              accessibilityRole="button"
              accessibilityLabel="Abrir Frase do Dia e Sabedoria Cristã"
            >
              <View style={styles.rowLabelGroup}>
                <Ionicons name="chatbubble-ellipses-outline" size={20} color={theme.colors.gold} />
                <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                  Frase do Dia (Sabedoria Cristã)
                </Text>
              </View>
              <View style={[styles.badge, { backgroundColor: theme.colors.cardPastelYellow }]}>
                <Text style={[styles.badgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  Sabedoria
                </Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Local Biblical Guide */}
          <TouchableOpacity
            style={[styles.optionRow, { borderBottomColor: theme.colors.border }]}
            onPress={() => {
              onClose();
              onOpenAi();
            }}
            accessibilityRole="button"
            accessibilityLabel="Abrir Guia Bíblico Local"
          >
            <View style={styles.rowLabelGroup}>
              <Ionicons name="book-outline" size={20} color={theme.colors.gold} />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Guia Bíblico Local (Temas)
              </Text>
            </View>
            <View style={[styles.badge, { backgroundColor: theme.colors.cardPastelYellow }]}>
              <Text style={[styles.badgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                Offline
              </Text>
            </View>
          </TouchableOpacity>

          {/* Local Backup (.json) */}
          <TouchableOpacity
            style={styles.optionRow}
            onPress={() => {
              onClose();
              onOpenCloud();
            }}
            accessibilityRole="button"
            accessibilityLabel="Abrir Backup e Restauração Local"
          >
            <View style={styles.rowLabelGroup}>
              <Ionicons name="file-tray-full-outline" size={20} color={theme.colors.gold} />
              <Text style={[styles.rowLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                Backup & Restauração (.json)
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          {/* Brand Logo & App Info */}
          <View style={styles.brandFooter}>
            <BibleGoLogo size="sm" variant="horizontal" showSubtitle />
            <Text style={[styles.brandVersion, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
              v2.0.0 • 100% Local & Offline • Lâmpada para os meus pés
            </Text>
          </View>
        </ScrollView>
      </Pressable>
    </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  sheet: {
    width: '100%',
    maxWidth: 420,
    maxHeight: '85%',
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  sheetScroll: {
    paddingBottom: 8,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 18,
  },
  closeBtn: {
    padding: 4,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowLabelGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowLabel: {
    fontSize: 15,
  },
  stepperGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  segmentedGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  segmentBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  segmentBtnText: {
    fontSize: 13,
  },
  stepperBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fontSizeLabel: {
    fontSize: 15,
    minWidth: 42,
    textAlign: 'center',
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 12,
  },
  brandFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 24,
    paddingBottom: 6,
    gap: 6,
  },
  brandVersion: {
    fontSize: 11,
    letterSpacing: 0.5,
  },
});
