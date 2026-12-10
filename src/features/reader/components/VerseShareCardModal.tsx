import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Share,
  Platform,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { copyToClipboard } from '@/src/shared/utils/clipboardHelper';
import { CARD_THEMES, CardTheme, CardThemeId } from '../data/verseCardThemes';

export { CARD_THEMES, CardTheme, CardThemeId };

export interface VerseShareCardModalProps {
  visible: boolean;
  bookName: string;
  chapter: number;
  verse: number;
  text: string;
  translation: string;
  onClose: () => void;
}

export function VerseShareCardModal({
  visible,
  bookName,
  chapter,
  verse,
  text,
  translation,
  onClose,
}: VerseShareCardModalProps) {
  const theme = useAppTheme();
  const [selectedThemeId, setSelectedThemeId] = useState<CardThemeId>('dourado');
  const [copied, setCopied] = useState(false);

  const activeTheme = CARD_THEMES.find((t) => t.id === selectedThemeId) ?? CARD_THEMES[0];
  const citation = `${bookName} ${chapter}:${verse}`;

  const formattedShareMessage = `📖 "${text}"\n\n— ${citation} (${translation})\n\nBíblia Go • Luz para o seu caminho`;

  const handleCopyText = async () => {
    const success = await copyToClipboard(formattedShareMessage);
    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: formattedShareMessage,
        title: citation,
      });
    } catch {
      // Ignore
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <View style={styles.headerInfo}>
            <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              Cartão do Versículo
            </Text>
            <Text style={[styles.headerSubtitle, { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' }]}>
              Compartilhe a Palavra com beleza e clareza
            </Text>
          </View>
          <TouchableOpacity
            style={styles.closeBtn}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar cartão de versículo"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          {/* Card Preview Area */}
          <View
            style={[
              styles.cardPreview,
              {
                backgroundColor: activeTheme.cardBg,
                borderColor: activeTheme.borderColor,
                shadowColor: activeTheme.accentColor,
              },
            ]}
          >
            {/* Top decorative emblem */}
            <View style={styles.cardTopEmblem}>
              <View style={[styles.emblemLine, { backgroundColor: activeTheme.borderColor }]} />
              <Ionicons name="sparkles" size={16} color={activeTheme.accentColor} />
              <View style={[styles.emblemLine, { backgroundColor: activeTheme.borderColor }]} />
            </View>

            {/* Quote Icon */}
            <Text style={[styles.quoteSymbol, { color: activeTheme.accentColor }]}>&ldquo;</Text>

            {/* Scripture Body */}
            <Text
              style={[
                styles.verseBodyText,
                {
                  color: activeTheme.textColor,
                  fontFamily: activeTheme.fontFamily,
                },
              ]}
            >
              {text}
            </Text>

            {/* Reference & App Branding */}
            <View style={styles.cardFooter}>
              <View style={[styles.divider, { backgroundColor: activeTheme.borderColor }]} />
              <Text
                style={[
                  styles.referenceText,
                  { color: activeTheme.accentColor, fontFamily: 'Nunito_800ExtraBold' },
                ]}
              >
                {citation}
              </Text>
              <Text
                style={[
                  styles.translationBadge,
                  { color: activeTheme.subColor, fontFamily: 'Nunito_600SemiBold' },
                ]}
              >
                {translation} • Bíblia Go
              </Text>
            </View>
          </View>

          {/* Theme Selector */}
          <View style={styles.themeSelectorGroup}>
            <Text style={[styles.sectionLabel, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
              Estilos do Cartão
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.themeList}>
              {CARD_THEMES.map((th) => {
                const isSelected = th.id === selectedThemeId;
                return (
                  <TouchableOpacity
                    key={th.id}
                    style={[
                      styles.themeChip,
                      {
                        backgroundColor: th.cardBg,
                        borderColor: isSelected ? theme.colors.gold : th.borderColor,
                      },
                      isSelected && styles.themeChipActive,
                    ]}
                    onPress={() => setSelectedThemeId(th.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={th.name}
                  >
                    <View style={[styles.themeDot, { backgroundColor: th.accentColor }]} />
                    <Text
                      style={[
                        styles.themeChipText,
                        {
                          color: th.textColor,
                          fontFamily: isSelected ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                        },
                      ]}
                    >
                      {th.name}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={16} color={th.accentColor} />
                    )}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtonsContainer}>
            <TouchableOpacity
              style={[styles.primaryActionBtn, { backgroundColor: theme.colors.gold }]}
              onPress={handleShare}
              accessibilityRole="button"
              accessibilityLabel="Compartilhar versículo"
            >
              <Ionicons name="share-social-outline" size={20} color={theme.colors.onGold} />
              <Text style={[styles.primaryActionText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                Compartilhar Versículo
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.secondaryActionBtn,
                { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
              ]}
              onPress={handleCopyText}
              accessibilityRole="button"
              accessibilityLabel="Copiar citação para a área de transferência"
            >
              <Ionicons
                name={copied ? 'checkmark-circle' : 'copy-outline'}
                size={18}
                color={copied ? '#15803D' : theme.colors.text}
              />
              <Text
                style={[
                  styles.secondaryActionText,
                  { color: copied ? '#15803D' : theme.colors.text, fontFamily: 'Nunito_600SemiBold' },
                ]}
              >
                {copied ? 'Citação Copiada!' : 'Copiar Citação Formatada'}
              </Text>
            </TouchableOpacity>
          </View>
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
  headerInfo: {
    flex: 1,
    marginRight: 8,
  },
  headerTitle: {
    fontSize: 18,
  },
  headerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    gap: 20,
    paddingBottom: 40,
  },
  cardPreview: {
    borderRadius: 20,
    borderWidth: 2,
    padding: 24,
    minHeight: 240,
    justifyContent: 'space-between',
    elevation: 4,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
  },
  cardTopEmblem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 8,
  },
  emblemLine: {
    height: 1,
    width: 32,
    opacity: 0.5,
  },
  quoteSymbol: {
    fontSize: 48,
    lineHeight: 48,
    height: 32,
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
  },
  verseBodyText: {
    fontSize: 19,
    lineHeight: 32,
    marginVertical: 12,
    textAlign: 'center',
  },
  cardFooter: {
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  divider: {
    width: 48,
    height: 2,
    borderRadius: 1,
    marginBottom: 8,
    opacity: 0.6,
  },
  referenceText: {
    fontSize: 16,
    textAlign: 'center',
  },
  translationBadge: {
    fontSize: 12,
    textAlign: 'center',
  },
  themeSelectorGroup: {
    gap: 10,
  },
  sectionLabel: {
    fontSize: 14,
  },
  themeList: {
    gap: 10,
    paddingVertical: 4,
  },
  themeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.5,
  },
  themeChipActive: {
    borderWidth: 2,
  },
  themeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  themeChipText: {
    fontSize: 13,
  },
  actionButtonsContainer: {
    gap: 10,
    marginTop: 8,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
  },
  primaryActionText: {
    fontSize: 15,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
  },
  secondaryActionText: {
    fontSize: 14,
  },
});
