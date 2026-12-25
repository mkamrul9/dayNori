'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  colors,
  TONE_NAMES,
  tones,
  type DaynoriColors,
  type ThemeMode,
} from '@daynori/design-tokens';
import { toast } from '../feedback/toast';
import { useAuth } from './AuthContext';
import {
  readThemePreference,
  rememberThemeMode,
  writeThemePreference,
  type ThemePreference,
} from './themePreference';

export type ShellModal =
  | 'search'
  | 'create'
  | 'help'
  | 'account'
  | 'onboarding'
  | 'onboarding-replay'
  | 'sync-diagnostics'
  | 'recovery-export'
  | 'conflict-review'
  | 'workspace-portability'
  | 'assistant'
  | 'assistant-preview'
  | null;

export interface ShellContextType {
  themeMode: ThemeMode;
  themePreference: ThemePreference;
  toggleTheme: () => void;
  setTheme: (mode: ThemePreference) => void;
  textScale: number;
  setTextScale: (scale: number) => void;
  direction: 'ltr' | 'rtl';
  setDirection: (dir: 'ltr' | 'rtl') => void;
  language: 'en' | 'bn';
  setLanguage: (lang: 'en' | 'bn') => void;
  activeModal: ShellModal;
  openModal: (modal: ShellModal) => void;
  closeModal: () => void;
  isMobileDrawerOpen: boolean;
  setMobileDrawerOpen: (open: boolean) => void;
  routeAnnouncement: string;
  shortcutsEnabled: boolean;
  setShortcutsEnabled: (enabled: boolean) => void;
}

/** Exposes the shared colour tokens to stylesheets, so rules never repeat a hex value. */
function themeVariables(palette: DaynoriColors, mode: ThemeMode): React.CSSProperties {
  return {
    '--dn-background': palette.background,
    '--dn-surface': palette.surface,
    '--dn-surface-raised': palette.surfaceRaised,
    '--dn-text': palette.text.primary,
    '--dn-text-secondary': palette.text.secondary,
    '--dn-text-muted': palette.text.muted,
    '--dn-action': palette.action.primary,
    '--dn-action-hover': palette.action.primaryHover,
    '--dn-action-label': palette.action.label,
    '--dn-action-subtle': palette.action.subtle,
    '--dn-action-subtle-text': palette.action.subtleText,
    '--dn-disabled': palette.action.disabled,
    '--dn-disabled-text': palette.action.disabledText,
    '--dn-danger': palette.status.danger,
    '--dn-border': palette.border.subtle,
    '--dn-border-strong': palette.border.strong,
    ...Object.fromEntries(
      TONE_NAMES.flatMap((name) => [
        [`--tone-${name}-soft`, tones[name][mode].soft],
        [`--tone-${name}-ink`, tones[name][mode].ink],
        [`--tone-${name}-solid`, tones[name][mode].solid],
      ])
    ),
  } as React.CSSProperties;
}

const ShellContext = createContext<ShellContextType | undefined>(undefined);

export const useShell = () => {
  const context = useContext(ShellContext);
  if (!context) {
    throw new Error('useShell must be used within a ShellProvider');
  }
  return context;
};

/** Dialogs that need an account, with the reason shown on the sign-in dialog. */
const ACCOUNT_MODALS: Partial<Record<NonNullable<ShellModal>, string>> = {
  search: 'Sign in to search your notes, tasks and files.',
  create: 'Sign in to add things and keep them safe.',
  assistant: 'Sign in so Nori can save what you say.',
  'sync-diagnostics': 'Sign in to see how your devices are syncing.',
  'recovery-export': 'Sign in to save a copy of your work.',
  'conflict-review': 'Sign in to compare your changes.',
  'workspace-portability': 'Sign in to export or import your things.',
};

