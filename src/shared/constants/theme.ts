export const palette = {
  // Papel (Light) — Edição Sagrada v2.0 (WCAG AA compliant)
  creamBg: '#FAF7F0',          // Papel
  cardBgLight: '#FFFFFF',      // Superfície
  parchment: '#F3ECDD',        // Pergaminho
  borderParchment: '#E6DECF',  // Borda papel
  charcoalInk: '#1C1917',      // Tinta
  sepiaSlate: '#4A443D',       // Tinta secundária
  subtleInk: '#6F665A',        // Tinta suave (5,3:1 AA sobre papel)
  sacredGold: '#8A5A1B',       // Ouro (5,5:1 AA sobre papel)
  sacredGoldHover: '#6B4510',  // Ouro escuro / texto sobre dourado suave
  champagneGoldLight: '#F6EBD3', // Cartão ouro suave
  goldBorderLight: '#E6D3A8',  // Borda cartão ouro
  liturgicalWine: '#7A2E3A',   // Vinho / palavras de Jesus (8,6:1 AA)

  // Quick-action pastel cards (Light)
  pastelGold: '#F6EBD3',
  pastelGreen: '#F0F5ED',
  pastelGreenText: '#2F4A2B',
  pastelBlue: '#EFF4F8',
  pastelBlueText: '#1F3B52',
  pastelCoral: '#FAF0EB',
  pastelCoralText: '#7A2E3A',
  pastelPurple: '#F4EFF7',
  pastelPurpleText: '#44305A',

  // Marca-texto de versículos (Light)
  highlightYellow: '#FDEBB8',  // Amarelo vela
  highlightGreen: '#DBE9D4',   // Verde oliva
  highlightBlue: '#D5E6F5',    // Azul céu
  highlightCoral: '#F7D9D0',   // Coral rosa

  // Vigília (Dark) — Edição Sagrada v2.0 (WCAG AA compliant)
  darkBg: '#131211',           // Noite
  darkSurface: '#1C1A18',      // Superfície
  darkSurfaceElevated: '#262320', // Elevada
  darkTabBarBg: '#151413',     // Tab bar noite
  darkBorder: '#34302B',       // Borda noite
  darkTextPrimary: '#EDE8E0',  // Texto
  darkTextSecondary: '#C4BCB0', // Texto secundário
  darkTextMuted: '#968D80',    // Texto suave (5,7:1 AA)
  darkGoldPrimary: '#D9B554',  // Ouro vela (9,5:1 AA)
  darkGoldLight: '#2A2316',    // Cartão ouro vigília
  darkGoldBorder: '#4A3C1C',   // Borda cartão ouro vigília
  darkWine: '#E08A93',         // Vinho claro / palavras de Jesus (7,3:1 AA)

  // Quick-action cards (Vigília)
  darkPastelBlue: '#17222C',
  darkPastelBlueText: '#A9C6DD',
  darkPastelGreen: '#18241B',
  darkPastelGreenText: '#B5D1AD',
  darkPastelPurple: '#22192B',
  darkPastelPurpleText: '#CDB6E0',

  // Marca-texto de versículos (Vigília)
  darkHighlightYellow: '#3B3117',
  darkHighlightGreen: '#1F3021',
  darkHighlightBlue: '#1B2C3B',
  darkHighlightCoral: '#3B2320',
};

export const VERSE_HIGHLIGHTS = [
  { id: 'yellow', label: 'Amarelo vela', color: palette.highlightYellow, darkColor: palette.darkHighlightYellow },
  { id: 'green', label: 'Verde oliva', color: palette.highlightGreen, darkColor: palette.darkHighlightGreen },
  { id: 'blue', label: 'Azul céu', color: palette.highlightBlue, darkColor: palette.darkHighlightBlue },
  { id: 'coral', label: 'Coral rosa', color: palette.highlightCoral, darkColor: palette.darkHighlightCoral },
] as const;

