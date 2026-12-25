import {
  addCalendarDays,
  getCalendarDateInTimezone,
  isTaskOverdue,
  type CalendarItem,
} from '@daynori/domain';
import type { CalendarEventRecord, TaskRecord } from '@daynori/sync';

export interface AgendaItem {
  id: string;
  kind: 'task' | 'event';
  title: string;
  date: string;
  /** Local clock time, "All day" for whole-day events, or null for a task with only a date. */
  time: string | null;
  completed: boolean;
}

export interface DayAgenda {
  events: AgendaItem[];
  dueToday: AgendaItem[];
  overdue: AgendaItem[];
  /** The seven days after today, soonest first. */
  upcoming: AgendaItem[];
}

type Sortable = AgendaItem & { sortKey: string };

function clock(instant: Date, timezone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: timezone,
  }).format(instant);
}

const byTime = (a: Sortable, b: Sortable) =>
  a.date.localeCompare(b.date) || a.sortKey.localeCompare(b.sortKey);

const strip = (items: Sortable[]): AgendaItem[] =>
  items.sort(byTime).map(({ sortKey: _sortKey, ...item }) => item);

/** Splits a person's tasks and events into what matters now, in their own timezone. */
export function buildDayAgenda(input: {
  tasks: TaskRecord[];
  events: CalendarEventRecord[];
  now: Date;
  timezone: string;
}): DayAgenda {
  const { now, timezone } = input;
  const today = getCalendarDateInTimezone(now, timezone);
  const lastDay = addCalendarDays(today, 7);
  const events: Sortable[] = [];
  const dueToday: Sortable[] = [];
  const overdue: Sortable[] = [];
  const upcoming: Sortable[] = [];

  for (const event of input.events) {
    if (event.deletedAt) continue;
    const start = !event.allDay && event.startAt ? new Date(event.startAt) : null;
    const date = start ? getCalendarDateInTimezone(start, timezone) : event.startDate;
    if (!date) continue;
    const ends =
      start && event.endAt
        ? // An event ending exactly at midnight belongs to the day before.
          getCalendarDateInTimezone(new Date(Date.parse(event.endAt) - 1), timezone)
        : (event.endDate ?? date);
    const item: Sortable = {
      id: event.id,
      kind: 'event',
      title: event.title,
      date,
      time: start ? clock(start, timezone) : 'All day',
      completed: false,
      sortKey: start ? start.toISOString() : '',
    };
    if (date > today) {
      if (date <= lastDay) upcoming.push(item);
    } else if (date === today || ends >= today) {
      events.push(item);
    }
  }

  for (const task of input.tasks) {
    if (task.deletedAt || task.status === 'cancelled' || task.deadline.type === 'none') continue;
    const at = task.deadline.type === 'timed' ? new Date(task.deadline.timestamp) : null;
    const date = at
      ? getCalendarDateInTimezone(at, timezone)
      : task.deadline.type === 'date'
        ? task.deadline.date
        : null;
    if (!date) continue;
    const completed = task.status === 'completed';
    const item: Sortable = {
      id: task.id,
      kind: 'task',
      title: task.title,
      date,
      time: at ? clock(at, timezone) : null,
      completed,
      sortKey: at ? at.toISOString() : '',
    };
    if (isTaskOverdue({ status: task.status, deadline: task.deadline }, now, timezone))
      overdue.push(item);
    else if (date === today) dueToday.push(item);
    else if (date > today && date <= lastDay && !completed) upcoming.push(item);
  }

  return {
    events: strip(events),
    dueToday: strip(dueToday),
    overdue: strip(overdue),
    upcoming: strip(upcoming),
  };
}

export function describeAgendaDay(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addCalendarDays(today, 1)) return 'Tomorrow';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

/** The time shown on a calendar row, on the person's own clock. */
export function describeCalendarTime(item: CalendarItem, timezone: string): string {
  if (item.sourceType === 'routine_occurrence') return 'Any time';
  if (item.sourceType === 'task_deadline') {
    return item.deadlineTime ? clock(new Date(item.deadlineTime), timezone) : 'Any time';
  }
  if (item.allDay || !item.startAt) return 'All day';
  const start = clock(new Date(item.startAt), timezone);
  return item.endAt ? `${start} – ${clock(new Date(item.endAt), timezone)}` : start;
}

export interface CalendarDay {
  date: string;
  items: CalendarItem[];
}

/** What is still ahead, by day: overdue tasks and events under way are listed under today. */
export function groupCalendarByDay(
  items: readonly CalendarItem[],
  today: string,
  timezone: string
): CalendarDay[] {
  const rows = items.flatMap((item) => {
    let at: string | null = null;
    let date: string;
    let lastDate: string;
    if (item.sourceType === 'calendar_event') {
      at = item.allDay ? null : (item.startAt ?? null);
      date = at ? getCalendarDateInTimezone(new Date(at), timezone) : item.startDate;
      // Both kinds of end are exclusive: midnight, or the day after a whole-day event.
      lastDate = item.allDay
        ? addCalendarDays(item.endDate, -1)
        : item.endAt
          ? getCalendarDateInTimezone(new Date(Date.parse(item.endAt) - 1), timezone)
          : date;
    } else if (item.sourceType === 'task_deadline') {
      at = item.deadlineTime ?? null;
      date = item.deadlineDate;
      lastDate = item.isOverdue ? today : date;
    } else {
      date = lastDate = item.scheduledDate;
    }
    if (lastDate < today && date < today) return [];
    return [{ item, date: date < today ? today : date, at: at ? new Date(at).toISOString() : '' }];
  });
  rows.sort((a, b) => a.date.localeCompare(b.date) || a.at.localeCompare(b.at));
  const days: CalendarDay[] = [];
  for (const { item, date } of rows) {
    const day = days.at(-1);
    if (day?.date === date) day.items.push(item);
    else days.push({ date, items: [item] });
  }
  return days;
}
