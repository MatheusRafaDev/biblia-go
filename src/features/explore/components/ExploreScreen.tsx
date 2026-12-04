import React, { useState } from 'react';
import {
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
import { fonts } from '@/src/shared/constants/typography';
import { SearchModal } from '@/src/features/reader/components/SearchModal';
import { AiAssistantModal } from '@/src/features/reader/components/AiAssistantModal';
import { FavoritesModal } from '@/src/features/reader/components/FavoritesModal';
import { DailyVerseModal } from '@/src/features/daily/components/DailyVerseModal';

const EXPLORE_THEMES = [
  'Paz',
  'Esperança',
  'Ansiedade',
  'Fé',
  'Perdão',
  'Amor',
  'Sabedoria',
  'Gratidão',
  'Consolo',
  'Provisão',
];

export function ExploreScreen() {
  const theme = useAppTheme();
  const [searchModalVisible, setSearchModalVisible] = useState(false);
  const [aiModalVisible, setAiModalVisible] = useState(false);
  const [selectedThemeQuery, setSelectedThemeQuery] = useState<string | undefined>(undefined);
  const [favoritesModalVisible, setFavoritesModalVisible] = useState(false);
  const [dailyModalVisible, setDailyModalVisible] = useState(false);

  const handleOpenThemeGuide = (topic?: string) => {
    setSelectedThemeQuery(topic);
    setAiModalVisible(true);
  };

  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Editorial Screen Header */}
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: theme.colors.gold }]}>ESTUDO & DESCOBERTA</Text>
          <Text style={[styles.title, { color: theme.colors.text }]}>Explorar</Text>
          <Text style={[styles.subtitle, { color: theme.colors.textMuted }]}>
            Linhagens, comparação de versões, quiz e busca temática num só lugar.
          </Text>
        </View>

        {/* Search Trigger Bar */}
        <TouchableOpacity
          style={[
            styles.searchBar,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
          onPress={() => setSearchModalVisible(true)}
          accessibilityRole="button"
          accessibilityLabel="Buscar nas Escrituras ou por referência direta"
        >
          <Ionicons name="search-outline" size={20} color={theme.colors.gold} />
          <Text style={[styles.searchPlaceholder, { color: theme.colors.textMuted }]}>
            Buscar palavra, tema ou passagem (ex: Sl 23)...
          </Text>
        </TouchableOpacity>

        {/* Main Tools Grid (2x2 Editorial Cards) */}
        <View style={styles.toolsGrid}>
          <TouchableOpacity
            style={[
              styles.toolCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => router.push('/(tabs)/compare')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Comparar Versões"
          >
            <View style={[styles.toolIconBox, { backgroundColor: theme.colors.cardPastelGreen }]}>
              <Ionicons name="layers-outline" size={22} color={theme.colors.cardPastelGreenText} />
            </View>
            <Text style={[styles.toolTitle, { color: theme.colors.text }]}>Comparar versões</Text>
            <Text style={[styles.toolDesc, { color: theme.colors.textSecondary }]}>
              Concordância lado a lado entre ACF11, ARA, KJV e TB10.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toolCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => router.push('/(tabs)/characters')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Linhagens Bíblicas"
          >
            <View style={[styles.toolIconBox, { backgroundColor: theme.colors.goldBg }]}>
              <Ionicons name="git-network-outline" size={22} color={theme.colors.goldText} />
            </View>
            <Text style={[styles.toolTitle, { color: theme.colors.text }]}>Linhagens</Text>
            <Text style={[styles.toolDesc, { color: theme.colors.textSecondary }]}>
              Genealogia messiânica ilustrada e conexões bíblicas.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toolCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => router.push('/(tabs)/quiz')}
            accessibilityRole="button"
            accessibilityLabel="Abrir Quiz Bíblico"
          >
            <View style={[styles.toolIconBox, { backgroundColor: theme.colors.cardPastelPurple }]}>
              <Ionicons name="school-outline" size={22} color={theme.colors.cardPastelPurpleText} />
            </View>
            <Text style={[styles.toolTitle, { color: theme.colors.text }]}>Quiz bíblico</Text>
            <Text style={[styles.toolDesc, { color: theme.colors.textSecondary }]}>
              Desafios por tema com revisão e histórico local.
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.toolCard,
              { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
            ]}
            onPress={() => handleOpenThemeGuide(undefined)}
            accessibilityRole="button"
            accessibilityLabel="Abrir Guia Temático das Escrituras"
          >
            <View style={[styles.toolIconBox, { backgroundColor: theme.colors.cardPastelBlue }]}>
              <Ionicons name="sparkles-outline" size={22} color={theme.colors.cardPastelBlueText} />
            </View>
            <Text style={[styles.toolTitle, { color: theme.colors.text }]}>Guia temático</Text>
            <Text style={[styles.toolDesc, { color: theme.colors.textSecondary }]}>
              Passagens curadas para cada momento da vida.
            </Text>
          </TouchableOpacity>
        </View>

        {/* Curated Theme Pills */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: theme.colors.textMuted }]}>
            TEMAS EM DESTAQUE
          </Text>
          <View style={styles.chipsWrap}>
            {EXPLORE_THEMES.map((item) => (
              <TouchableOpacity
                key={item}
                style={[
                  styles.themeChip,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
                onPress={() => handleOpenThemeGuide(item)}
                accessibilityRole="button"
                accessibilityLabel={`Explorar tema ${item}`}
              >
                <Text style={[styles.themeChipText, { color: theme.colors.textSecondary }]}>
                  {item}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Secondary Shortcuts */}
        <View
          style={[
            styles.listCard,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
          ]}
        >
          <TouchableOpacity
            style={[styles.listRow, { borderBottomColor: theme.colors.border, borderBottomWidth: 1 }]}
            onPress={() => setFavoritesModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Abrir versículos favoritos e notas"
          >
            <View style={styles.listRowLeft}>
              <Ionicons name="bookmark-outline" size={20} color={theme.colors.gold} />
              <View>
                <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                  Favoritos e anotações
                </Text>
                <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                  Seus destaques e notas de estudo salvos
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.listRow}
            onPress={() => setDailyModalVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Abrir sabedoria cristã e frase do dia"
          >
            <View style={styles.listRowLeft}>
              <Ionicons name="sunny-outline" size={20} color={theme.colors.gold} />
              <View>
                <Text style={[styles.listRowTitle, { color: theme.colors.text }]}>
                  Sabedoria cristã do dia
                </Text>
                <Text style={[styles.listRowSub, { color: theme.colors.textMuted }]}>
                  Reflexão diária, oração e frases edificantes
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} />
          </TouchableOpacity>
        </View>
      </ScrollView>

      <SearchModal visible={searchModalVisible} onClose={() => setSearchModalVisible(false)} />
      <AiAssistantModal
        visible={aiModalVisible}
        initialQuery={selectedThemeQuery}
        onClose={() => setAiModalVisible(false)}
      />
      <FavoritesModal
        visible={favoritesModalVisible}
        onClose={() => setFavoritesModalVisible(false)}
      />
      <DailyVerseModal
        visible={dailyModalVisible}
        initialTab="quote"
        onClose={() => setDailyModalVisible(false)}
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
    paddingBottom: 32,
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
  subtitle: {
    fontFamily: fonts.uiRegular,
    fontSize: 14,
    lineHeight: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 24,
    borderWidth: 1,
  },
  searchPlaceholder: {
    fontFamily: fonts.uiSemiBold,
    fontSize: 14,
    flex: 1,
  },
  toolsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  toolCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 20,
    borderWidth: 1,
    padding: 16,
    gap: 8,
  },
  toolIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolTitle: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 19,
  },
  toolDesc: {
    fontFamily: fonts.uiRegular,
    fontSize: 13,
    lineHeight: 18,
  },
  sectionBlock: {
    gap: 10,
  },
  sectionEyebrow: {
    fontFamily: fonts.uiExtraBold,
    fontSize: 12,
    letterSpacing: 1.4,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  themeChip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  themeChipText: {
    fontFamily: fonts.uiBold,
    fontSize: 13,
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
    paddingVertical: 16,
    minHeight: 62,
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
});