export const HIGHLIGHT_COLOR_FAMILIES = [
  {
    ...VERSE_HIGHLIGHTS[0],
    aliases: [palette.highlightYellow, palette.darkHighlightYellow, '#FFF59D', '#FEF08A', '#FFE699'],
  },
  {
    ...VERSE_HIGHLIGHTS[1],
    aliases: [palette.highlightGreen, palette.darkHighlightGreen, '#C8E6C9', '#BBF7D0', '#A7F3D0'],
  },
  {
    ...VERSE_HIGHLIGHTS[2],
    aliases: [palette.highlightBlue, palette.darkHighlightBlue, '#BBDEFB', '#BAE6FD'],
  },
  {
    ...VERSE_HIGHLIGHTS[3],
    aliases: [palette.highlightCoral, palette.darkHighlightCoral, '#FFCCBC', '#FECDD3', '#FFE0B2'],
  },
] as const;

export function getHighlightFamilyId(color?: string | null): string | null {
  if (!color) return null;
  const upper = color.trim().toUpperCase();
  for (const family of HIGHLIGHT_COLOR_FAMILIES) {
    if (family.aliases.some((hex) => hex.toUpperCase() === upper)) {
      return family.id;
    }
  }
  return upper;
}

export function matchesHighlightFamily(color: string | null | undefined, filterId: string): boolean {
  if (!filterId || filterId === 'todos') return true;
  const familyId = getHighlightFamilyId(color);
  return familyId === filterId || familyId === filterId.trim().toUpperCase();
}

export const themeLight = {
  isDark: false,
  colors: {
    background: palette.creamBg,
    surface: palette.cardBgLight,
    surfaceMuted: palette.parchment,
    surfaceSubtle: '#EDE5D6',
    border: palette.borderParchment,
    text: palette.charcoalInk,
    textSecondary: palette.sepiaSlate,
    textMuted: palette.subtleInk,
    primary: palette.sacredGold,
    primaryLight: palette.champagneGoldLight,
    gold: palette.sacredGold,
    goldText: palette.sacredGoldHover,
    goldBg: palette.champagneGoldLight,
    goldBorder: palette.goldBorderLight,
    onGold: '#FFFFFF',
    wine: palette.liturgicalWine,
    verseNumber: palette.sacredGold,
    floatingBarBg: palette.charcoalInk,
    floatingBarText: palette.creamBg,
    floatingBarAccent: palette.darkGoldPrimary,
    floatingBarOnAccent: palette.charcoalInk,
    cardPastelBlue: palette.pastelBlue,
    cardPastelBlueText: palette.pastelBlueText,
    cardPastelYellow: palette.pastelGold,
    cardPastelGreen: palette.pastelGreen,
    cardPastelGreenText: palette.pastelGreenText,
    cardPastelCoral: palette.pastelCoral,
    cardPastelPurple: palette.pastelPurple,
    cardPastelPurpleText: palette.pastelPurpleText,
    tabBarBg: palette.creamBg,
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
    goldText: palette.darkGoldPrimary,
    goldBg: palette.darkGoldLight,
    goldBorder: palette.darkGoldBorder,
    onGold: palette.charcoalInk,
    wine: palette.darkWine,
    verseNumber: palette.darkGoldPrimary,
    floatingBarBg: palette.darkSurfaceElevated,
    floatingBarText: palette.darkTextPrimary,
    floatingBarAccent: palette.darkGoldPrimary,
    floatingBarOnAccent: palette.charcoalInk,
    cardPastelBlue: palette.darkPastelBlue,
    cardPastelBlueText: palette.darkPastelBlueText,
    cardPastelYellow: palette.darkGoldLight,
    cardPastelGreen: palette.darkPastelGreen,
    cardPastelGreenText: palette.darkPastelGreenText,
    cardPastelCoral: '#291B18',
    cardPastelPurple: palette.darkPastelPurple,
    cardPastelPurpleText: palette.darkPastelPurpleText,
    tabBarBg: palette.darkTabBarBg,
    tabBarBorder: palette.darkBorder,
    tabBarActive: palette.darkGoldPrimary,
    tabBarInactive: palette.darkTextMuted,
    highContrastText: '#FFFFFF',
    focusOutline: palette.darkGoldPrimary,
  },
};

export type AppTheme = typeof themeLight;
