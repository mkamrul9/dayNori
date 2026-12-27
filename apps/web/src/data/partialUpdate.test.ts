import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { SyncEngine, type ItemHeaderRecord, type SyncTransportPort } from '@daynori/sync';
import { IndexedDbLocalRepository } from './indexedDbRepository';

const WS = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';
const AT = '2026-12-25T04:00:00.000Z';

function header(id: string, kind: string, title: string, revision: number): ItemHeaderRecord {
  return {
    id,
    workspaceId: WS,
    folderId: null,
    name: title,
    title,
    kind,
    rank: '00001000',
    securityScope: 'standard',
    isArchived: false,
    isPinned: false,
    serverRevision: revision,
    createdAt: AT,
    updatedAt: AT,
    deletedAt: null,
  };
}

async function open() {
  const repository = new IndexedDbLocalRepository(new IDBFactory(), { sessionOnly: true });
  const namespace = { workspaceId: WS, userId: USER };
  await repository.initialize(namespace);
  const transport = {} as SyncTransportPort; // Never reached: autoSync stays off.
  const engine = new SyncEngine({ repository, transport, namespace, deviceId: 'test' });
  return { repository, engine };
}

describe('partial updates keep what they do not mention', () => {
  it('completing and reopening a task keeps its deadline, priority, details and tags', async () => {
    const { repository, engine } = await open();
    const id = crypto.randomUUID();
    const deadline = { type: 'date' as const, date: '2026-12-31' };
    await engine.saveItem(header(id, 'task', 'Pay rent', 0), undefined, 'createTask', {
      payload: { priority: 'high', deadline, details: 'Bank transfer', tags: ['home'] },
      autoSync: false,
    });

    const done = await engine.saveItem(
      header(id, 'task', 'Pay rent', 1),
      undefined,
      'completeTask',
      { payload: { status: 'completed', completedAt: AT }, autoSync: false }
    );
    expect(await repository.getTask(WS, id)).toMatchObject({
      status: 'completed',
      completedAt: AT,
      completionHistory: [{ completedAt: AT }],
      priority: 'high',
      deadline,
      details: 'Bank transfer',
      tags: ['home'],
    });
    expect(done.payload).toMatchObject({ priority: 'high', deadline });

    await engine.saveItem(header(id, 'task', 'Pay rent', 2), undefined, 'reopenTask', {
      payload: { status: 'todo', completedAt: null },
      autoSync: false,
    });
    expect(await repository.getTask(WS, id)).toMatchObject({
      status: 'todo',
      completedAt: null,
      deadline,
    });
  });

  it('still clears a field when the update says so', async () => {
    const { repository, engine } = await open();
    const id = crypto.randomUUID();
    await engine.saveItem(header(id, 'task', 'Call', 0), undefined, 'createTask', {
      payload: { details: 'About the roof', deadline: { type: 'date', date: '2026-12-31' } },
      autoSync: false,
    });
    await engine.saveItem(header(id, 'task', 'Call', 1), undefined, 'updateTask', {
      payload: { details: null, deadline: { type: 'none' } },
      autoSync: false,
    });
    expect(await repository.getTask(WS, id)).toMatchObject({
      details: null,
      deadline: { type: 'none' },
    });
  });

  it('moving a journal entry to Trash keeps its text and date on the device', async () => {
    const { repository, engine } = await open();
    const id = crypto.randomUUID();
    const entry = header(id, 'journal_entry', 'Calm day', 0);
    await engine.saveItem(entry, undefined, 'createJournalEntry', {
      payload: { entryDate: '2026-12-20', plainText: 'Synthetic text', timezone: 'Asia/Dhaka' },
      autoSync: false,
    });
    await engine.saveItem({ ...entry, deletedAt: AT }, undefined, 'trashJournalEntry', {
      autoSync: false,
    });
    expect(await repository.getJournalEntry(WS, id)).toMatchObject({
      entryDate: '2026-12-20',
      plainText: 'Synthetic text',
      wordCount: 2,
    });
  });
});

