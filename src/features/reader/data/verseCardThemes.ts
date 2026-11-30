import { Platform } from 'react-native';

export type CardThemeId = 'dourado' | 'pergaminho' | 'ceu' | 'oliva';

export interface CardTheme {
  id: CardThemeId;
  name: string;
  bg: string;
  cardBg: string;
  borderColor: string;
  textColor: string;
  accentColor: string;
  subColor: string;
  fontFamily: string;
}

export const CARD_THEMES: CardTheme[] = [
  {
    id: 'dourado',
    name: 'Dourado Imperial',
    bg: '#14120E',
    cardBg: '#1E1B15',
    borderColor: '#D4AF37',
    textColor: '#F5F0E6',
    accentColor: '#D4AF37',
    subColor: '#C5A059',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
  },
  {
    id: 'pergaminho',
    name: 'Pergaminho Sagrado',
    bg: '#FDFBF7',
    cardBg: '#F5EFE6',
    borderColor: '#D4C5B0',
    textColor: '#2C2419',
    accentColor: '#8C6D46',
    subColor: '#786851',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
  },
  {
    id: 'ceu',
    name: 'Céu Sereno',
    bg: '#0F172A',
    cardBg: '#1E293B',
    borderColor: '#38BDF8',
    textColor: '#F8FAFC',
    accentColor: '#38BDF8',
    subColor: '#94A3B8',
    fontFamily: 'Nunito_700Bold',
  },
  {
    id: 'oliva',
    name: 'Monte das Oliveiras',
    bg: '#132A13',
    cardBg: '#1B3B1A',
    borderColor: '#4F772D',
    textColor: '#ECF39E',
    accentColor: '#90A955',
    subColor: '#A3B18A',
    fontFamily: Platform.select({ ios: 'Georgia', android: 'serif', default: 'Georgia, serif' }),
  },
];
