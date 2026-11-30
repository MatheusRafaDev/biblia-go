import React from 'react';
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
import { useAppTheme } from '@/src/shared/hooks/useTheme';
import { DailyQuoteView } from './DailyQuoteView';
import { DailyQuote } from '../data/dailyQuotes';

interface DailyQuoteModalProps {
  visible: boolean;
  onClose: () => void;
  quote?: DailyQuote;
}

export function DailyQuoteModal({ visible, onClose, quote }: DailyQuoteModalProps) {
  const theme = useAppTheme();

  const todayFormatted = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <SafeAreaView style={[styles.container, { backgroundColor: theme.colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <View style={styles.headerTitleGroup}>
            <Text
              style={[
                styles.dateText,
                { color: theme.colors.textMuted, fontFamily: 'Nunito_600SemiBold' },
              ]}
            >
              {todayFormatted.charAt(0).toUpperCase() + todayFormatted.slice(1)}
            </Text>
            <Text
              style={[
                styles.headerTitle,
                { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' },
              ]}
            >
              Frase do Dia
            </Text>
          </View>

          <TouchableOpacity
            style={styles.closeButton}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Fechar frase do dia"
          >
            <Ionicons name="close" size={26} color={theme.colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <DailyQuoteView onClose={onClose} initialQuote={quote} />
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
  content: {
    padding: 16,
    paddingBottom: 40,
  },
});
