import React, { useState } from 'react';
import {
  Modal,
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
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { getDailyVerse, formatDailyVerseShare } from '../utils/getDailyVerse';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';
import { DailyQuoteView } from './DailyQuoteView';

export type DailyTab = 'verse' | 'quote';

interface DailyVerseModalProps {
  visible: boolean;
  onClose: () => void;
  initialTab?: DailyTab;
}

export function DailyVerseModal({ visible, onClose, initialTab = 'verse' }: DailyVerseModalProps) {
  const theme = useAppTheme();
  const goToPassage = useReaderStore((s) => s.goToPassage);
  const [tabOverride, setTabOverride] = useState<DailyTab | null>(null);
  const [lastVisible, setLastVisible] = useState(visible);
  const [copied, setCopied] = useState(false);

  if (visible !== lastVisible) {
    setLastVisible(visible);
    setTabOverride(null);
  }

  const activeTab = tabOverride ?? initialTab;

  const dailyVerse = getDailyVerse();

  const handleOpenInChapter = () => {
    goToPassage(dailyVerse.bookId, dailyVerse.chapter, dailyVerse.verse);
    onClose();
    router.navigate('/(tabs)/bible');
  };

  const handleCopy = async () => {
    const formatted = formatDailyVerseShare(dailyVerse);
    await copyOrShareText(formatted, `Versículo do Dia: ${dailyVerse.bookName} ${dailyVerse.chapter}:${dailyVerse.verse}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <View style={styles.headerTitleGroup}>
            <Text style={[styles.dateText, { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' }]}>
              {todayFormatted.charAt(0).toUpperCase() + todayFormatted.slice(1)}
            </Text>
            <Text style={[styles.headerTitle, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
              {activeTab === 'verse' ? 'Versículo do Dia' : 'Frase do Dia'}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar devocional diário"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        {/* Tab Switcher */}
        <View style={[styles.tabsRow, { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border }]}>
          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === 'verse' && [styles.tabBtnActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => setTabOverride('verse')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'verse' }}
            accessibilityLabel="Ver versículo do dia"
          >
            <Ionicons
              name="book-outline"
              size={15}
              color={activeTab === 'verse' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.tabBtnText,
                {
                  color: activeTab === 'verse' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: activeTab === 'verse' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Versículo do Dia
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.tabBtn,
              activeTab === 'quote' && [styles.tabBtnActive, { backgroundColor: theme.colors.surface }],
            ]}
            onPress={() => setTabOverride('quote')}
            accessibilityRole="tab"
            accessibilityState={{ selected: activeTab === 'quote' }}
            accessibilityLabel="Ver frase do dia"
          >
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={15}
              color={activeTab === 'quote' ? theme.colors.gold : theme.colors.textMuted}
            />
            <Text
              style={[
                styles.tabBtnText,
                {
                  color: activeTab === 'quote' ? theme.colors.gold : theme.colors.textMuted,
                  fontFamily: activeTab === 'quote' ? 'Nunito_700Bold' : 'Nunito_600SemiBold',
                },
              ]}
            >
              Frase do Dia
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {activeTab === 'quote' ? (
            <DailyQuoteView onClose={onClose} />
          ) : (
            <>
              {/* Theme Pill Badge */}
              <View style={[styles.themeBadge, { backgroundColor: theme.colors.cardPastelYellow, borderColor: theme.colors.border, borderWidth: 1 }]}>
                <Ionicons name="sparkles" size={14} color={theme.colors.gold} />
                <Text style={[styles.themeBadgeText, { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' }]}>
                  {dailyVerse.theme}
                </Text>
              </View>

              {/* Main Scripture Card */}
              <View
                style={[
                  styles.scriptureCard,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
              >
                <Ionicons name="chatbubble-ellipses-outline" size={28} color={theme.colors.gold} style={styles.quoteIcon} />
                <Text style={[styles.scriptureText, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                  &ldquo;{dailyVerse.text}&rdquo;
                </Text>
                <Text style={[styles.referenceText, { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' }]}>
                  — {dailyVerse.bookName} {dailyVerse.chapter}:{dailyVerse.verse}
                </Text>
              </View>

              {/* Devotional Reflection Card */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                ]}
              >
                <View style={styles.sectionHeader}>
                  <Ionicons name="bulb-outline" size={20} color={theme.colors.gold} />
                  <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                    Reflexão Devocional
                  </Text>
                </View>
                <Text style={[styles.sectionBody, { color: theme.colors.text, fontFamily: 'Nunito_400Regular' }]}>
                  {dailyVerse.reflection}
                </Text>
              </View>

              {/* Daily Prayer Card */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
                ]}
              >
                <View style={styles.sectionHeader}>
                  <Ionicons name="heart-outline" size={20} color={theme.colors.gold} />
                  <Text style={[styles.sectionTitle, { color: theme.colors.text, fontFamily: 'Nunito_700Bold' }]}>
                    Oração do Dia
                  </Text>
                </View>
                <Text style={[styles.prayerBody, { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                  &ldquo;{dailyVerse.prayer}&rdquo;
                </Text>
              </View>

              {/* Actions */}
              <View style={styles.actionsContainer}>
                <TouchableOpacity
                  style={[styles.primaryAction, { backgroundColor: theme.colors.gold }]}
                  onPress={handleOpenInChapter}
                  accessibilityRole="button"
                  accessibilityLabel={`Ler ${dailyVerse.bookName} capítulo ${dailyVerse.chapter} no leitor`}
                >
                  <Ionicons name="book-outline" size={20} color={theme.colors.onGold} />
                  <Text style={[styles.primaryActionText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
                    Ler no Contexto ({dailyVerse.bookName} {dailyVerse.chapter})
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.secondaryAction, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}
                  onPress={handleCopy}
                  accessibilityRole="button"
                  accessibilityLabel="Copiar versículo e devocional para compartilhar"
                >
                  <Ionicons name={copied ? 'checkmark-circle' : 'copy-outline'} size={18} color={copied ? '#2E7D32' : theme.colors.text} />
                  <Text style={[styles.secondaryActionText, { color: copied ? '#2E7D32' : theme.colors.text, fontFamily: 'Nunito_600SemiBold' }]}>
                    {copied ? 'Copiado para a área de transferência!' : 'Compartilhar / Copiar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </>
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
  headerTitleGroup: {
    flex: 1,
  },
  dateText: {
    fontSize: 12,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 20,
    marginTop: 2,
  },
  closeButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 9,
    gap: 6,
  },
  tabBtnActive: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 2,
  },
  tabBtnText: {
    fontSize: 13,
  },
  content: {
    padding: 16,
    paddingBottom: 40,
    gap: 16,
  },
  themeBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  themeBadgeText: {
    fontSize: 13,
  },
  scriptureCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  quoteIcon: {
    marginBottom: 8,
    opacity: 0.8,
  },
  scriptureText: {
    fontSize: 18,
    lineHeight: 28,
    marginBottom: 12,
  },
  referenceText: {
    fontSize: 16,
    alignSelf: 'flex-end',
  },
  sectionCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 15,
  },
  sectionBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  prayerBody: {
    fontSize: 15,
    lineHeight: 22,
    fontStyle: 'italic',
  },
  actionsContainer: {
    gap: 10,
    marginTop: 8,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    gap: 8,
  },
  primaryActionText: {
    fontSize: 15,
  },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  secondaryActionText: {
    fontSize: 14,
  },
});

