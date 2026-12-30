/**
 * Files interpreted capture items through the same offline-first path the editors use:
 * one local transaction plus a durable pending mutation per item, so a captured item
 * survives going offline, a reload, or a retry. Shared by web and Android.
 *
 * Expenses and income are the exception. They have no offline mutation type yet, so they need a
 * connection; a failure is reported and the item stays in the chat to retry.
 */

import {
  CreateCalendarEventRequestSchema,
  CreateExpenseBodySchema,
  CreateJournalEntryRequestSchema,
  CreateNoteRequestSchema,
  CreateRoutineRequestSchema,
  CreateTaskRequestSchema,
  type CreateExpenseBody,
  type CreateReminderRuleRequest,
  type SyncCommandType,
} from '@daynori/contracts';
import {
  addCalendarDays,
  alarmLeadMinutes,
  calculatePlannedInstant,
  createNoteDocumentFromPlainText,
  generateUuid,
  getCalendarDateInTimezone,
  isMoneyKind,
  type CaptureItem,
  type CaptureKind,
  type CaptureMoneyKind,
} from '@daynori/domain';
import type { SyncEngine } from './engine.js';
import type { ItemHeaderRecord } from './models.js';

export interface CaptureExpensePort {
  createExpense(workspaceId: string, body: CreateExpenseBody): Promise<{ data: { id: string } }>;
  trashExpense(workspaceId: string, expenseId: string): Promise<unknown>;
}

export interface CaptureReminderPort {
  createReminderRule(workspaceId: string, body: CreateReminderRuleRequest): Promise<unknown>;
}

export interface CaptureFilingContext {
  engine: Pick<SyncEngine, 'saveItem' | 'getItemHeader'>;
  expenses: CaptureExpensePort;
  workspaceId: string;
  timezone: string;
  now?: Date;
}

export interface FiledCapture {
  id: string;
  kind: CaptureKind;
}

type StoredKind = Exclude<CaptureKind, CaptureMoneyKind>;

const HEADER_KIND: Record<StoredKind, string> = {
  task: 'task',
  event: 'calendar_event',
  routine: 'routine',
  note: 'note',
  journal: 'journal_entry',
};
const CREATE_COMMAND: Record<StoredKind, SyncCommandType> = {
  task: 'createTask',
  event: 'createCalendarEvent',
  routine: 'createRoutine',
  note: 'createNote',
  journal: 'createJournalEntry',
};
const TRASH_COMMAND: Record<StoredKind, SyncCommandType> = {
  task: 'trashTask',
  event: 'trashCalendarEvent',
  routine: 'trashRoutine',
  note: 'trashNote',
  journal: 'trashJournalEntry',
};

function instant(date: string, time: string, timezone: string): string {
  const value = calculatePlannedInstant(date, time, timezone);
  if (!value) throw new Error('That date and time could not be read. Edit the item and try again.');
  return value;
}

function buildPayload(
  item: CaptureItem,
  kind: StoredKind,
  id: string,
  timezone: string,
  today: string
): Record<string, unknown> {
  const common = { id, folderId: null, title: item.title };
  switch (kind) {
    case 'task':
      return CreateTaskRequestSchema.parse({
        ...common,
        details: item.body,
        priority: item.priority,
        deadline: !item.date
          ? { type: 'none' }
          : item.time
            ? { type: 'timed', timestamp: instant(item.date, item.time, timezone), timezone }
            : { type: 'date', date: item.date },
      });
    case 'event': {
      const date = item.date ?? today;
      if (!item.time) {
        return CreateCalendarEventRequestSchema.parse({
          ...common,
          details: item.body,
          allDay: true,
          startDate: date,
          endDate: date,
          timezone,
        });
      }
      const startAt = instant(date, item.time, timezone);
      const endAt = item.endTime
        ? instant(
            item.endTime > item.time ? date : addCalendarDays(date, 1),
            item.endTime,
            timezone
          )
        : new Date(Date.parse(startAt) + 60 * 60 * 1000).toISOString();
      return CreateCalendarEventRequestSchema.parse({
        ...common,
        details: item.body,
        allDay: false,
        startAt,
        endAt,
        timezone,
      });
    }
    case 'routine':
      return CreateRoutineRequestSchema.parse({
        ...common,
        details: item.body,
        frequency: item.weekdays.length > 0 ? 'weekdays' : 'daily',
        weekdays: item.weekdays,
        timezone,
        scheduledTime: item.time,
        activeFrom: today,
      });
    case 'note': {
      const plainText = item.body ?? item.title;
      return CreateNoteRequestSchema.parse({
        ...common,
        document: createNoteDocumentFromPlainText(plainText),
        plainText,
      });
    }
    case 'journal': {
      const plainText = item.body ?? item.title;
      return CreateJournalEntryRequestSchema.parse({
        ...common,
        // The default label is presentation only; an untitled entry stays untitled.
        title: item.title === 'Journal entry' ? null : item.title,
        document: createNoteDocumentFromPlainText(plainText),
        plainText,
        entryDate: item.date ?? today,
        timezone,
      });
    }
  }
}

