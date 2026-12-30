import { describe, expect, it, vi } from 'vitest';
import type {
  CalendarItem,
  CreateReminderRuleRequest,
  ExpenseListResponse,
} from '@daynori/contracts';
import {
  NoriConversation,
  answerCaptureQuestion,
  describeAlarm,
  type CaptureQueryPort,
  type ItemHeaderRecord,
  type NoriConversationOptions,
  type NoriMessage,
  type NoriWorkspace,
} from './index.js';

const WS = '11111111-1111-4111-8111-111111111111';
const ID = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-25T04:00:00.000Z');
const meta = { requestId: 'r', serverTime: NOW.toISOString() };

interface Saved {
  header: ItemHeaderRecord;
  command: string;
  payload: Record<string, unknown> | undefined;
}

function setup(overrides: Partial<NoriConversationOptions> = {}) {
  const saves: Saved[] = [];
  const headers = new Map<string, ItemHeaderRecord>();
  const createExpense = vi.fn(async () => ({ data: { id: ID } }));
  const trashExpense = vi.fn(async () => ({}));
  const saveItem = vi.fn(
    async (
      header: ItemHeaderRecord,
      _draft?: unknown,
      command?: string,
      options?: { payload?: Record<string, unknown> }
    ) => {
      saves.push({ header, command: command ?? '', payload: options?.payload });
      headers.set(header.id, header);
      return {} as never;
    }
  );
  const query: CaptureQueryPort = {
    getCalendarFeed: vi.fn(async () => ({
      data: {
        startDate: '2026-12-25',
        endDate: '2026-12-25',
        timezone: 'Asia/Dhaka',
        items: [],
        journalIndicators: {},
      },
    })),
    listExpenses: vi.fn(async () => ({ data: [], meta }) as unknown as ExpenseListResponse),
    searchWorkspace: vi.fn(async () => ({
      data: [],
      meta: {
        ...meta,
        totalCount: 0,
        limit: 12,
        offset: 0,
        hasMore: false,
        coverage: 'complete' as const,
      },
    })),
  };
  const createReminderRule = vi.fn(
    async (_workspaceId: string, _body: CreateReminderRuleRequest) => ({})
  );
  const workspace: NoriWorkspace = {
    engine: { saveItem, getItemHeader: async (id: string) => headers.get(id) ?? null },
    expenses: { createExpense, trashExpense },
    workspaceId: WS,
    query,
    reminders: { createReminderRule },
  };
  const onChange = vi.fn();
  const chat = new NoriConversation({
    workspace: async () => workspace,
    timezone: () => 'Asia/Dhaka',
    now: () => NOW,
    onChange,
    ...overrides,
  });
  const reply = () => {
    const last = chat.getMessages().at(-1) as NoriMessage;
    if (last.role !== 'nori') throw new Error('expected a reply');
    return last;
  };
  return {
    chat,
    reply,
    saves,
    saveItem,
    createExpense,
    trashExpense,
    createReminderRule,
    query,
    onChange,
    workspace,
  };
}

