'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ReminderInstance } from '@daynori/contracts';
import { readItemTitle } from '@daynori/sync';
import { Icon } from '@daynori/ui-web';
import { useAuth } from '../components/AuthContext';
import { createWebApiClient } from '../data/webApiClient';
import {
  announceWorkspaceChange,
  onWorkspaceChange,
  openLocalWorkspace,
} from '../data/localWorkspace';
import { planRings, ringKey, ringTime } from './alarms';

const RUNG_KEY = 'daynori_rung_alarms';
const REFRESH_MS = 5 * 60 * 1000;
const SNOOZE_MINUTES = 10;

interface Ringing {
  instance: ReminderInstance;
  title: string;
}

/** Shared between tabs, so two open windows do not both ring. Holds ids only. */
function readRung(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(RUNG_KEY) ?? '[]');
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function markRung(key: string): void {
  try {
    localStorage.setItem(RUNG_KEY, JSON.stringify([...readRung(), key].slice(-100)));
  } catch {
    // Without storage the alarm may repeat after a reload, which is better than staying silent.
  }
}

function chime(): void {
  try {
    const audio = new AudioContext();
    [0, 0.25, 0.5, 1.1, 1.35, 1.6].forEach((start) => {
      const tone = audio.createOscillator();
      const volume = audio.createGain();
      tone.frequency.value = 880;
      volume.gain.setValueAtTime(0.0001, audio.currentTime + start);
      volume.gain.exponentialRampToValueAtTime(0.25, audio.currentTime + start + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + 0.2);
      tone.connect(volume).connect(audio.destination);
      tone.start(audio.currentTime + start);
      tone.stop(audio.currentTime + start + 0.22);
    });
    setTimeout(() => void audio.close(), 2500);
  } catch {
    // Some browsers refuse sound before the first tap; the card and notification still show.
  }
}

async function notify(instance: ReminderInstance): Promise<void> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  const registration = await navigator.serviceWorker?.getRegistration();
  // Same tag and wording as a server push: they replace each other, and a lock screen shows
  // nothing private.
  await registration?.showNotification('Daynori Reminder', {
    body: 'You have a scheduled reminder',
    icon: '/brand/icon-192.png',
    tag: instance.id,
    data: {
      destination: 'plan',
      instanceId: instance.id,
      deliveryGeneration: instance.deliveryGeneration,
      targetId: instance.targetId,
      targetType: instance.targetType,
      workspaceId: instance.workspaceId,
    },
  });
}

/** Rings due alarms while Daynori is open. Push covers the time it is closed. */
export function AlarmRinger() {
  const { user, workspaceId, csrfToken, isAuthenticated } = useAuth();
  const [ringing, setRinging] = useState<Ringing[]>([]);
  const [error, setError] = useState<string | null>(null);
  const instances = useRef<ReminderInstance[]>([]);
  const csrf = useRef(csrfToken);
  csrf.current = csrfToken;
  const userId = user?.id;

  const titleOf = useCallback(
    async (id: string): Promise<string> => {
      if (!userId || !workspaceId) return 'Reminder';
      try {
        const store = await openLocalWorkspace({ userId, workspaceId });
        try {
          return (await readItemTitle(store.repository, workspaceId, id)) || 'Reminder';
        } finally {
          await store.repository.close();
        }
      } catch {
        return 'Reminder';
      }
    },
    [userId, workspaceId]
  );

  useEffect(() => {
    if (!isAuthenticated || !workspaceId) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async () => {
      clearTimeout(timer);
      const rung = new Set(readRung());
      const { due, nextAt } = planRings(instances.current, Date.now(), (key) => rung.has(key));
      // Claimed before any await, so a second check cannot ring the same alarm twice.
      for (const instance of due) markRung(ringKey(instance));
      const wait = Math.min(nextAt === null ? REFRESH_MS : nextAt - Date.now(), REFRESH_MS);
      timer = setTimeout(() => void refresh(), Math.max(wait, 0));
      if (due.length === 0) return;
      chime();
      for (const instance of due) {
        void notify(instance).catch(() => undefined);
        const title = await titleOf(instance.targetId);
        if (!active) return;
        setRinging((list) => [
          ...list.filter((entry) => entry.instance.id !== instance.id),
          { instance, title },
        ]);
      }
    };

    const refresh = async () => {
      try {
        const client = createWebApiClient({ csrfToken: csrf.current });
        const { data } = await client.listReminderInstances(workspaceId);
        if (!active) return;
        instances.current = data;
      } catch {
        // Offline: alarms already loaded still ring on time.
      }
      if (active) await check();
    };

    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    void refresh();
    const stopListening = onWorkspaceChange(() => void refresh());
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      clearTimeout(timer);
      stopListening();
      document.removeEventListener('visibilitychange', onVisible);
      instances.current = [];
      setRinging([]);
    };
  }, [isAuthenticated, workspaceId, titleOf]);

  const dismiss = (id: string) => {
    setError(null);
    setRinging((list) => list.filter((entry) => entry.instance.id !== id));
  };

  const snooze = async (instance: ReminderInstance) => {
    try {
      await createWebApiClient({ csrfToken: csrf.current }).snoozeReminderInstance(
        instance.workspaceId,
        instance.id,
        { snoozeMinutes: SNOOZE_MINUTES }
      );
      dismiss(instance.id);
      announceWorkspaceChange();
    } catch {
      setError('Could not snooze. Check your connection and try again.');
    }
  };

  if (ringing.length === 0) return null;
  return (
    <div className="nori-alarms" role="alert" data-testid="alarm-ringing">
      {ringing.map(({ instance, title }) => (
        <div key={instance.id} className="nori-alarm">
          <Icon name="bell" size={22} />
          <p>
            <strong>{title}</strong>
            <span>
              {new Date(ringTime(instance)).toLocaleTimeString(undefined, {
                hour: 'numeric',
                minute: '2-digit',
              })}
            </span>
          </p>
          <button type="button" onClick={() => void snooze(instance)}>
            Snooze {SNOOZE_MINUTES} min
          </button>
          <button type="button" data-primary onClick={() => dismiss(instance.id)}>
            Got it
          </button>
        </div>
      ))}
      {error ? <p className="nori-entry-error">{error}</p> : null}
    </div>
  );
}
