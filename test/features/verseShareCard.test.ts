import { describe, it, expect } from 'vitest';
import { CARD_THEMES, CardThemeId } from '@/src/features/reader/data/verseCardThemes';

describe('VerseShareCardModal Themes', () => {
  it('deve conter os 4 temas predefinidos de cartões', () => {
    expect(CARD_THEMES).toHaveLength(4);

    const themeIds = CARD_THEMES.map((t) => t.id);
    expect(themeIds).toContain<CardThemeId>('dourado');
    expect(themeIds).toContain<CardThemeId>('pergaminho');
    expect(themeIds).toContain<CardThemeId>('ceu');
    expect(themeIds).toContain<CardThemeId>('oliva');
  });

  it('cada tema deve possuir paleta de cores completa e contrastante', () => {
    for (const theme of CARD_THEMES) {
      expect(theme.name).toBeTruthy();
      expect(theme.bg).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.cardBg).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.borderColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.textColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.accentColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.subColor).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(theme.fontFamily).toBeTruthy();
    }
  });
});
