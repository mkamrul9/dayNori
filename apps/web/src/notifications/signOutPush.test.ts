import type { DaynoriApiClient } from '@daynori/api-client';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanupWebPushOnSignOutAsync } from './webPushManager';

function browser(registration?: object) {
  const deactivate = vi.fn(async () => undefined);
  vi.stubGlobal('window', {});
  vi.stubGlobal('localStorage', { removeItem: vi.fn(), getItem: () => null, setItem: vi.fn() });
  vi.stubGlobal('navigator', {
    serviceWorker: { ready: new Promise(() => {}), getRegistration: async () => registration },
  });
  return {
    deactivate,
    client: { deactivateWebPushSubscription: deactivate } as unknown as DaynoriApiClient,
  };
}

afterEach(() => vi.unstubAllGlobals());

it('finishes signing out when the service worker never started', async () => {
  const { client, deactivate } = browser();
  await cleanupWebPushOnSignOutAsync(client, 'someone');
  expect(deactivate).not.toHaveBeenCalled();
}, 1000);

it('stops this browser’s reminders for the account that signs out', async () => {
  const { client, deactivate } = browser({
    pushManager: { getSubscription: async () => ({ endpoint: 'https://push.test/1' }) },
  });
  await cleanupWebPushOnSignOutAsync(client, 'someone');
  expect(deactivate).toHaveBeenCalledWith('https://push.test/1');
});
