import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { themeLight, themeDark, AppTheme } from '../constants/theme';

export type ColorModePreference = 'system' | 'light' | 'dark';

const WEB_THEME_STORAGE_KEY = 'biblia_go_theme_preference';

function readInitialThemePreference(): ColorModePreference {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(WEB_THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light' || saved === 'system') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access restrictions
  }
  return 'system';
}

function persistWebThemePreference(preference: ColorModePreference): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(WEB_THEME_STORAGE_KEY, preference);
    }
  } catch {
    // Ignore storage access restrictions
  }
}

interface ThemeStore {
  preference: ColorModePreference;
  setPreference: (preference: ColorModePreference) => void;
  toggleDarkMode: (currentlyDark: boolean) => void;
}

export const useThemeStore = create<ThemeStore>((set) => ({
  preference: readInitialThemePreference(),
  setPreference: (preference) => {
    persistWebThemePreference(preference);
    set({ preference });
  },
  toggleDarkMode: (currentlyDark) => {
    const next: ColorModePreference = currentlyDark ? 'light' : 'dark';
    persistWebThemePreference(next);
    set({ preference: next });
  },
}));

export function useAppTheme(): AppTheme {
  const preference = useThemeStore((state) => state.preference);
  const systemScheme = useColorScheme();

  if (preference === 'dark') return themeDark;
  if (preference === 'system' && systemScheme === 'dark') return themeDark;
  return themeLight;
}
