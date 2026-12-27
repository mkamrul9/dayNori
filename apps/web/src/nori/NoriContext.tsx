'use client';

import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { accountTimeZone } from '@daynori/domain';
import { NoriConversation, type SyncEngine } from '@daynori/sync';
import { useAuth } from '../components/AuthContext';
import { useShell } from '../components/ShellContext';
import { createWebApiClient } from '../data/webApiClient';
import { subscribeWebPushAsync } from '../notifications/webPushManager';
import { browserAlarmDelivery } from './alarms';
import {
  announceWorkspaceChange,
  createWorkspaceEngine,
  getUsableWebSyncEngine,
  guardUnsentSessionChanges,
  openLocalWorkspace,
} from '../data/localWorkspace';

interface NoriContextValue {
  conversation: NoriConversation;
  /** Opens the chat, sending the text first when some is given. */
  open: (text?: string) => void;
  /** Asks the browser for notifications, then re-checks alarms already set. */
  enableNotifications: () => Promise<void>;
}

const NoriContext = createContext<NoriContextValue | null>(null);

export function useNori(): NoriContextValue {
  const value = useContext(NoriContext);
  if (!value) throw new Error('useNori must be used within a NoriProvider');
  return value;
}

function detectTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

interface OwnEngine {
  engine: SyncEngine;
  close: () => Promise<void>;
}

export function NoriProvider({ children }: { children: React.ReactNode }) {
  const { user, workspaceId, csrfToken, preferences, isAuthenticated, openAuthModal } = useAuth();
  const { openModal, activeModal } = useShell();
  const identity = useRef({ userId: user?.id ?? null, workspaceId, csrfToken });
  identity.current = { userId: user?.id ?? null, workspaceId, csrfToken };
  const timezone = useRef('UTC');
  timezone.current = accountTimeZone(preferences?.timeZone, detectTimezone());

  // Most screens already run an engine. Nori opens one only on screens that do not.
  const own = useRef<OwnEngine | null>(null);
  const opening = useRef<Promise<SyncEngine> | null>(null);
  const releaseOwn = useRef(async () => {
    const current = own.current;
    own.current = null;
    await current?.close();
  });

  const [conversation] = useState(
    () =>
      new NoriConversation({
        timezone: () => timezone.current,
        onChange: () => {
          announceWorkspaceChange();
          // Screens reading straight from the account need the change to arrive there first.
          const { userId, workspaceId: ws } = identity.current;
          const engine = userId && ws ? getUsableWebSyncEngine({ userId, workspaceId: ws }) : null;
          void engine
            ?.syncNow()
            .then(announceWorkspaceChange)
            .catch(() => undefined);
        },
        workspace: async () => {
          const { userId, workspaceId: ws, csrfToken: csrf } = identity.current;
          if (!userId || !ws) throw new Error('Sign in to save this.');
          const namespace = { userId, workspaceId: ws };
          const client = createWebApiClient({ csrfToken: csrf });
          let engine = getUsableWebSyncEngine(namespace);
          if (engine && own.current && engine !== own.current.engine) await releaseOwn.current();
          if (!engine) {
            opening.current ??= (async () => {
              const store = await openLocalWorkspace(namespace);
              const created = createWorkspaceEngine(store, namespace, client);
              await created.start();
              own.current = {
                engine: created,
                close: async () => {
                  await created.syncNow().catch(() => undefined);
                  await created.stop();
                  await store.repository.close();
                },
              };
              return created;
            })().finally(() => {
              opening.current = null;
            });
            engine = await opening.current;
          }
          const active = engine;
          return {
            engine: active,
            expenses: client,
            query: client,
            reminders: client,
            onAlarmsChanged: async () => {
              announceWorkspaceChange();
              return browserAlarmDelivery();
            },
            workspaceId: ws,
            flush: () => active.syncNow(),
          };
        },
      })
  );

  // A conversation belongs to one account and workspace.
  useEffect(() => {
    return () => {
      conversation.reset();
      void releaseOwn.current();
    };
  }, [conversation, user?.id, workspaceId]);

  useEffect(() => {
    if (activeModal !== 'assistant') void releaseOwn.current();
  }, [activeModal]);

  useEffect(() => guardUnsentSessionChanges(), []);

  useEffect(() => {
    const retry = () => void conversation.refreshAlarms();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [conversation]);

  const value = useMemo<NoriContextValue>(
    () => ({
      conversation,
      open: (text) => {
        if (!isAuthenticated) {
          openAuthModal({ reason: 'Sign in so Nori can save what you say.' });
          return;
        }
        openModal('assistant');
        if (text?.trim()) void conversation.send(text);
      },
      enableNotifications: async () => {
        const { userId, csrfToken: csrf } = identity.current;
        // Permission first: it works even where this server has no push keys.
        if (typeof Notification !== 'undefined') await Notification.requestPermission();
        await subscribeWebPushAsync(createWebApiClient({ csrfToken: csrf }), userId ?? undefined);
        await conversation.refreshAlarms();
      },
    }),
    [conversation, isAuthenticated, openAuthModal, openModal]
  );

  return <NoriContext.Provider value={value}>{children}</NoriContext.Provider>;
}
