'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type {
  AuthSession,
  NoriCompanionPreferences,
  SignInResponse,
  SignUpResponse,
} from '@daynori/contracts';
import { createWebApiClient, SESSION_ENDED_EVENT } from '../data/webApiClient';
import { OfflineFileCache } from '../data/offlineFileCache.js';
import { getTrustedDeviceConsent, IndexedDbLocalRepository } from '../data/indexedDbRepository';
import { discardSessionWorkspace } from '../data/localWorkspace';
import { toast } from '../feedback/toast';
import { cleanupWebPushOnSignOutAsync } from '../notifications/webPushManager';

export interface AuthUser {
  id: string;
  email: string;
  displayName?: string;
  workspaceId?: string | null;
}

export interface FeaturePersonalizationState {
  version: 1;
  hiddenFeatureIds: string[];
  pinnedFeatureIds: string[];
}

export interface QuietHoursState {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
}

export interface UserPreferencesState {
  timeZone: string;
  preferredLocale: string;
  weekStart: 'monday' | 'sunday' | 'saturday';
  theme: 'system' | 'light' | 'dark';
  compactMode: boolean;
  expensesEnabled: boolean;
  journalPreviewHidden: boolean;
  suppressBodySnippets: boolean;
  quietHours?: QuietHoursState;
  featurePersonalization?: FeaturePersonalizationState;
  noriCompanion?: NoriCompanionPreferences;
  revision: number;
}

export interface QuarantinedWebDraft {
  id: string;
  userId: string;
  quarantinedAt: string;
  draftType: string;
  payload: Record<string, unknown>;
}

/** What someone was trying to do when they were asked to sign in. */
export interface AuthRequest {
  reason?: string;
  tab?: 'signin' | 'signup' | 'recover';
}

export interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  csrfToken: string | null;
  workspaceId: string | null;
  preferences: UserPreferencesState | null;
  isAuthModalOpen: boolean;
  pendingDestination: string | null;
  quarantinedDrafts: QuarantinedWebDraft[];
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (
    email: string,
    password: string,
    displayName?: string
  ) => Promise<{
    success: boolean;
    requiresVerification?: boolean;
    message?: string;
    error?: string;
  }>;
  signOut: () => Promise<void>;
  recoverPassword: (
    email: string
  ) => Promise<{ success: boolean; message?: string; error?: string }>;
  /** Uses the token from an email link. `expired` means a new email is needed. */
  redeemEmailLink: (
    action: 'confirm-email' | 'reset-password',
    body: { token: string; newPassword?: string }
  ) => Promise<{ success: boolean; expired?: boolean; error?: string }>;
  provisionPersonalWorkspace: () => Promise<string | null>;
  loadPreferences: () => Promise<UserPreferencesState | null>;
  savePreferences: (
    updates: Partial<Omit<UserPreferencesState, 'revision'>>,
    expectedRevision?: number
  ) => Promise<{
    success: boolean;
    conflict?: boolean;
    error?: string;
    updated?: UserPreferencesState;
  }>;
  openAuthModal: (request?: string | AuthRequest) => void;
  /** Why the dialog opened and which side of it to show. */
  authRequest: AuthRequest | null;
  /** The session could not be checked, so "signed out" is not known to be true. */
  isSessionUnknown: boolean;
  retrySession: () => Promise<void>;
  /** Signed in, but the account's space could not be opened. */
  isWorkspaceFailed: boolean;
  closeAuthModal: () => void;
  quarantineDraft: (draftType: string, payload: Record<string, unknown>) => void;
  restoreDraft: (draftId: string) => Record<string, unknown> | null;
  dismissDraft: (draftId: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_CHANNEL_NAME = 'daynori_auth_channel';
const AUTH_SYNC_STORAGE_KEY = 'daynori_auth_sync_event';

function mapProfileToPreferences(prof: {
  timeZone: string;
  preferredLocale: string;
  weekStart: 'monday' | 'sunday' | 'saturday';
  revision: number;
  preferences?: {
    theme?: 'system' | 'light' | 'dark';
    compactMode?: boolean;
    expensesEnabled?: boolean;
    journalPreviewHidden?: boolean;
    suppressBodySnippets?: boolean;
    quietHours?: QuietHoursState;
    featurePersonalization?: FeaturePersonalizationState;
    noriCompanion?: NoriCompanionPreferences;
  };
}): UserPreferencesState {
  const fp = prof.preferences?.featurePersonalization;
  const qh = prof.preferences?.quietHours;
  return {
    timeZone: prof.timeZone,
    preferredLocale: prof.preferredLocale,
    weekStart: prof.weekStart,
    theme: prof.preferences?.theme || 'system',
    compactMode: Boolean(prof.preferences?.compactMode),
    expensesEnabled: Boolean(prof.preferences?.expensesEnabled),
    journalPreviewHidden:
      prof.preferences?.journalPreviewHidden !== undefined
        ? Boolean(prof.preferences.journalPreviewHidden)
        : true,
    suppressBodySnippets:
      prof.preferences?.suppressBodySnippets !== undefined
        ? Boolean(prof.preferences.suppressBodySnippets)
        : true,
    quietHours: qh
      ? {
          enabled: Boolean(qh.enabled),
          start: typeof qh.start === 'string' ? qh.start : '22:00',
          end: typeof qh.end === 'string' ? qh.end : '08:00',
          timezone: typeof qh.timezone === 'string' ? qh.timezone : 'UTC',
        }
      : undefined,
    featurePersonalization: fp
      ? {
          version: 1,
          hiddenFeatureIds: Array.isArray(fp.hiddenFeatureIds)
            ? fp.hiddenFeatureIds.map(String)
            : [],
          pinnedFeatureIds: Array.isArray(fp.pinnedFeatureIds)
            ? fp.pinnedFeatureIds.map(String)
            : [],
        }
      : undefined,
    noriCompanion: prof.preferences?.noriCompanion
      ? {
          enabled: prof.preferences.noriCompanion.enabled !== false,
          position: prof.preferences.noriCompanion.position || 'bottom-right',
          reducedMotion: Boolean(prof.preferences.noriCompanion.reducedMotion),
        }
      : undefined,
    revision: prof.revision,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [csrfToken, setCsrfTokenState] = useState<string | null>(null);
  // Requests made in the same moment the token arrives must already use it.
  const csrfTokenRef = useRef<string | null>(null);
  const setCsrfToken = useCallback((token: string | null) => {
    csrfTokenRef.current = token;
    setCsrfTokenState(token);
  }, []);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<UserPreferencesState | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [pendingDestination, setPendingDestination] = useState<string | null>(null);
  const [authRequest, setAuthRequest] = useState<AuthRequest | null>(null);
  const [isSessionUnknown, setIsSessionUnknown] = useState(false);
  const [isWorkspaceFailed, setIsWorkspaceFailed] = useState(false);

  // In-memory quarantined drafts (isolated per user ID)
  const [quarantinedDrafts, setQuarantinedDrafts] = useState<QuarantinedWebDraft[]>([]);

  // AbortController ref to cancel stale in-flight requests on logout/session change
  const activeAbortControllerRef = useRef<AbortController | null>(null);

  const getOrCreateAbortSignal = useCallback(() => {
    if (!activeAbortControllerRef.current || activeAbortControllerRef.current.signal.aborted) {
      activeAbortControllerRef.current = new AbortController();
    }
    return activeAbortControllerRef.current.signal;
  }, []);

  const openingWorkspace = useRef<Promise<string | null> | null>(null);
  const cancelInFlightRequests = useCallback(() => {
    openingWorkspace.current = null;
    if (activeAbortControllerRef.current) {
      activeAbortControllerRef.current.abort('Session replaced or logged out');
      activeAbortControllerRef.current = new AbortController();
    }
  }, []);

  const openWorkspace = useCallback(async (): Promise<string | null> => {
    // Signing out replaces this signal, so an answer for the last account is dropped.
    const signal = getOrCreateAbortSignal();
    setIsWorkspaceFailed(false);
    try {
      const res = await fetch('/api/workspaces/provision', {
        method: 'POST',
        signal,
        headers: {
          'Content-Type': 'application/json',
          ...(csrfTokenRef.current ? { 'x-csrf-token': csrfTokenRef.current } : {}),
        },
        // The server keeps this only while the account has no time zone of its own.
        body: JSON.stringify({
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || undefined,
        }),
      });
      if (res.ok) {
        const payload = await res.json();
        if (signal.aborted) return null;
        const wsId = payload.data?.workspace?.id || null;
        if (wsId) {
          setWorkspaceId(wsId);
          setUser((prev) => (prev ? { ...prev, workspaceId: wsId } : null));
        }
        if (payload.data?.profile) {
          const prof = payload.data.profile;
          setPreferences(mapProfileToPreferences(prof));
        }
        return wsId;
      }
    } catch {
      // Reported below, where every way of failing ends up.
    }
    if (!signal.aborted) setIsWorkspaceFailed(true);
    return null;
  }, [getOrCreateAbortSignal]);

  // One request at a time: a slow refusal must not land on top of another's success.
  const provisionPersonalWorkspace = useCallback((): Promise<string | null> => {
    if (openingWorkspace.current) return openingWorkspace.current;
    const run = openWorkspace().finally(() => {
      if (openingWorkspace.current === run) openingWorkspace.current = null;
    });
    openingWorkspace.current = run;
    return run;
  }, [openWorkspace]);

  const loadPreferences = useCallback(async (): Promise<UserPreferencesState | null> => {
    try {
      const res = await fetch('/api/users/preferences', {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        const payload = await res.json();
        const loaded = mapProfileToPreferences(payload.data);
        setPreferences(loaded);
        return loaded;
      }
    } catch {
      // Ignore
    }
    return null;
  }, []);

  const savePreferences = useCallback(
    async (
      updates: Partial<Omit<UserPreferencesState, 'revision'>>,
      expectedRevision?: number
    ): Promise<{
      success: boolean;
      conflict?: boolean;
      error?: string;
      updated?: UserPreferencesState;
    }> => {
      try {
        const prefsPatch: Record<string, unknown> = {};
        if (updates.theme !== undefined) prefsPatch.theme = updates.theme;
        if (updates.compactMode !== undefined) prefsPatch.compactMode = updates.compactMode;
        if (updates.expensesEnabled !== undefined)
          prefsPatch.expensesEnabled = updates.expensesEnabled;
        if (updates.journalPreviewHidden !== undefined)
          prefsPatch.journalPreviewHidden = updates.journalPreviewHidden;
        if (updates.suppressBodySnippets !== undefined)
          prefsPatch.suppressBodySnippets = updates.suppressBodySnippets;
        if (updates.quietHours !== undefined) prefsPatch.quietHours = updates.quietHours;
        if (updates.featurePersonalization !== undefined)
          prefsPatch.featurePersonalization = updates.featurePersonalization;
        if (updates.noriCompanion !== undefined) prefsPatch.noriCompanion = updates.noriCompanion;

        const payload: Record<string, unknown> = {
          ...(updates.timeZone ? { timeZone: updates.timeZone } : {}),
          ...(updates.preferredLocale ? { preferredLocale: updates.preferredLocale } : {}),
          ...(updates.weekStart ? { weekStart: updates.weekStart } : {}),
          ...(Object.keys(prefsPatch).length
            ? {
                // Patch only the user's intended fields. Tour saves share the
                // same revision and must not overwrite unrelated preferences.
                preferences: prefsPatch,
              }
            : {}),
          expectedRevision: expectedRevision ?? preferences?.revision,
        };

        const res = await fetch('/api/users/preferences', {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
          },
          body: JSON.stringify(payload),
        });

        const data = await res.json();
        if (res.status === 409) {
          return {
            success: false,
            conflict: true,
            error: data.error?.message || 'Revision conflict',
          };
        }
        if (!res.ok) {
          return { success: false, error: data.error?.message || 'Failed to save preferences' };
        }

        const updated = mapProfileToPreferences(data.data);
        setPreferences(updated);
        return { success: true, updated };
      } catch (err) {
        return { success: false, error: err instanceof Error ? err.message : 'Network error' };
      }
    },
    [csrfToken, preferences]
  );

  // Broadcast auth event to other browser tabs (contains ZERO credentials or private data)
  const broadcastAuthEvent = useCallback((type: 'LOGIN' | 'LOGOUT' | 'REFRESH') => {
    if (typeof window === 'undefined') return;

    const payload = { type, timestamp: Date.now() };

    // 1. BroadcastChannel API
    if ('BroadcastChannel' in window) {
      try {
        const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
        channel.postMessage(payload);
        channel.close();
      } catch {
        // Fall back to storage event
      }
    }

    // 2. Storage event fallback for older browsers (only non-sensitive timestamps!)
    try {
      window.localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Storage might be restricted
    }
  }, []);

  // Fetch current session from same-origin Route Handler
  const checkSession = useCallback(async () => {
    let unknown = false;
    try {
      const res = await fetch('/api/auth/session', {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' },
        signal: getOrCreateAbortSignal(),
      });

      if (res.ok) {
        const session: AuthSession = await res.json();
        if (session.csrfToken) {
          setCsrfToken(session.csrfToken);
        }
        if (session.authenticated && session.user) {
          setUser(session.user);
          setIsAuthenticated(true);
          void provisionPersonalWorkspace();
        } else {
          // Explicit unauthenticated response — clear local auth UI state
          setUser(null);
          setIsAuthenticated(false);
          setWorkspaceId(null);
          setPreferences(null);
        }
      } else if (res.status === 401 || res.status === 403) {
        setUser(null);
        setIsAuthenticated(false);
        setWorkspaceId(null);
        setPreferences(null);
      } else {
        unknown = true;
      }
      // Other HTTP errors (5xx / cold start): keep last-known session; cookies may still be valid
    } catch (err) {
      // Network / free-server wake failures must not erase a still-valid cookie session
      if ((err as Error)?.name !== 'AbortError') {
        unknown = true;
        console.warn('[auth] session check deferred (network/temporary):', err);
      }
    } finally {
      setIsSessionUnknown(unknown);
      setIsLoading(false);
    }
  }, [getOrCreateAbortSignal, provisionPersonalWorkspace, setCsrfToken]);

  const retrySession = useCallback(async () => {
    setIsLoading(true);
    await checkSession();
  }, [checkSession]);

  // Initial session check on mount and multi-tab synchronization listener
  useEffect(() => {
    checkSession();

    let channel: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data?.type === 'LOGOUT') {
            cancelInFlightRequests();
            setUser(null);
            setIsAuthenticated(false);
            setWorkspaceId(null);
            setPreferences(null);
          } else if (event.data?.type === 'LOGIN' || event.data?.type === 'REFRESH') {
            checkSession();
          }
        };
      } catch {
        // Ignore
      }
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key === AUTH_SYNC_STORAGE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (parsed.type === 'LOGOUT') {
            cancelInFlightRequests();
            setUser(null);
            setIsAuthenticated(false);
            setWorkspaceId(null);
            setPreferences(null);
          } else if (parsed.type === 'LOGIN' || parsed.type === 'REFRESH') {
            checkSession();
          }
        } catch {
          // Ignore
        }
      }
    };

    window.addEventListener('storage', onStorage);

    return () => {
      channel?.close();
      window.removeEventListener('storage', onStorage);
    };
  }, [checkSession, cancelInFlightRequests]);

  const signIn = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/sign-in', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error?.message || 'Sign in failed' };
      }

      const signInRes = data as SignInResponse;
      setUser(signInRes.user);
      setIsAuthenticated(true);
      if (signInRes.csrfToken) {
        setCsrfToken(signInRes.csrfToken);
      }
      setIsAuthModalOpen(false);
      setIsSessionUnknown(false);
      toast(authRequest?.reason ? 'You’re signed in. Carry on.' : 'Welcome back');
      broadcastAuthEvent('LOGIN');
      provisionPersonalWorkspace();

      // Resolve pending protected destination if present
      if (pendingDestination && typeof window !== 'undefined') {
        const dest = pendingDestination;
        setPendingDestination(null);
        window.location.href = dest;
      }

      return { success: true };
    } catch (err) {
      return { success: false, error: (err as Error)?.message || 'Network error during sign in' };
    } finally {
      setIsLoading(false);
    }
  };

  const signUp = async (email: string, password: string, displayName?: string) => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/auth/sign-up', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email, password, displayName }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error?.message || 'Sign up failed' };
      }

      const signUpRes = data as SignUpResponse;
      return {
        success: true,
        requiresVerification: signUpRes.requiresVerification,
        message: signUpRes.message,
      };
    } catch (err) {
      return { success: false, error: (err as Error)?.message || 'Network error during sign up' };
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async () => {
    cancelInFlightRequests();

    const currentUserId = user?.id;
    const currentWsId = workspaceId;

    // Phase 77: durable quarantine of editor drafts + mark repo drafts quarantined.
    if (currentUserId && currentWsId && getTrustedDeviceConsent()) {
      try {
        const repo = new IndexedDbLocalRepository();
        await repo.initialize({ userId: currentUserId, workspaceId: currentWsId });
        await repo.quarantineUserDrafts(currentUserId);
        for (const draft of quarantinedDrafts.filter((d) => d.userId === currentUserId)) {
          await repo.putAuthQuarantineDraft(draft);
        }
        await repo.close();
      } catch {
        // Quarantine best-effort; do not block sign-out.
      }
    }

    if (currentUserId) {
      void OfflineFileCache.clearAccount(currentUserId).catch(() => {});
    }
    if (currentWsId) {
      void OfflineFileCache.clearWorkspace(currentWsId).catch(() => {});
      // Stop prior-account audio draft playback/upload under the next session.
      void import('@daynori/ui-web')
        .then(({ clearDurableAudioDraft }) =>
          clearDurableAudioDraft(currentWsId, currentUserId ?? undefined)
        )
        .catch(() => {});
      // Phase 102/audit: Clear local storage uncommitted drafts to prevent cross-account leak on shared devices
      if (typeof window !== 'undefined') {
        try {
          localStorage.removeItem(`daynori_expense_draft_${currentWsId}`);
          for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && k.startsWith('daynori_expense_draft_')) {
              localStorage.removeItem(k);
            }
          }
        } catch {
          // Best-effort local storage cleanup
        }
      }
    }

    // Clean up browser push subscription on backend and reset bound account state
    try {
      const client = createWebApiClient({ csrfToken });
      await cleanupWebPushOnSignOutAsync(client, currentUserId);
    } catch {
      // Ignore
    }

    // Reset client state immediately
    discardSessionWorkspace();
    setUser(null);
    setIsAuthenticated(false);
    setWorkspaceId(null);
    setPreferences(null);
    setQuarantinedDrafts([]);
    broadcastAuthEvent('LOGOUT');
    toast('You’re signed out');

    try {
      await fetch('/api/auth/sign-out', {
        method: 'POST',
        headers: {
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
      });
    } catch {
      // Ignore network error on logout; client is already cleared
    }
  };

  const recoverPassword = async (email: string) => {
    try {
      const res = await fetch('/api/auth/recover', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error?.message || 'Password recovery request failed' };
      }
      return { success: true, message: data.message };
    } catch (err) {
      return { success: false, error: (err as Error)?.message || 'Network error during recovery' };
    }
  };

  const redeemEmailLink: AuthContextType['redeemEmailLink'] = async (action, body) => {
    try {
      const res = await fetch(`/api/auth/${action}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
        },
        body: JSON.stringify(body),
      });
      if (res.ok) return { success: true };
      const data = await res.json().catch(() => null);
      return {
        success: false,
        expired: res.status === 410,
        error:
          res.status === 503
            ? 'Daynori can’t be reached right now. Wait a moment and try again.'
            : (data?.error?.message ?? 'Something went wrong. Try again.'),
      };
    } catch {
      return { success: false, error: 'Check your internet connection and try again.' };
    }
  };

  const openAuthModal = (request?: string | AuthRequest) => {
    if (typeof request === 'string') setPendingDestination(request);
    setAuthRequest(typeof request === 'object' ? request : null);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
    setPendingDestination(null);
  };

  const quarantineDraft = (draftType: string, payload: Record<string, unknown>) => {
    if (!user) return;
    const newQuarantine: QuarantinedWebDraft = {
      id: crypto.randomUUID(),
      userId: user.id,
      quarantinedAt: new Date().toISOString(),
      draftType,
      payload,
    };
    setQuarantinedDrafts((prev) => [...prev, newQuarantine]);
    const ws = workspaceId || user.workspaceId;
    if (ws && getTrustedDeviceConsent()) {
      void (async () => {
        try {
          const repo = new IndexedDbLocalRepository();
          await repo.initialize({ userId: user.id, workspaceId: ws });
          await repo.putAuthQuarantineDraft(newQuarantine);
          await repo.close();
        } catch {
          /* durable write best-effort */
        }
      })();
    }
  };

  const restoreDraft = (draftId: string) => {
    if (!user) return null;
    const found = quarantinedDrafts.find((d) => d.id === draftId && d.userId === user.id);
    if (!found) return null;
    setQuarantinedDrafts((prev) => prev.filter((d) => d.id !== draftId));
    const ws = workspaceId || user.workspaceId;
    if (ws && getTrustedDeviceConsent()) {
      void (async () => {
        try {
          const repo = new IndexedDbLocalRepository();
          await repo.initialize({ userId: user.id, workspaceId: ws });
          await repo.deleteAuthQuarantineDraft(user.id, draftId);
          await repo.close();
        } catch {
          /* ignore */
        }
      })();
    }
    return found.payload;
  };

  const dismissDraft = (draftId: string) => {
    const ownerId = user?.id;
    setQuarantinedDrafts((prev) => prev.filter((d) => d.id !== draftId));
    if (!ownerId) return;
    const ws = workspaceId || user?.workspaceId;
    if (ws && getTrustedDeviceConsent()) {
      void (async () => {
        try {
          const repo = new IndexedDbLocalRepository();
          await repo.initialize({ userId: ownerId, workspaceId: ws });
          await repo.deleteAuthQuarantineDraft(ownerId, draftId);
          await repo.close();
        } catch {
          /* ignore */
        }
      })();
    }
  };

  // Keep the page as it is: there may be unsaved writing on it. Signing in again picks it up.
  useEffect(() => {
    if (!isAuthenticated) return;
    const onEnded = () =>
      toast('You’ve been signed out. Sign in again to save.', {
        tone: 'error',
        action: {
          label: 'Sign in',
          run: () => {
            setAuthRequest({ reason: 'Sign in again to carry on where you were.' });
            setIsAuthModalOpen(true);
          },
        },
      });
    window.addEventListener(SESSION_ENDED_EVENT, onEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, onEnded);
  }, [isAuthenticated]);

  // Reload durable auth quarantine when an authorized namespace is available.
  useEffect(() => {
    if (!user?.id || !workspaceId || !getTrustedDeviceConsent()) return;
    let cancelled = false;
    void (async () => {
      try {
        const repo = new IndexedDbLocalRepository();
        await repo.initialize({ userId: user.id, workspaceId });
        const rows = await repo.listAuthQuarantineDrafts(user.id);
        await repo.close();
        if (cancelled) return;
        setQuarantinedDrafts((prev) => {
          const others = prev.filter((d) => d.userId !== user.id);
          return [...others, ...rows];
        });
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.id, workspaceId]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as unknown as { __daynoriAuth?: unknown }).__daynoriAuth = {
        user,
        workspaceId,
        isAuthenticated,
        signIn,
        signUp,
        signOut,
        recoverPassword,
        provisionPersonalWorkspace,
        openAuthModal,
        closeAuthModal,
      };
    }
  }, [
    user,
    workspaceId,
    isAuthenticated,
    signIn,
    signUp,
    signOut,
    recoverPassword,
    provisionPersonalWorkspace,
    openAuthModal,
    closeAuthModal,
  ]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated,
        isLoading,
        csrfToken,
        workspaceId,
        preferences,
        authRequest,
        isSessionUnknown,
        retrySession,
        isWorkspaceFailed,
        isAuthModalOpen,
        pendingDestination,
        quarantinedDrafts: user ? quarantinedDrafts.filter((d) => d.userId === user.id) : [],
        signIn,
        signUp,
        signOut,
        recoverPassword,
        redeemEmailLink,
        provisionPersonalWorkspace,
        loadPreferences,
        savePreferences,
        openAuthModal,
        closeAuthModal,
        quarantineDraft,
        restoreDraft,
        dismissDraft,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
