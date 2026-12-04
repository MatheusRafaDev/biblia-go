import { describe, it, expect, beforeEach } from 'vitest';
import { useThemeStore } from '@/src/shared/hooks/useTheme';

describe('useThemeStore (Dark Theme & Persistence)', () => {
  beforeEach(() => {
    useThemeStore.setState({ preference: 'system' });
  });

  it('alterna corretamente entre tema escuro e claro via toggleDarkMode', () => {
    useThemeStore.getState().toggleDarkMode(false);
    expect(useThemeStore.getState().preference).toBe('dark');

    useThemeStore.getState().toggleDarkMode(true);
    expect(useThemeStore.getState().preference).toBe('light');
  });

  it('aceita preferência explícita light, dark ou system', () => {
    useThemeStore.getState().setPreference('dark');
    expect(useThemeStore.getState().preference).toBe('dark');

    useThemeStore.getState().setPreference('system');
    expect(useThemeStore.getState().preference).toBe('system');
  });
});