describe('NoriConversation alarms', () => {
  const MEETING = 'tomorrow I have a meeting at 10 am set alarm notification at 9.30 am';

  it('saves the meeting, then sets its alarm 30 minutes before', async () => {
    const t = setup();
    const order: string[] = [];
    t.workspace.flush = vi.fn(async () => void order.push('flush'));
    t.createReminderRule.mockImplementation(async () => void order.push('rule') as never);
    t.workspace.onAlarmsChanged = vi.fn(async () => {
      order.push('phone');
      return 'rings' as const;
    });
    await t.chat.send(MEETING);
    expect(order).toEqual(['flush', 'rule', 'phone']);
    expect(t.saves).toHaveLength(1);
    expect(t.createReminderRule).toHaveBeenCalledWith(
      WS,
      expect.objectContaining({
        targetType: 'calendar_event',
        targetId: t.saves[0]!.header.id,
        offsetMinutes: 30,
        recurrence: 'none',
        quietHoursBehavior: 'allow',
      })
    );
    expect(t.reply().text).toBe('Saved 1 event. The alarm is set.');
    expect(describeAlarm(t.reply().entries[0]!, '2026-12-25')).toMatch(/^Alarm 9:30/);
  });

  it('never claims an alarm that was not set, and retries it with the same id', async () => {
    const t = setup();
    t.createReminderRule.mockRejectedValueOnce(new Error('offline'));
    await t.chat.send(MEETING);
    expect(t.reply().text).toBe('Saved 1 event. An alarm is not set yet.');
    expect(describeAlarm(t.reply().entries[0]!, '2026-12-25')).toContain('is not set');
    await t.chat.refreshAlarms();
    expect(t.reply().text).toBe('Saved 1 event. The alarm is set.');
    const [first, second] = t.createReminderRule.mock.calls;
    expect(second![1].id).toBe(first![1].id);
  });

  it('says when this device is not allowed to ring', async () => {
    const t = setup();
    t.workspace.onAlarmsChanged = async () => 'needs_permission';
    await t.chat.send(MEETING);
    expect(t.reply().text).toContain('Notifications are off');
    t.workspace.onAlarmsChanged = async () => 'rings';
    await t.chat.refreshAlarms();
    expect(t.reply().text).toBe('Saved 1 event. The alarm is set.');
  });

  it('drops the alarm from the phone when the meeting is undone', async () => {
    const t = setup();
    const changed = vi.fn(async () => 'rings' as const);
    t.workspace.onAlarmsChanged = changed;
    await t.chat.send(MEETING);
    const reply = t.reply();
    await t.chat.undo(reply.id, reply.entries[0]!.key);
    expect(changed).toHaveBeenCalledTimes(2);
    expect(t.reply().entries[0]).toMatchObject({ status: 'undone', alarm: null });
  });

  it('uses a clock time for reminders with no time of their own', async () => {
    const t = setup();
    await t.chat.send('remind me to pay rent tomorrow');
    expect(t.createReminderRule.mock.calls[0]![1]).toMatchObject({
      targetType: 'task',
      offsetMinutes: null,
      scheduleTime: '09:00',
    });
  });

  it('sets nothing when no alarm was asked for', async () => {
    const t = setup();
    await t.chat.send('meeting tomorrow at 10 am');
    expect(t.createReminderRule).not.toHaveBeenCalled();
  });
});