export const ShellProvider: React.FC<{
  children: React.ReactNode;
  initialThemeMode?: ThemeMode;
}> = ({ children, initialThemeMode = 'light' }) => {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated, isLoading: isCheckingSession, openAuthModal } = useAuth();

  // The first render must match the server's, so it uses the mode from the cookie. The saved
  // preference and the device setting are read straight after.
  const [themePreference, setThemePreference] = useState<ThemePreference>('system');
  const [systemIsDark, setSystemIsDark] = useState(initialThemeMode === 'dark');

  useEffect(() => {
    setThemePreference(readThemePreference());
    if (window.matchMedia) {
      setSystemIsDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => {
      setSystemIsDark(e.matches);
    };
    media.addEventListener('change', handler);
    return () => media.removeEventListener('change', handler);
  }, []);

  const themeMode: ThemeMode =
    themePreference === 'system' ? (systemIsDark ? 'dark' : 'light') : themePreference;

  const setTheme = useCallback((preference: ThemePreference) => {
    setThemePreference(preference);
    writeThemePreference(preference);
  }, []);

  const toggleTheme = useCallback(
    () => setTheme(themeMode === 'light' ? 'dark' : 'light'),
    [setTheme, themeMode]
  );

  const [textScale, setTextScale] = useState<number>(100);
  const [direction, setDirection] = useState<'ltr' | 'rtl'>('ltr');
  const [language, setLanguage] = useState<'en' | 'bn'>('en');
  const [activeModal, setActiveModal] = useState<ShellModal>(null);
  const [isMobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [routeAnnouncement, setRouteAnnouncement] = useState('');
  const [shortcutsEnabled, setShortcutsEnabled] = useState<boolean>(true);

  // Synchronize data-theme attribute on <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeMode);
    document.documentElement.style.colorScheme = themeMode;
    rememberThemeMode(themeMode);
    document.documentElement.dir = direction;
    if (typeof window !== 'undefined') {
      (window as unknown as { __daynoriShell?: unknown }).__daynoriShell = {
        setTheme,
        toggleTheme,
        getTheme: () => themeMode,
      };
    }
  }, [themeMode, direction, toggleTheme, setTheme]);

  // Announce route changes to assistive technology
  useEffect(() => {
    let name = 'Home';
    if (pathname.startsWith('/today')) name = 'Today';
    else if (pathname.startsWith('/plan/calendar')) name = 'Plan: Calendar';
    else if (pathname.startsWith('/plan')) name = 'Plan';
    else if (pathname.startsWith('/library')) name = 'Library';
    else if (pathname.startsWith('/journal')) name = 'Journal';
    else if (pathname.startsWith('/features')) name = 'All features';
    else if (pathname.startsWith('/developer')) name = 'Developer tools';
    else if (pathname.startsWith('/settings')) name = 'Settings';
    else if (pathname.startsWith('/help')) name = 'Help';
    else if (pathname.startsWith('/review')) name = 'Component Gallery Review';
    setRouteAnnouncement(`Navigated to ${name} view`);
    setMobileDrawerOpen(false);
  }, [pathname]);

  // Anything that reads or saves someone's own things asks them to sign in, and says why.
  const openModal = (modal: ShellModal) => {
    const reason = modal && ACCOUNT_MODALS[modal];
    if (reason && !isAuthenticated) {
      if (isCheckingSession) toast('Just a moment, checking your account…', { tone: 'info' });
      else openAuthModal({ reason });
      return;
    }
    setActiveModal(modal);
  };
  const openModalRef = useRef(openModal);
  openModalRef.current = openModal;

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Respect user typing in inputs, textareas, selects, or contenteditable
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      const isEditable = target?.isContentEditable || false;

      if (tag === 'input' || tag === 'textarea' || tag === 'select' || isEditable) {
        if (e.key === 'Escape') {
          setActiveModal(null);
          setMobileDrawerOpen(false);
        }
        return;
      }

      // Check modifier keys: don't intercept browser shortcuts like Ctrl+T or Cmd+R
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      // Always allow Escape for modal / drawer dismissal
      if (e.key === 'Escape') {
        setActiveModal(null);
        setMobileDrawerOpen(false);
        return;
      }

      // WCAG 2.1.4: Character Key Shortcuts must be disablable
      if (!shortcutsEnabled) {
        return;
      }

      switch (e.key) {
        case '?':
        case 'h':
          e.preventDefault();
          setActiveModal('help');
          break;
        case '/':
        case 's':
          e.preventDefault();
          openModalRef.current('search');
          break;
        case 'c':
          e.preventDefault();
          openModalRef.current('create');
          break;
        case 'n':
          e.preventDefault();
          openModalRef.current('assistant');
          break;
        case 't':
          e.preventDefault();
          router.push('/today');
          break;
        case 'p':
          e.preventDefault();
          router.push('/plan');
          break;
        case 'k':
          e.preventDefault();
          router.push('/plan/calendar');
          break;
        case 'l':
          e.preventDefault();
          router.push('/library');
          break;
        case 'j':
          e.preventDefault();
          router.push('/journal');
          break;
        case ',':
          e.preventDefault();
          router.push('/settings');
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [router, shortcutsEnabled]);

  const closeModal = () => {
    setActiveModal(null);
  };

  const palette = colors[themeMode];

  return (
    <ShellContext.Provider
      value={{
        themeMode,
        themePreference,
        toggleTheme,
        setTheme,
        textScale,
        setTextScale,
        direction,
        setDirection,
        language,
        setLanguage,
        activeModal,
        openModal,
        closeModal,
        isMobileDrawerOpen,
        setMobileDrawerOpen,
        routeAnnouncement,
        shortcutsEnabled,
        setShortcutsEnabled,
      }}
    >
      <div
        dir={direction}
        style={{
          ...themeVariables(palette, themeMode),
          backgroundColor: palette.background,
          color: palette.text.primary,
          minHeight: '100vh',
          fontSize: `${(16 * textScale) / 100}px`,
          lineHeight: 1.5,
          fontFamily:
            language === 'bn' ? 'var(--font-bangla), var(--font-sans)' : 'var(--font-sans)',
          transition: 'background-color 150ms ease, color 150ms ease',
        }}
      >
        {children}
      </div>
    </ShellContext.Provider>
  );
};
