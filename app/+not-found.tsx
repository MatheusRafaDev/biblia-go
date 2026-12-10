import React from 'react';
import { Link, Stack } from 'expo-router';
import { StyleSheet, View, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAppTheme } from '@/src/shared/hooks/useTheme';

export default function NotFoundScreen() {
  const theme = useAppTheme();

  return (
    <>
      <Stack.Screen options={{ title: 'Página Não Encontrada' }} />
      <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
        <View style={[styles.iconCircle, { backgroundColor: theme.colors.surfaceMuted, borderColor: theme.colors.gold }]}>
          <Ionicons name="book-outline" size={32} color={theme.colors.gold} />
        </View>

        <Text style={[styles.title, { color: theme.colors.text, fontFamily: 'Nunito_800ExtraBold' }]}>
          Passagem não encontrada
        </Text>

        <Text style={[styles.subtitle, { color: theme.colors.textSecondary, fontFamily: 'Nunito_400Regular' }]}>
          A página ou referência solicitada não pôde ser localizada.
        </Text>

        <Link href="/" style={styles.link}>
          <View style={[styles.linkButton, { backgroundColor: theme.colors.gold }]}>
            <Ionicons name="arrow-back" size={16} color={theme.colors.onGold} />
            <Text style={[styles.linkText, { color: theme.colors.onGold, fontFamily: 'Nunito_700Bold' }]}>
              Retornar à Leitura da Bíblia
            </Text>
          </View>
        </Link>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
    maxWidth: 300,
  },
  link: {
    marginTop: 8,
  },
  linkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    minHeight: 44,
  },
  linkText: {
    fontSize: 15,
  },
});