describe('NoriConversation filing', () => {
  it('files each thought in its own place and reports it', async () => {
    const t = setup();
    await t.chat.send('buy milk tomorrow\nspent 250 on lunch\nevery morning drink water');
    expect(t.saves.map((s) => s.command)).toEqual(['createTask', 'createRoutine']);
    expect(t.createExpense).toHaveBeenCalledWith(
      WS,
      expect.objectContaining({ amount: '250', currency: 'BDT', transactionDate: '2026-12-25' })
    );
    expect(t.saves[0]?.header).toMatchObject({ workspaceId: WS, kind: 'task', serverRevision: 0 });
    expect(t.saves[0]?.payload?.['deadline']).toEqual({ type: 'date', date: '2026-12-26' });
    expect(t.reply()).toMatchObject({
      pending: false,
      text: 'Saved 1 task, 1 expense and 1 routine.',
    });
    expect(t.onChange).toHaveBeenCalledTimes(1);
  });

  it('records money received as income, never as spending', async () => {
    const t = setup();
    await t.chat.send('got salary 45000 taka');
    expect(t.createExpense).toHaveBeenCalledWith(
      WS,
      expect.objectContaining({ kind: 'income', amount: '45000', currency: 'BDT', note: 'Salary' })
    );
    expect(t.reply().text).toBe('Saved 1 income entry.');
    await t.chat.undo(t.reply().id, t.reply().entries[0]!.key);
    expect(t.trashExpense).toHaveBeenCalledWith(WS, ID);
  });

  it('answers small talk without saving anything', async () => {
    const t = setup();
    for (const text of ['hi', 'thanks', 'help']) {
      await t.chat.send(text);
      expect(t.reply()).toMatchObject({ pending: false, entries: [] });
      expect(t.reply().text).not.toBe('');
    }
    expect(t.saveItem).not.toHaveBeenCalled();
    expect(t.onChange).not.toHaveBeenCalled();
  });

  it('says it cannot change saved things, and shows where to do it', async () => {
    const t = setup();
    await t.chat.send('delete the milk task');
    expect(t.query.searchWorkspace).toHaveBeenCalledWith(WS, { q: 'milk', limit: 12 });
    expect(t.reply().text).toBe('I can’t change saved things yet. I found nothing about “milk”.');
    expect(t.saveItem).not.toHaveBeenCalled();
  });

  it('keeps going when one save fails, and retry files only that one', async () => {
    const t = setup();
    t.saveItem.mockRejectedValueOnce(new Error('Storage is full'));
    await t.chat.send('buy milk tomorrow\nbuy bread tomorrow');
    const [first, second] = t.reply().entries;
    expect(first).toMatchObject({ status: 'failed', error: 'Storage is full', filed: null });
    expect(second?.status).toBe('saved');
    expect(t.reply().text).toBe('Saved 1 task. One item was not saved.');
    await t.chat.retry(t.reply().id, first!.key);
    expect(t.reply().entries.map((e) => e.status)).toEqual(['saved', 'saved']);
    expect(t.saves).toHaveLength(2);
  });

  it('asks for a missing amount instead of inventing one', async () => {
    const t = setup();
    await t.chat.send('buy milk tomorrow');
    await t.chat.changeKind(t.reply().id, t.reply().entries[0]!.key, 'expense');
    expect(t.reply().entries[0]?.status).toBe('needs_amount');
    expect(t.createExpense).not.toHaveBeenCalled();
    await t.chat.setAmount(t.reply().id, t.reply().entries[0]!.key, 'lots');
    expect(t.reply().entries[0]).toMatchObject({ status: 'needs_amount' });
    expect(t.reply().entries[0]?.error).toMatch(/number/);
    await t.chat.setAmount(t.reply().id, t.reply().entries[0]!.key, '1,250.50');
    expect(t.createExpense).toHaveBeenCalledWith(
      WS,
      expect.objectContaining({ amount: '1250.50' })
    );
    expect(t.reply().entries[0]?.status).toBe('saved');
  });

  it('undo moves the record to Trash and says so', async () => {
    const t = setup();
    await t.chat.send('buy milk tomorrow');
    await t.chat.undo(t.reply().id, t.reply().entries[0]!.key);
    expect(t.saves.at(-1)?.command).toBe('trashTask');
    expect(t.saves.at(-1)?.header.deletedAt).toBe(NOW.toISOString());
    expect(t.reply().entries[0]?.status).toBe('undone');
    expect(t.reply().text).toMatch(/Trash/);
  });

  it('saves the new record before removing the old one when refiling', async () => {
    const t = setup();
    await t.chat.send('buy milk tomorrow');
    await t.chat.changeKind(t.reply().id, t.reply().entries[0]!.key, 'note');
    expect(t.saves.map((s) => s.command)).toEqual(['createTask', 'createNote', 'trashTask']);
    expect(t.reply().entries[0]).toMatchObject({ status: 'saved', item: { kind: 'note' } });
  });

  it('keeps the original when refiling fails', async () => {
    const t = setup();
    await t.chat.send('buy milk tomorrow');
    t.saveItem.mockRejectedValueOnce(new Error('No space'));
    await t.chat.changeKind(t.reply().id, t.reply().entries[0]!.key, 'note');
    expect(t.reply().entries[0]).toMatchObject({
      status: 'saved',
      error: 'No space',
      item: { kind: 'task' },
    });
    expect(t.saves.map((s) => s.command)).toEqual(['createTask']);
  });

  it('refuses an oversized message whole rather than dropping its end', async () => {
    const t = setup();
    await t.chat.send('word '.repeat(1000));
    expect(t.saves).toHaveLength(0);
    expect(t.reply().text).toMatch(/nothing was saved/);
  });

  it('writes nothing into a conversation reset by sign-out', async () => {
    let release: (value: NoriWorkspace) => void = () => undefined;
    const t = setup({ workspace: () => new Promise((resolve) => (release = resolve)) });
    const sending = t.chat.send('buy milk tomorrow');
    await vi.waitFor(() => expect(t.reply().entries).toHaveLength(1));
    t.chat.reset();
    release(t.workspace);
    await sending;
    expect(t.chat.getMessages()).toEqual([]);
    expect(t.onChange).not.toHaveBeenCalled();
  });
});

describe('NoriConversation remote reading', () => {
  it('falls back to the on-device reader when the service fails', async () => {
    const interpretRemotely = vi.fn(async () => {
      throw new Error('offline');
    });
    const t = setup({ interpretRemotely });
    await t.chat.send('buy milk tomorrow');
    expect(interpretRemotely).toHaveBeenCalled();
    expect(t.saves.map((s) => s.command)).toEqual(['createTask']);
  });

  it('never sends a question to the remote reader', async () => {
    const interpretRemotely = vi.fn(async () => null);
    const t = setup({ interpretRemotely });
    await t.chat.send("what's on today?");
    expect(interpretRemotely).not.toHaveBeenCalled();
    expect(t.reply().text).toBe('Nothing planned for today.');
  });
});

