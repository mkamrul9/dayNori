import type { DaynoriApiClient } from '@daynori/api-client';
import type { AccountNamespace, SyncEngine } from '@daynori/sync';
import { getTrustedDeviceConsent, IndexedDbLocalRepository } from './indexedDbRepository';
import { createWebSyncEngine, getActiveWebSyncEngine } from './syncAdapter';

/**
 * Opens the workspace store the current screen should use.
 *
 * On a trusted device that is the browser's durable database. Everywhere else the same storage
 * code runs in this tab's memory: the app works normally while online, nothing is written to
 * the device, and closing the tab forgets it.
 */

export interface LocalWorkspaceStore {
  repository: IndexedDbLocalRepository;
  /** True only when records survive closing the tab. Never claim "saved on device" otherwise. */
  persistent: boolean;
}

let sessionStore: { ownerId: string; factory: IDBFactory } | null = null;

export async function openLocalWorkspace(
  namespace: AccountNamespace
): Promise<LocalWorkspaceStore> {
  if (getTrustedDeviceConsent()) {
    sessionStore = null;
    const repository = new IndexedDbLocalRepository();
    await repository.initialize(namespace);
    return { repository, persistent: true };
  }

  // Loaded on demand: trusted devices never pay for it.
  const { IDBFactory: MemoryFactory } = await import('fake-indexeddb');
  if (sessionStore?.ownerId !== namespace.userId) {
    // One account's session records must never be readable by the next one signed in here.
    sessionStore = { ownerId: namespace.userId, factory: new MemoryFactory() };
  }
  const repository = new IndexedDbLocalRepository(sessionStore.factory, { sessionOnly: true });
  await repository.initialize(namespace);
  return { repository, persistent: false };
}

/** Drops session records at sign-out. */
export function discardSessionWorkspace(): void {
  sessionStore = null;
}

export function createWorkspaceEngine(
  store: LocalWorkspaceStore,
  namespace: AccountNamespace,
  apiClient: DaynoriApiClient
): SyncEngine {
  return createWebSyncEngine({
    repository: store.repository,
    apiClient,
    namespace,
    sessionOnly: !store.persistent,
  });
}

/**
 * Starts an engine. A session store begins empty and has no leader election to trigger the
 * first download, so it is filled here before the screen reads from it.
 */
export async function startWorkspaceEngine(
  engine: SyncEngine,
  store: LocalWorkspaceStore
): Promise<void> {
  await engine.start();
  if (!store.persistent) {
    // An offline start still opens; the engine records the failure and retries.
    await engine.syncNow().catch(() => undefined);
  }
}

/** The current screen's engine, only when it is running for this exact account and workspace. */
export function getUsableWebSyncEngine(namespace: AccountNamespace): SyncEngine | null {
  const engine = getActiveWebSyncEngine();
  return engine?.isActive() && engine.belongsTo(namespace) ? engine : null;
}

const CHANGED_EVENT = 'daynori:workspace-changed';

/** Tells the open screen that records changed outside it, for example from Nori. */
export function announceWorkspaceChange(): void {
  window.dispatchEvent(new Event(CHANGED_EVENT));
}

export function onWorkspaceChange(listener: () => void): () => void {
  window.addEventListener(CHANGED_EVENT, listener);
  return () => window.removeEventListener(CHANGED_EVENT, listener);
}

/** Warns before a tab closes while session-only changes are still waiting to be sent. */
export function guardUnsentSessionChanges(): () => void {
  const warn = (event: BeforeUnloadEvent) => {
    const engine = getActiveWebSyncEngine();
    if (sessionStore && engine && engine.getDiagnostics().queueLength > 0) event.preventDefault();
  };
  window.addEventListener('beforeunload', warn);
  return () => window.removeEventListener('beforeunload', warn);
}
