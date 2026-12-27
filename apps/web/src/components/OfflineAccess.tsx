'use client';

import { Button } from '@daynori/ui-web';
import React, { useEffect, useState } from 'react';
import { getTrustedDeviceConsent, setTrustedDeviceConsent } from '../data/indexedDbRepository';
import { getActiveWebSyncEngine } from '../data/syncAdapter';
import { useShell } from './ShellContext';

/**
 * Offers durable storage in this browser. Records are not encrypted there, so the choice stays
 * with the person using the device; until they opt in, changes live in this tab and the account.
 */
export function OfflineAccess({ onEnabled }: { onEnabled?: () => void }) {
  const { themeMode } = useShell();
  // Read after mount: the server cannot know this browser's choice.
  const [isOff, setIsOff] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => setIsOff(!getTrustedDeviceConsent()), []);

  const enable = async () => {
    const engine = getActiveWebSyncEngine();
    if (engine?.isActive()) {
      await engine.syncNow().catch(() => undefined);
      // Switching stores starts from the account's copy, so nothing may still be waiting here.
      if (engine.getDiagnostics().queueLength > 0) {
        setMessage('Some changes haven’t reached your account yet. Reconnect, then try again.');
        return;
      }
    }
    setTrustedDeviceConsent(true);
    setIsOff(false);
    setMessage('Daynori now works offline in this browser.');
    onEnabled?.();
  };

  return (
    <div className="dn-offline-access" role="status">
      {message ? <p>{message}</p> : null}
      {isOff ? (
        <>
          <p>Using your own device? Keep a copy here so Daynori opens without internet.</p>
          <Button
            themeMode={themeMode}
            variant="secondary"
            size="compact"
            onClick={() => void enable()}
          >
            Keep a copy on this device
          </Button>
        </>
      ) : null}
    </div>
  );
}
