import { useColorScheme } from 'react-native';
import { create } from 'zustand';
import { themeLight, themeDark, AppTheme } from '../constants/theme';

export type ColorModePreference = 'system' | 'light' | 'dark';

interface ThemeStore {
  preference: ColorModePreference;
  setPreference: (preference: ColorModePreference) => void;
}

export const useThemeStore = create<ThemeStore>((set) => ({
  preference: 'light',
  setPreference: (preference) => set({ preference }),
}));

export function useAppTheme(): AppTheme {
  const preference = useThemeStore((state) => state.preference);
  const systemScheme = useColorScheme();

  if (preference === 'dark') return themeDark;
  if (preference === 'system' && systemScheme === 'dark') return themeDark;
  return themeLight;
}
