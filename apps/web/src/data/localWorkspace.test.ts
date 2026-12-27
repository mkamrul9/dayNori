import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ItemHeaderRecord } from '@daynori/sync';
import { discardSessionWorkspace, openLocalWorkspace } from './localWorkspace';
import {
  DB_NAME,
  IndexedDbLocalRepository,
  TRUSTED_DEVICE_CONSENT_KEY,
} from './indexedDbRepository';

const WS = '11111111-1111-4111-8111-111111111111';
const ALICE = '22222222-2222-4222-8222-222222222222';
const BOB = '33333333-3333-4333-8333-333333333333';
const now = '2026-12-25T00:00:00.000Z';
const header: ItemHeaderRecord = {
  id: '44444444-4444-4444-8444-444444444444',
  workspaceId: WS,
  kind: 'task',
  name: 'Private',
  title: 'Private',
  folderId: null,
  rank: '00001000',
  securityScope: 'standard',
  isArchived: false,
  isPinned: false,
  serverRevision: 1,
  createdAt: now,
  updatedAt: now,
  deletedAt: null,
};

const values = new Map<string, string>();
beforeEach(() => {
  values.clear();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
      removeItem: (key: string) => void values.delete(key),
    },
  });
});
afterEach(() => discardSessionWorkspace());

describe('openLocalWorkspace', () => {
  it('works without device consent and never touches the browser database', async () => {
    const store = await openLocalWorkspace({ userId: ALICE, workspaceId: WS });
    expect(store.persistent).toBe(false);
    await store.repository.upsertItemHeader(header);
    expect(await store.repository.listItemHeaders(WS)).toHaveLength(1);
    expect((await indexedDB.databases()).map((db) => db.name)).not.toContain(DB_NAME);
  });

  it('keeps session records while moving between screens', async () => {
    const first = await openLocalWorkspace({ userId: ALICE, workspaceId: WS });
    await first.repository.upsertItemHeader(header);
    await first.repository.close();
    const second = await openLocalWorkspace({ userId: ALICE, workspaceId: WS });
    expect(await second.repository.listItemHeaders(WS)).toHaveLength(1);
  });

  it('forgets them at sign-out and never shows them to another account', async () => {
    const alice = await openLocalWorkspace({ userId: ALICE, workspaceId: WS });
    await alice.repository.upsertItemHeader(header);
    const bob = await openLocalWorkspace({ userId: BOB, workspaceId: WS });
    expect(await bob.repository.listItemHeaders(WS)).toEqual([]);
    discardSessionWorkspace();
    const again = await openLocalWorkspace({ userId: ALICE, workspaceId: WS });
    expect(await again.repository.listItemHeaders(WS)).toEqual([]);
  });

  it('uses the durable database once the device is trusted', async () => {
    values.set(TRUSTED_DEVICE_CONSENT_KEY, 'granted');
    const store = await openLocalWorkspace({ userId: ALICE, workspaceId: WS });
    expect(store.persistent).toBe(true);
    expect((await indexedDB.databases()).map((db) => db.name)).toContain(DB_NAME);
    await store.repository.close();
  });

  it('cannot use session mode to skip consent on the real database', () => {
    expect(() => new IndexedDbLocalRepository(undefined, { sessionOnly: true })).toThrow(
      /in-memory/
    );
    expect(() => new IndexedDbLocalRepository(indexedDB, { sessionOnly: true })).toThrow(
      /in-memory/
    );
  });
});
