import { useCallback, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import type { ThemeMode } from '@daynori/design-tokens';
import { defaultSecureStorage } from '../auth/secureStorage.js';

const THEME_KEY = 'daynori.appearance.theme';

/**
 * The phone's own light or dark setting, unless the person picked the other one here.
 * Picking the phone's setting again returns to following the phone.
 */
export function useThemeMode(): { themeMode: ThemeMode; toggleTheme: () => void } {
  const phoneTheme: ThemeMode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const [chosen, setChosen] = useState<ThemeMode | null>(null);
  const themeMode = chosen ?? phoneTheme;

  useEffect(() => {
    let isActive = true;
    defaultSecureStorage
      .getItemAsync(THEME_KEY)
      .then((saved) => {
        if (isActive && (saved === 'light' || saved === 'dark')) setChosen(saved);
      })
      .catch((err: unknown) => console.warn('Could not read the saved theme.', err));
    return () => {
      isActive = false;
    };
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = themeMode === 'light' ? 'dark' : 'light';
    const isPhoneTheme = next === phoneTheme;
    setChosen(isPhoneTheme ? null : next);
    const saved = isPhoneTheme
      ? defaultSecureStorage.deleteItemAsync(THEME_KEY)
      : defaultSecureStorage.setItemAsync(THEME_KEY, next);
    saved.catch((err: unknown) => console.warn('Could not save the theme.', err));
  }, [phoneTheme, themeMode]);

  return { themeMode, toggleTheme };
}
