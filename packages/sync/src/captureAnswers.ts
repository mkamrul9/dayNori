/**
 * Answers capture questions from the member's own records. Every figure comes from the
 * authorized API response; nothing here is generated or estimated.
 */

import type {
  CalendarFeedQuery,
  CalendarItem,
  CalendarReadModelResponse,
  ExpenseListQuery,
  ExpenseListResponse,
  SearchQueryInput,
  SearchResponse,
} from '@daynori/contracts';
import {
  formatMinorUnitsToDecimal,
  getCalendarDateInTimezone,
  type CaptureQuestion,
} from '@daynori/domain';

export interface CaptureQueryPort {
  getCalendarFeed(
    workspaceId: string,
    query: CalendarFeedQuery
  ): Promise<CalendarReadModelResponse>;
  listExpenses(workspaceId: string, query?: ExpenseListQuery): Promise<ExpenseListResponse>;
  searchWorkspace(workspaceId: string, query: SearchQueryInput): Promise<SearchResponse>;
}

export type CaptureAnswerKind =
  | 'task'
  | 'event'
  | 'routine'
  | 'expense'
  | 'income'
  | 'note'
  | 'journal'
  | 'file'
  | 'knowledge'
  | 'folder';

export interface CaptureAnswerItem {
  id: string;
  kind: CaptureAnswerKind;
  title: string;
  /** Local calendar date the record belongs to, when it has one. */
  date: string | null;
  /** 24-hour local time, when it has one. */
  time: string | null;
  detail: string | null;
  done: boolean;
}

export interface CaptureAnswer {
  text: string;
  items: CaptureAnswerItem[];
}

const MAX_ITEMS = 12;
const EXPENSE_PAGE_SIZE = 200;
const MAX_EXPENSE_PAGES = 10;

function localTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

function agendaItem(item: CalendarItem, timezone: string): CaptureAnswerItem {
  switch (item.sourceType) {
    case 'task_deadline':
      return {
        id: item.taskId,
        kind: 'task',
        title: item.title,
        date: item.deadlineTime
          ? getCalendarDateInTimezone(new Date(item.deadlineTime), timezone)
          : item.deadlineDate,
        time: item.deadlineTime ? localTime(item.deadlineTime, timezone) : null,
        detail: item.isOverdue && item.status !== 'completed' ? 'Overdue' : null,
        done: item.status === 'completed',
      };
    case 'routine_occurrence':
      return {
        id: item.routineId,
        kind: 'routine',
        title: item.routineTitle,
        date: item.scheduledDate,
        time: item.plannedInstant ? localTime(item.plannedInstant, timezone) : null,
        detail: null,
        done: item.status === 'done',
      };
    case 'calendar_event':
      return {
        id: item.eventId,
        kind: 'event',
        title: item.title,
        date: item.startAt
          ? getCalendarDateInTimezone(new Date(item.startAt), timezone)
          : item.startDate,
        time: item.startAt ? localTime(item.startAt, timezone) : null,
        detail: item.allDay ? 'All day' : null,
        done: false,
      };
  }
}

async function answerAgenda(
  question: Extract<CaptureQuestion, { type: 'agenda' }>,
  port: CaptureQueryPort,
  workspaceId: string,
  timezone: string
): Promise<CaptureAnswer> {
  const { startDate, endDate, label } = question;
  const feed = await port.getCalendarFeed(workspaceId, {
    startDate,
    endDate,
    timezone,
    includeTasks: true,
    includeRoutines: true,
    includeEvents: true,
    includeJournalIndicators: false,
  });
  const items = feed.data.items
    .filter(
      (item) =>
        item.sourceType === 'calendar_event' ||
        (item.status !== 'cancelled' &&
          !(item.sourceType === 'routine_occurrence' && item.status === 'skipped'))
    )
    .map((item) => agendaItem(item, timezone))
    // Untimed items belong to the whole day, so they lead it.
    .sort((a, b) =>
      `${a.date ?? ''} ${a.time ?? ''}`.localeCompare(`${b.date ?? ''} ${b.time ?? ''}`)
    );
  if (items.length === 0) return { text: `Nothing planned for ${label}.`, items };

  const open = items.filter((item) => !item.done);
  if (open.length === 0)
    return { text: `Everything planned for ${label} is done.`, items: items.slice(0, MAX_ITEMS) };
  const count = (kind: CaptureAnswerKind) => open.filter((item) => item.kind === kind).length;
  const parts = [
    count('event') ? plural(count('event'), 'event') : '',
    count('task') ? plural(count('task'), 'task') : '',
    count('routine') ? plural(count('routine'), 'routine') : '',
  ].filter(Boolean);
  const more = open.length - MAX_ITEMS;
  return {
    text:
      `For ${label} you have ${parts.join(', ')}.` +
      (more > 0 ? ` Showing the first ${MAX_ITEMS}; the calendar has the rest.` : ''),
    items: open.slice(0, MAX_ITEMS),
  };
}