/** Resolves only once the item is durable: on the device, or on the server for money. */
export async function fileCaptureItem(
  item: CaptureItem,
  context: CaptureFilingContext
): Promise<FiledCapture> {
  const { workspaceId, timezone } = context;
  const now = context.now ?? new Date();
  const today = getCalendarDateInTimezone(now, timezone);

  if (isMoneyKind(item.kind)) {
    if (!item.amount) throw new Error('Add an amount before saving this.');
    const body = CreateExpenseBodySchema.parse({
      kind: item.kind,
      amount: item.amount,
      currency: item.currency ?? 'USD',
      transactionDate: item.date ?? today,
      timezone,
      note: item.title,
    });
    const saved = await context.expenses.createExpense(workspaceId, body);
    return { id: saved.data.id, kind: item.kind };
  }

  const id = generateUuid();
  const payload = buildPayload(item, item.kind, id, timezone, today);
  const title = typeof payload['title'] === 'string' ? payload['title'] : undefined;
  const iso = now.toISOString();
  const header: ItemHeaderRecord = {
    id,
    workspaceId,
    kind: HEADER_KIND[item.kind],
    name: title,
    title,
    folderId: null,
    rank: '00001000',
    securityScope: 'standard',
    isArchived: false,
    isPinned: false,
    serverRevision: 0,
    createdAt: iso,
    updatedAt: iso,
    deletedAt: null,
  };
  await context.engine.saveItem(header, undefined, CREATE_COMMAND[item.kind], { payload });
  return { id, kind: item.kind };
}

/**
 * Asks the server to ring for a filed item. The item must already have reached the account,
 * because a reminder belongs to a stored record. Repeating the call with one `ruleId` is safe.
 */
export async function setCaptureAlarm(
  item: CaptureItem,
  filed: FiledCapture,
  ruleId: string,
  context: Pick<CaptureFilingContext, 'workspaceId' | 'timezone'> & {
    reminders: CaptureReminderPort;
  }
): Promise<void> {
  const { alarm } = item;
  if (!alarm) return;
  if (filed.kind !== 'task' && filed.kind !== 'event' && filed.kind !== 'routine') return;
  const isRoutine = filed.kind === 'routine';
  const day = item.date ?? alarm.date;
  // Counting back from the start keeps the alarm right when the item is moved later.
  const offsetMinutes = !item.time
    ? null
    : isRoutine
      ? alarmLeadMinutes(
          { date: '2000-01-01', time: alarm.time },
          { date: '2000-01-01', time: item.time }
        )
      : alarmLeadMinutes(
          { date: alarm.date ?? day!, time: alarm.time },
          { date: day!, time: item.time }
        );
  await context.reminders.createReminderRule(context.workspaceId, {
    id: ruleId,
    targetType: filed.kind === 'event' ? 'calendar_event' : filed.kind,
    targetId: filed.id,
    offsetMinutes,
    scheduleTime: offsetMinutes === null || isRoutine ? (item.time ?? alarm.time) : null,
    timezone: context.timezone,
    recurrence: isRoutine ? 'daily' : 'none',
    // Someone who asks for a time means that time, even inside quiet hours.
    quietHoursBehavior: 'allow',
    channels: ['in_app', 'push', 'local'],
    privacyLevel: 'generic',
  });
}

/** Moves a captured item to Trash, where it stays recoverable like any other deletion. */
export async function undoCaptureItem(
  filed: FiledCapture,
  context: CaptureFilingContext
): Promise<void> {
  if (isMoneyKind(filed.kind)) {
    await context.expenses.trashExpense(context.workspaceId, filed.id);
    return;
  }
  const header = await context.engine.getItemHeader(filed.id);
  if (!header || header.deletedAt) return;
  const now = (context.now ?? new Date()).toISOString();
  await context.engine.saveItem(
    { ...header, deletedAt: now, updatedAt: now },
    undefined,
    TRASH_COMMAND[filed.kind]
  );
}