describe('answers', () => {
  const ctx = (port: CaptureQueryPort) => ({ port, workspaceId: WS, timezone: 'Asia/Dhaka' });

  it('lists the day in time order, in the viewing timezone', async () => {
    const t = setup();
    const items: CalendarItem[] = [
      {
        sourceType: 'calendar_event',
        id: 'e',
        eventId: ID,
        workspaceId: WS,
        folderId: null,
        title: 'Dentist',
        details: null,
        allDay: false,
        startDate: '2026-12-25',
        endDate: '2026-12-25',
        startAt: '2026-12-25T09:00:00.000Z',
        endAt: '2026-12-25T10:00:00.000Z',
        timezone: 'Asia/Dhaka',
      },
      {
        sourceType: 'task_deadline',
        id: 't',
        taskId: ID,
        workspaceId: WS,
        folderId: null,
        title: 'Pay rent',
        priority: 'normal',
        status: 'todo',
        deadlineType: 'date',
        deadlineDate: '2026-12-25',
        isOverdue: false,
        tags: [],
      },
    ];
    vi.mocked(t.query.getCalendarFeed).mockResolvedValueOnce({
      data: { startDate: '', endDate: '', timezone: 'Asia/Dhaka', items, journalIndicators: {} },
    });
    const answer = await answerCaptureQuestion(
      { type: 'agenda', startDate: '2026-12-25', endDate: '2026-12-25', label: 'today' },
      ctx(t.query)
    );
    expect(answer.text).toBe('For today you have 1 event, 1 task.');
    expect(answer.items.map((i) => [i.title, i.time])).toEqual([
      ['Pay rent', null],
      ['Dentist', '15:00'],
    ]);
  });

  it('totals spending exactly, subtracts refunds and keeps currencies apart', async () => {
    const t = setup();
    const row = (kind: string, minor: string, currency: string) => ({
      id: ID,
      kind,
      amountMinorUnits: minor,
      amountFormatted: '0',
      currency,
      transactionDate: '2026-12-01',
      note: 'x',
      deletedAt: null,
    });
    vi.mocked(t.query.listExpenses)
      .mockResolvedValueOnce({
        data: [row('expense', '1010', 'USD'), row('income', '99999', 'USD')],
        meta: { ...meta, pagination: { hasMore: true, nextCursor: 'c' } },
      } as unknown as ExpenseListResponse)
      .mockResolvedValueOnce({
        data: [row('refund', '10', 'USD'), row('expense', '50000', 'BDT')],
        meta: { ...meta, pagination: { hasMore: false } },
      } as unknown as ExpenseListResponse);
    const answer = await answerCaptureQuestion(
      { type: 'spending', startDate: '2026-12-01', endDate: '2026-12-31', label: 'this month' },
      ctx(t.query)
    );
    expect(answer.text).toBe('You spent USD 10.00 and BDT 500.00 this month, across 3 entries.');
  });

  it('totals income without mixing in spending', async () => {
    const t = setup();
    const row = (kind: string, minor: string) => ({
      id: ID,
      kind,
      amountMinorUnits: minor,
      amountFormatted: '0',
      currency: 'BDT',
      transactionDate: '2026-12-01',
      note: 'x',
      deletedAt: null,
    });
    vi.mocked(t.query.listExpenses).mockResolvedValueOnce({
      data: [row('income', '4500000'), row('expense', '25000')],
      meta: { ...meta, pagination: { hasMore: false } },
    } as unknown as ExpenseListResponse);
    await t.chat.send('how much did I earn this month?');
    expect(t.reply().text).toBe('You received BDT 45000.00 this month, across 1 entry.');
    expect(t.reply().results.map((item) => item.kind)).toEqual(['income']);
  });

  it('says a lookup needs a connection instead of guessing', async () => {
    const t = setup();
    vi.mocked(t.query.getCalendarFeed).mockRejectedValueOnce(new Error('network'));
    await t.chat.send("what's on today?");
    expect(t.reply().text).toMatch(/need a connection/);
  });
});