describe('pulling while an edit is unsent', () => {
  async function pullTask(revision: number, title: string) {
    const { repository, engine: seed } = await open();
    const id = crypto.randomUUID();
    const created = await seed.saveItem(
      header(id, 'task', 'Pay rent', 0),
      undefined,
      'createTask',
      {
        payload: {},
        autoSync: false,
      }
    );
    await repository.removePendingMutation(created.operationId);
    const engine = new SyncEngine({
      repository,
      namespace: { workspaceId: WS, userId: USER },
      deviceId: 'test',
      transport: {
        pull: async () => ({
          data: {
            changes: [
              {
                seq: 1,
                entityType: 'task',
                entityId: id,
                revision,
                isTombstone: false,
                data: { title, status: 'todo', completedAt: null },
              },
            ],
            hasMore: false,
            accessEpoch: '1',
          },
          meta: { cursor: 'c1' },
        }),
      } as unknown as SyncTransportPort,
    });
    await engine.saveItem(header(id, 'task', 'Pay rent', 1), undefined, 'completeTask', {
      payload: { status: 'completed', completedAt: AT },
      autoSync: false,
    });
    await engine.pullChanges();
    return repository.getTask(WS, id);
  }

  it('does not untick a task when its own creation comes back from the server', async () => {
    expect(await pullTask(1, 'Pay rent')).toMatchObject({ status: 'completed', completedAt: AT });
  });

  it('still applies a change newer than the one the edit was based on', async () => {
    expect(await pullTask(2, 'Pay rent and power')).toMatchObject({ title: 'Pay rent and power' });
  });
});

describe('several changes to one record in the same download', () => {
  const change = (seq: number, id: string, data: Record<string, unknown>, isTombstone = false) => ({
    seq,
    entityType: 'item',
    entityId: id,
    revision: seq,
    isTombstone,
    data,
  });

  async function download(changes: unknown[]) {
    const { repository } = await open();
    const engine = new SyncEngine({
      repository,
      namespace: { workspaceId: WS, userId: USER },
      deviceId: 'test',
      transport: {
        pull: async () => ({
          data: { changes, hasMore: false, accessEpoch: '1' },
          meta: { cursor: 'c1' },
        }),
      } as unknown as SyncTransportPort,
    });
    await engine.pullChanges();
    return repository;
  }

  it.each([
    ['task', { title: 'Pay rent' }, 'getTask'],
    ['routine', { title: 'Water', frequency: 'weekdays', weekdays: [1] }, 'getRoutine'],
    ['journal_entry', { title: 'Day', entryDate: '2026-12-25' }, 'getJournalEntry'],
    [
      'calendar_event',
      { title: 'Lunch', allDay: true, startDate: '2026-12-25', endDate: '2026-12-26' },
      'getCalendarEvent',
    ],
  ] as const)(
    'keeps a created then deleted %s deleted, with its text',
    async (kind, data, read) => {
      const id = crypto.randomUUID();
      const repository = await download([
        change(1, id, { kind, ...data }),
        change(2, id, { deletedAt: AT }, true),
      ]);
      expect(await repository[read](WS, id)).toMatchObject({
        title: data.title,
        deletedAt: expect.any(String),
      });
      expect(await repository.getItemHeader(WS, id)).toMatchObject({ kind });
    }
  );

  it('keeps fields a later partial change does not mention', async () => {
    const id = crypto.randomUUID();
    const deadline = { type: 'date', date: '2026-12-31' };
    const repository = await download([
      change(1, id, { kind: 'task', title: 'Pay rent', priority: 'high', deadline }),
      change(2, id, { status: 'completed', completedAt: AT }),
    ]);
    expect(await repository.getTask(WS, id)).toMatchObject({
      title: 'Pay rent',
      status: 'completed',
      priority: 'high',
      deadline,
    });
  });
});