async function answerMoney(
  question: Extract<CaptureQuestion, { type: 'spending' | 'income' }>,
  port: CaptureQueryPort,
  workspaceId: string
): Promise<CaptureAnswer> {
  const { startDate, endDate, label } = question;
  const incoming = question.type === 'income';
  const rows: ExpenseListResponse['data'] = [];
  let cursor: string | undefined;
  let complete = false;
  for (let page = 0; page < MAX_EXPENSE_PAGES; page += 1) {
    const response = await port.listExpenses(workspaceId, {
      startDate,
      endDate,
      limit: EXPENSE_PAGE_SIZE,
      ...(cursor ? { cursor } : {}),
    });
    rows.push(...response.data);
    cursor = response.meta.pagination?.nextCursor ?? undefined;
    if (!response.meta.pagination?.hasMore || !cursor) {
      complete = true;
      break;
    }
  }

  // Currencies are never added together: there is no exchange rate to do it honestly.
  const totals = new Map<string, bigint>();
  const counted = rows.filter((row) => (row.kind === 'income') === incoming && !row.deletedAt);
  for (const row of counted) {
    const signed = BigInt(row.amountMinorUnits) * (row.kind === 'refund' ? -1n : 1n);
    totals.set(row.currency, (totals.get(row.currency) ?? 0n) + signed);
  }
  if (totals.size === 0)
    return { text: `No ${incoming ? 'income' : 'spending'} recorded for ${label}.`, items: [] };

  const sums = [...totals].map(([currency, minor]) => {
    const value = formatMinorUnitsToDecimal(minor < 0n ? -minor : minor, currency);
    return `${currency} ${minor < 0n ? '-' : ''}${value}`;
  });
  return {
    text:
      `You ${incoming ? 'received' : 'spent'} ${sums.join(' and ')} ${label}, across ${plural(counted.length, 'entry', 'entries')}.` +
      (complete ? '' : ' That covers only the most recent entries; Expenses has the full total.'),
    items: counted.slice(0, MAX_ITEMS).map((row) => ({
      id: row.id,
      kind: incoming ? 'income' : 'expense',
      title:
        row.note ||
        row.categoryName ||
        (incoming ? 'Income' : row.kind === 'refund' ? 'Refund' : 'Expense'),
      date: row.transactionDate,
      time: null,
      detail: `${row.kind === 'refund' ? '-' : ''}${row.currency} ${row.amountFormatted}`,
      done: false,
    })),
  };
}

async function answerSearch(
  question: Extract<CaptureQuestion, { type: 'search' }>,
  port: CaptureQueryPort,
  workspaceId: string
): Promise<CaptureAnswer> {
  const query = question.query.slice(0, 200);
  const found = await port.searchWorkspace(workspaceId, { q: query, limit: MAX_ITEMS });
  const total = found.meta.totalCount;
  const result =
    total === 0
      ? `I found nothing about “${query}”.`
      : question.change
        ? 'Open it here to change it.'
        : `I found ${plural(total, 'match', 'matches')} for “${query}”.`;
  return {
    // Saying so plainly matters: silence would look like the change had been made.
    text: question.change ? `I can’t change saved things yet. ${result}` : result,
    items: found.data.map((row) => ({
      id: row.id,
      kind: row.displayType,
      title: row.title,
      date: null,
      time: null,
      // Journal text stays out of the chat; the entry itself is one tap away.
      detail: row.displayType === 'journal' ? null : row.folderPath || null,
      done: false,
    })),
  };
}

export async function answerCaptureQuestion(
  question: CaptureQuestion,
  context: { port: CaptureQueryPort; workspaceId: string; timezone: string }
): Promise<CaptureAnswer> {
  switch (question.type) {
    case 'agenda':
      return answerAgenda(question, context.port, context.workspaceId, context.timezone);
    case 'spending':
    case 'income':
      return answerMoney(question, context.port, context.workspaceId);
    case 'search':
      return answerSearch(question, context.port, context.workspaceId);
  }
}
