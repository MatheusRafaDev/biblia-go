export const palette = {
  // Light mode colors - Papel Bíblico & Ouro Editorial Sagrado
  creamBg: '#FAF7F0',
  charcoalInk: '#1C1917',
  sepiaSlate: '#57534E',
  subtleInk: '#8C8275',
  sacredGold: '#9A6726',
  sacredGoldHover: '#84551E',
  champagneGoldLight: '#FBF4E8',
  borderParchment: '#E8E2D6',
  cardBgLight: '#FFFFFF',

  // Liturgical & parchment subtle accents
  pastelGold: '#FAF4E8',
  pastelGreen: '#F0F5ED',
  pastelBlue: '#EFF4F8',
  pastelCoral: '#FAF0EB',
  pastelPurple: '#F4EFF7',

  // Liturgical highlight marker colors for verses
  highlightYellow: '#FDEBB8',
  highlightGreen: '#DBE9D4',
  highlightBlue: '#D5E6F5',
  highlightCoral: '#F7D9D0',

  // Dark mode colors - Vigília Noturna & Luz de Velas
  darkBg: '#131211',
  darkSurface: '#1D1B19',
  darkSurfaceElevated: '#262320',
  darkBorder: '#302C27',
  darkTextPrimary: '#EDE8E0',
  darkTextSecondary: '#B8B0A5',
  darkTextMuted: '#7D756C',
  darkGoldPrimary: '#D4AF37',
  darkGoldLight: '#2A2316',
};

export const themeLight = {
  isDark: false,
  colors: {
    background: palette.creamBg,
    surface: palette.cardBgLight,
    surfaceMuted: '#F5EFE3',
    surfaceSubtle: '#EDE5D6',
    border: palette.borderParchment,
    text: palette.charcoalInk,
    textSecondary: palette.sepiaSlate,
    textMuted: palette.subtleInk,
    primary: palette.sacredGold,
    primaryLight: palette.champagneGoldLight,
    gold: palette.sacredGold,
    verseNumber: '#A16207',
    cardPastelBlue: palette.pastelBlue,
    cardPastelYellow: palette.pastelGold,
    cardPastelGreen: palette.pastelGreen,
    cardPastelCoral: palette.pastelCoral,
    cardPastelPurple: palette.pastelPurple,
    tabBarBg: '#FAF7F0',
    tabBarBorder: palette.borderParchment,
    tabBarActive: palette.sacredGold,
    tabBarInactive: palette.subtleInk,
    highContrastText: '#0C0A09',
    focusOutline: palette.sacredGoldHover,
  },
};

export const themeDark = {
  isDark: true,
  colors: {
    background: palette.darkBg,
    surface: palette.darkSurface,
    surfaceMuted: palette.darkSurfaceElevated,
    surfaceSubtle: '#302C28',
    border: palette.darkBorder,
    text: palette.darkTextPrimary,
    textSecondary: palette.darkTextSecondary,
    textMuted: palette.darkTextMuted,
    primary: palette.darkGoldPrimary,
    primaryLight: palette.darkGoldLight,
    gold: palette.darkGoldPrimary,
    verseNumber: palette.darkGoldPrimary,
    cardPastelBlue: '#17222C',
    cardPastelYellow: '#262116',
    cardPastelGreen: '#18241B',
    cardPastelCoral: '#291B18',
    cardPastelPurple: '#22192B',
    tabBarBg: '#151413',
    tabBarBorder: palette.darkBorder,
    tabBarActive: palette.darkGoldPrimary,
    tabBarInactive: palette.darkTextMuted,
    highContrastText: '#FFFFFF',
    focusOutline: palette.darkGoldPrimary,
  },
};

export type AppTheme = typeof themeLight;
