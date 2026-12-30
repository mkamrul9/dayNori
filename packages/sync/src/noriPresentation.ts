import { addCalendarDays, isMoneyKind, type CaptureItem } from '@daynori/domain';
import type { CaptureAnswerItem, CaptureAnswerKind } from './captureAnswers.js';
import type { NoriEntry } from './noriConversation.js';

/** Wording shared by the web and Android chat, so one item never reads two ways. */

export const NORI_KINDS: Record<CaptureAnswerKind, { label: string; icon: string }> = {
  task: { label: 'Task', icon: 'check-circle' },
  event: { label: 'Event', icon: 'calendar' },
  routine: { label: 'Routine', icon: 'repeat' },
  expense: { label: 'Expense', icon: 'wallet' },
  income: { label: 'Income', icon: 'wallet' },
  note: { label: 'Note', icon: 'note' },
  journal: { label: 'Journal', icon: 'book' },
  file: { label: 'File', icon: 'file' },
  knowledge: { label: 'Guide', icon: 'bulb' },
  folder: { label: 'Folder', icon: 'folder' },
};

export const NORI_EXAMPLES: readonly string[] = [
  'Meeting tomorrow at 10 am, alarm at 9:30 am',
  'Pay rent Friday, spent 250 on lunch',
  "What's on today?",
  'How much did I spend this month?',
];

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function formatNoriDate(date: string, today: string): string {
  if (date === today) return 'Today';
  if (date === addCalendarDays(today, 1)) return 'Tomorrow';
  if (date === addCalendarDays(today, -1)) return 'Yesterday';
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}

export function formatNoriTime(time: string): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(`2000-01-01T${time}:00Z`));
}

export function describeCaptureItem(item: CaptureItem, today: string): string {
  const parts: string[] = [];
  if (isMoneyKind(item.kind) && item.amount)
    parts.push(`${item.currency ?? ''} ${item.amount}`.trim());
  if (item.kind === 'routine') {
    parts.push(
      item.weekdays.length ? item.weekdays.map((d) => WEEKDAYS[d - 1]).join(', ') : 'Every day'
    );
  } else if (item.date) {
    parts.push(formatNoriDate(item.date, today));
  } else if (item.kind === 'task') {
    parts.push('No date');
  } else if (item.kind !== 'note') {
    parts.push('Today');
  }
  if (item.time) {
    parts.push(
      item.endTime
        ? `${formatNoriTime(item.time)} to ${formatNoriTime(item.endTime)}`
        : formatNoriTime(item.time)
    );
  }
  if (item.kind === 'task' && (item.priority === 'high' || item.priority === 'urgent')) {
    parts.push(item.priority === 'urgent' ? 'Urgent' : 'High priority');
  }
  return parts.join(' · ');
}

/** One line about an entry's alarm; null when none was asked for. */
export function describeAlarm(entry: NoriEntry, today: string): string | null {
  const wanted = entry.item.alarm;
  if (!wanted || !entry.alarm) return null;
  const time = formatNoriTime(wanted.time);
  const sameDay = !wanted.date || wanted.date === entry.item.date;
  const at = sameDay ? time : `${formatNoriDate(wanted.date!, today)}, ${time}`;
  if (entry.alarm.status === 'setting') return `Setting alarm for ${at}…`;
  if (entry.alarm.status === 'failed') return `Alarm for ${at} is not set. It needs a connection.`;
  switch (entry.alarm.delivery) {
    case 'needs_permission':
      return `Alarm ${at}. Turn on notifications so it can ring.`;
    case 'blocked':
      return `Alarm ${at}. Notifications for Daynori are blocked in your settings.`;
    case 'may_be_late':
      return `Alarm ${at}. This phone may ring it a few minutes late.`;
    case 'while_open':
      return `Alarm ${at}. Rings here while Daynori is open.`;
    default:
      return `Alarm ${at}`;
  }
}

export function describeAnswerItem(item: CaptureAnswerItem, today: string): string {
  return [
    item.date ? formatNoriDate(item.date, today) : null,
    item.time ? formatNoriTime(item.time) : null,
    item.detail,
    item.done ? 'Done' : null,
  ]
    .filter(Boolean)
    .join(' · ');
}
