'use client';

import { Icon } from '@daynori/ui-web';
import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { dismissToast, toastStore, type Toast } from './toast';

const NONE: readonly Toast[] = [];
const ICON = { success: 'check', error: 'warning', info: 'info' } as const;

function ToastCard({ item }: { item: Toast }) {
  const [held, setHeld] = useState(false);
  // Time to read it, longer when there is something to press. Pointing at it or focusing it waits.
  const ms = item.action ? 9000 : item.tone === 'error' ? 7000 : 3800;
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => dismissToast(item.id), ms);
    return () => clearTimeout(timer);
  }, [held, item.id, ms]);

  return (
    <div
      className="dn-toast"
      data-tone={item.tone}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span className="dn-toast-icon">
        <Icon name={ICON[item.tone]} size={16} />
      </span>
      <p aria-hidden={item.spoken || undefined}>{item.message}</p>
      {item.action ? (
        <button
          type="button"
          onClick={() => {
            dismissToast(item.id);
            item.action?.run();
          }}
        >
          {item.action.label}
        </button>
      ) : null}
      <button type="button" aria-label="Dismiss message" onClick={() => dismissToast(item.id)}>
        <Icon name="x" size={16} />
      </button>
    </div>
  );
}

export function Toaster() {
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.read, () => NONE);
  return (
    <div className="dn-toasts" role="status" aria-live="polite">
      {items.map((item) => (
        <ToastCard key={item.id} item={item} />
      ))}
    </div>
  );
}
