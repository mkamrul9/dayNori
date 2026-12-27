// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseThemeMode, readThemePreference, writeThemePreference } from './themePreference';

describe('theme preference', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('accepts only known modes from the cookie', () => {
    expect(parseThemeMode('dark')).toBe('dark');
    expect(parseThemeMode(undefined)).toBe('light');
    expect(parseThemeMode('"><script>')).toBe('light');
  });

  it('remembers a choice, and follows the device when storage is blocked', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => void store.set(key, value),
      },
    });
    expect(readThemePreference()).toBe('system');
    writeThemePreference('dark');
    expect(readThemePreference()).toBe('dark');

    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('blocked');
      },
    });
    expect(() => writeThemePreference('light')).not.toThrow();
    expect(readThemePreference()).toBe('system');
  });
});
