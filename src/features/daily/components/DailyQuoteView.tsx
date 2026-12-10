import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { useReaderStore } from '@/src/shared/stores/useReaderStore';
import { DailyQuote } from '../data/dailyQuotes';
import { getDailyQuote, getRandomQuote, formatDailyQuoteShare } from '../utils/getDailyQuote';
import { copyOrShareText } from '@/src/shared/utils/clipboardHelper';

interface DailyQuoteViewProps {
  onClose?: () => void;
  initialQuote?: DailyQuote;
}

export function DailyQuoteView({ onClose, initialQuote }: DailyQuoteViewProps) {
  const theme = useAppTheme();
  const goToPassage = useReaderStore((s) => s.goToPassage);

  const [currentQuote, setCurrentQuote] = useState<DailyQuote>(
    () => initialQuote ?? getDailyQuote()
  );
  const [copied, setCopied] = useState(false);

  const handleShuffleQuote = () => {
    const next = getRandomQuote(currentQuote.id);
    setCurrentQuote(next);
  };

  const handleOpenRelatedVerse = () => {
    if (!currentQuote.relatedVerse) return;
    const { bookId, chapter, verse } = currentQuote.relatedVerse;
    goToPassage(bookId, chapter, verse);
    onClose?.();
    router.navigate('/(tabs)/bible');
  };

  const handleCopyOrShare = async () => {
    const formatted = formatDailyQuoteShare(currentQuote);
    await copyOrShareText(
      formatted,
      `Frase do Dia: ${currentQuote.author} — Bíblia Go`
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <View style={styles.container}>
      {/* Theme Pill Badge */}
      <View
        style={[
          styles.themeBadge,
          {
            backgroundColor: theme.colors.cardPastelYellow,
            borderColor: theme.colors.border,
            borderWidth: 1,
          },
        ]}
      >
        <Ionicons name="sparkles" size={14} color={theme.colors.gold} />
        <Text
          style={[
            styles.themeBadgeText,
            { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' },
          ]}
        >
          {currentQuote.theme}
        </Text>
      </View>

      {/* Main Quote Card */}
      <View
        style={[
          styles.quoteCard,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={styles.quoteHeaderRow}>
          <Ionicons
            name="chatbubble-ellipses-outline"
            size={28}
            color={theme.colors.gold}
            style={styles.quoteIcon}
          />
          {currentQuote.source && (
            <View
              style={[
                styles.sourcePill,
                { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.border },
              ]}
            >
              <Ionicons name="book-outline" size={12} color={theme.colors.gold} />
              <Text
                style={[
                  styles.sourcePillText,
                  { color: theme.colors.textSecondary, fontFamily: 'Nunito_600SemiBold' },
                ]}
                numberOfLines={1}
              >
                {currentQuote.source}
              </Text>
            </View>
          )}
        </View>

        <Text
          style={[
            styles.quoteText,
            { color: theme.colors.text, fontFamily: 'Nunito_700Bold' },
          ]}
        >
          &ldquo;{currentQuote.quote}&rdquo;
        </Text>

        <View style={styles.authorSection}>
          <View style={styles.authorInfo}>
            <Text
              style={[
                styles.authorName,
                { color: theme.colors.gold, fontFamily: 'Nunito_800ExtraBold' },
              ]}
            >
              — {currentQuote.author}
            </Text>
            <Text
              style={[
                styles.authorDetails,
                { color: theme.colors.textMuted, fontFamily: 'Nunito_400Regular' },
              ]}
            >
              {currentQuote.authorRole}
              {currentQuote.period ? ` • ${currentQuote.period}` : ''}
            </Text>
          </View>
        </View>
      </View>

      {/* Devotional Reflection Card */}
      <View
        style={[
          styles.sectionCard,
          {
            backgroundColor: theme.colors.surfaceMuted,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={styles.sectionHeader}>
          <Ionicons name="bulb-outline" size={20} color={theme.colors.gold} />
          <Text
            style={[
              styles.sectionTitle,
              { color: theme.colors.text, fontFamily: 'Nunito_700Bold' },
            ]}
          >
            Reflexão Devocional
          </Text>
        </View>
        <Text
          style={[
            styles.sectionBody,
            { color: theme.colors.text, fontFamily: 'Nunito_400Regular' },
          ]}
        >
          {currentQuote.reflection}
        </Text>
      </View>

      {/* Related Biblical Passage Card */}
      {currentQuote.relatedVerse && (
        <View
          style={[
            styles.sectionCard,
            {
              backgroundColor: theme.colors.surfaceMuted,
              borderColor: theme.colors.border,
            },
          ]}
        >
          <View style={styles.sectionHeader}>
            <Ionicons name="book-outline" size={20} color={theme.colors.gold} />
            <Text
              style={[
                styles.sectionTitle,
                { color: theme.colors.text, fontFamily: 'Nunito_700Bold' },
              ]}
            >
              Conexão Bíblica
            </Text>
          </View>

          <Text
            style={[
              styles.relatedVerseText,
              { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' },
            ]}
          >
            &ldquo;{currentQuote.relatedVerse.text}&rdquo;
          </Text>

          <View style={styles.relatedVerseFooter}>
            <Text
              style={[
                styles.relatedVerseRef,
                { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' },
              ]}
            >
              {currentQuote.relatedVerse.bookName} {currentQuote.relatedVerse.chapter}:
              {currentQuote.relatedVerse.verse}
            </Text>

            <TouchableOpacity
              style={[
                styles.readVerseBtn,
                { backgroundColor: theme.colors.cardPastelYellow, borderColor: theme.colors.border },
              ]}
              onPress={handleOpenRelatedVerse}
              accessibilityRole="button"
              accessibilityLabel={`Ler ${currentQuote.relatedVerse.bookName} ${currentQuote.relatedVerse.chapter}:${currentQuote.relatedVerse.verse} no contexto da Bíblia`}
            >
              <Text
                style={[
                  styles.readVerseBtnText,
                  { color: theme.colors.gold, fontFamily: 'Nunito_700Bold' },
                ]}
              >
                Ler na Bíblia
              </Text>
              <Ionicons name="arrow-forward" size={14} color={theme.colors.gold} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Actions */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity
          style={[
            styles.primaryAction,
            { backgroundColor: theme.colors.gold },
          ]}
          onPress={handleCopyOrShare}
          accessibilityRole="button"
          accessibilityLabel="Compartilhar ou copiar frase do dia"
        >
          <Ionicons
            name={copied ? 'checkmark-circle' : 'share-social-outline'}
            size={18}
            color={theme.colors.onGold}
          />
          <Text
            style={[
              styles.primaryActionText,
              { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' },
            ]}
          >
            {copied ? 'Copiado para a área de transferência!' : 'Compartilhar Frase'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.secondaryAction,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
          onPress={handleShuffleQuote}
          accessibilityRole="button"
          accessibilityLabel="Explorar outra frase de sabedoria cristã"
        >
          <Ionicons name="shuffle-outline" size={18} color={theme.colors.gold} />
          <Text
            style={[
              styles.secondaryActionText,
              { color: theme.colors.text, fontFamily: 'Nunito_600SemiBold' },
            ]}
          >
            Explorar Outra Frase
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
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
  quoteCard: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
    gap: 12,
  },
  quoteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  quoteIcon: {
    opacity: 0.8,
  },
  sourcePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    maxWidth: 200,
  },
  sourcePillText: {
    fontSize: 12,
  },
  quoteText: {
    fontSize: 18,
    lineHeight: 28,
  },
  authorSection: {
    marginTop: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(154, 103, 38, 0.2)',
    paddingTop: 10,
  },
  authorInfo: {
    gap: 2,
  },
  authorName: {
    fontSize: 16,
  },
  authorDetails: {
    fontSize: 13,
  },
  sectionCard: {
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    gap: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
  },
  sectionBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  relatedVerseText: {
    fontSize: 15,
    lineHeight: 22,
    fontStyle: 'italic',
  },
  relatedVerseFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  relatedVerseRef: {
    fontSize: 14,
  },
  readVerseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  readVerseBtnText: {
    fontSize: 12,
  },
  actionsContainer: {
    gap: 10,
    marginTop: 4,
  },
  primaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderRadius: 12,
    gap: 8,
    paddingHorizontal: 16,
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
    paddingHorizontal: 16,
  },
  secondaryActionText: {
    fontSize: 14,
  },
});
