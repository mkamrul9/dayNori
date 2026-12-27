import type { ThemeMode } from '@daynori/design-tokens';

export type ThemePreference = 'light' | 'dark' | 'system';

const STORAGE_KEY = 'daynori_theme';

/** Holds only "light" or "dark", so the server can send the first page in the right colours. */
export const THEME_MODE_COOKIE = 'daynori_theme_mode';

export function parseThemeMode(value: string | undefined): ThemeMode {
  return value === 'dark' ? 'dark' : 'light';
}

export function readThemePreference(): ThemePreference {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch {
    // Storage can be blocked; following the device setting is the safe default.
  }
  return 'system';
}

export function writeThemePreference(preference: ThemePreference): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    // Storage can be blocked; the choice then lasts for this visit only.
  }
}

export function rememberThemeMode(mode: ThemeMode): void {
  document.cookie = `${THEME_MODE_COOKIE}=${mode}; Path=/; Max-Age=31536000; SameSite=Lax`;
}
