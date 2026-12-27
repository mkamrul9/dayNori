import type { ServiceCapabilities } from '@daynori/contracts';
import { getDefaultStorageProvider } from '../modules/files/storageAdapter.js';
import { getDefaultMalwareScanner, UnavailableMalwareScanner } from '../modules/files/scanner.js';

/** Expenses ship with the organizer; an operator can still withdraw them. */
export function areExpensesEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env['ENABLE_EXPENSES'] !== 'false';
}

/**
 * What this deployment can actually do right now. Interfaces read this instead of a
 * build-time preview flag, so connecting storage turns uploads on without a new build.
 */
export function getServiceCapabilities(
  options: { expenses: boolean },
  env: NodeJS.ProcessEnv = process.env
): ServiceCapabilities {
  return {
    files:
      getDefaultStorageProvider().isConfigured() &&
      !(getDefaultMalwareScanner() instanceof UnavailableMalwareScanner),
    expenses: options.expenses,
    webPush: Boolean(env['VAPID_PUBLIC_KEY'] && env['VAPID_PRIVATE_KEY']),
  };
}
