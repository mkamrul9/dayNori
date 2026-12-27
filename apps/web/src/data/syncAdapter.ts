import {
  SyncEngine,
  ApiClientSyncTransport,
  BroadcastChannelTabCoordinator,
  SingleProcessCoordinator,
  type AccountNamespace,
  type LocalRepositoryPort,
  type SyncEngineOptions,
} from '@daynori/sync';
import type { DaynoriApiClient } from '@daynori/api-client';

export interface WebSyncAdapterOptions {
  repository: LocalRepositoryPort;
  apiClient: DaynoriApiClient;
  namespace: AccountNamespace;
  deviceId?: string;
  pollIntervalMs?: number;
  /**
   * Set when the repository lives in this tab's memory. Tab leadership must stay off then:
   * another tab elected as leader could never see, or send, this tab's pending changes.
   */
  sessionOnly?: boolean;
}

let activeWebSyncEngine: SyncEngine | null = null;
const engineObservers = new Set<(engine: SyncEngine | null) => void>();
export function observeActiveWebSyncEngine(
  observer: (engine: SyncEngine | null) => void
): () => void {
  engineObservers.add(observer);
  observer(activeWebSyncEngine);
  return () => {
    engineObservers.delete(observer);
  };
}

export function getActiveWebSyncEngine(): SyncEngine | null {
  return activeWebSyncEngine;
}

export function setActiveWebSyncEngine(engine: SyncEngine | null): void {
  activeWebSyncEngine = engine;
  for (const observer of engineObservers) observer(engine);
}

/**
 * Creates and initializes a SyncEngine instance configured specifically for
 * the Web environment (with BroadcastChannel multi-tab coordination).
 */
export function createWebSyncEngine(options: WebSyncAdapterOptions): SyncEngine {
  const deviceId =
    options.deviceId ||
    (typeof window !== 'undefined'
      ? window.localStorage.getItem('daynori_device_id') ||
        (() => {
          const id = `web_${Math.random().toString(36).slice(2, 10)}`;
          window.localStorage.setItem('daynori_device_id', id);
          return id;
        })()
      : `web_node_${Math.random().toString(36).slice(2, 10)}`);

  const transport = new ApiClientSyncTransport(options.apiClient);
  const coordination = options.sessionOnly
    ? new SingleProcessCoordinator()
    : new BroadcastChannelTabCoordinator({
        channelName: `daynori_sync_${options.namespace.userId}_${options.namespace.workspaceId}`,
      });

  const engineOptions: SyncEngineOptions = {
    repository: options.repository,
    transport,
    namespace: options.namespace,
    deviceId,
    coordination,
    pollIntervalMs: options.pollIntervalMs ?? 30000,
  };

  const engine = new SyncEngine(engineOptions);
  setActiveWebSyncEngine(engine);
  return engine;
}
