import { describe, expect, it } from 'vitest';
import type { CalendarEventRecord, TaskRecord } from '@daynori/sync';
import type { CalendarItem } from '@daynori/domain';
import {
  buildDayAgenda,
  describeAgendaDay,
  describeCalendarTime,
  groupCalendarByDay,
} from './dayAgenda.js';

// 25 December, 8 am in Dhaka (UTC+6).
const now = new Date('2026-12-25T02:00:00.000Z');
const timezone = 'Asia/Dhaka';

const task = (id: string, deadline: TaskRecord['deadline'], extra: Partial<TaskRecord> = {}) =>
  ({ id, title: id, status: 'todo', deletedAt: null, deadline, ...extra }) as TaskRecord;
const event = (id: string, extra: Partial<CalendarEventRecord>) =>
  ({ id, title: id, allDay: false, deletedAt: null, ...extra }) as CalendarEventRecord;
const agenda = (tasks: TaskRecord[], events: CalendarEventRecord[] = []) =>
  buildDayAgenda({ tasks, events, now, timezone });
const ids = (items: Array<{ id: string }>) => items.map((item) => item.id);

describe('buildDayAgenda', () => {
  it('keeps undated and later tasks out of today', () => {
    const day = agenda([
      task('someday', { type: 'none' } as TaskRecord['deadline']),
      task('today', { type: 'date', date: '2026-12-25' } as TaskRecord['deadline']),
      task('next week', { type: 'date', date: '2026-12-30' } as TaskRecord['deadline']),
      task('far', { type: 'date', date: '2027-02-01' } as TaskRecord['deadline']),
      task('late', { type: 'date', date: '2026-12-20' } as TaskRecord['deadline']),
    ]);
    expect(ids(day.dueToday)).toEqual(['today']);
    expect(ids(day.overdue)).toEqual(['late']);
    expect(ids(day.upcoming)).toEqual(['next week']);
  });

  it('shows clock times in the person’s timezone, not UTC', () => {
    const day = agenda(
      [],
      [
        event('meeting', {
          startAt: '2026-12-26T04:00:00.000Z',
          endAt: '2026-12-26T05:00:00.000Z',
        }),
        // 1 am on the 25th in Dhaka is still the 24th in UTC.
        event('night call', {
          startAt: '2026-12-24T19:00:00.000Z',
          endAt: '2026-12-24T20:00:00.000Z',
        }),
      ]
    );
    expect(ids(day.events)).toEqual(['night call']);
    expect(day.upcoming[0]).toMatchObject({ id: 'meeting', date: '2026-12-26' });
    expect(day.upcoming[0]?.time).toMatch(/10:00/);
    expect(describeAgendaDay('2026-12-26', '2026-12-25')).toBe('Tomorrow');
  });

  it('keeps a multi-day event visible until it ends, and leaves out deleted ones', () => {
    const day = agenda(
      [],
      [
        event('trip', { allDay: true, startDate: '2026-12-23', endDate: '2026-12-25' }),
        event('over', { allDay: true, startDate: '2026-12-20', endDate: '2026-12-21' }),
        event('gone', {
          allDay: true,
          startDate: '2026-12-25',
          endDate: '2026-12-25',
          deletedAt: '2026-12-24T00:00:00.000Z',
        }),
      ]
    );
    expect(ids(day.events)).toEqual(['trip']);
  });

  it('keeps finished tasks on their day but never as upcoming', () => {
    const done = { status: 'completed' } as Partial<TaskRecord>;
    const day = agenda([
      task('done today', { type: 'date', date: '2026-12-25' } as TaskRecord['deadline'], done),
      task('done early', { type: 'date', date: '2026-12-27' } as TaskRecord['deadline'], done),
    ]);
    expect(day.dueToday).toMatchObject([{ id: 'done today', completed: true }]);
    expect(day.upcoming).toEqual([]);
  });
});

describe('groupCalendarByDay', () => {
  const entry = (id: string, extra: Partial<Record<string, unknown>>) =>
    ({ id, sourceType: 'calendar_event', allDay: false, ...extra }) as unknown as CalendarItem;
  const due = (id: string, extra: Partial<Record<string, unknown>>) =>
    entry(id, { sourceType: 'task_deadline', isOverdue: false, ...extra });

  it('orders by local day and time, keeps overdue work, and drops what has passed', () => {
    const days = groupCalendarByDay(
      [
        entry('tomorrow late', {
          startAt: '2026-12-26T10:00:00.000Z',
          endAt: '2026-12-26T11:00:00.000Z',
        }),
        // 1 am on the 26th in Dhaka.
        entry('tomorrow early', {
          startAt: '2026-12-25T19:00:00.000Z',
          endAt: '2026-12-25T20:00:00.000Z',
        }),
        entry('last week', {
          startAt: '2026-12-18T04:00:00.000Z',
          endAt: '2026-12-18T05:00:00.000Z',
        }),
        entry('trip', { allDay: true, startDate: '2026-12-23', endDate: '2026-12-27' }),
        entry('trip over', { allDay: true, startDate: '2026-12-23', endDate: '2026-12-25' }),
        due('late', { deadlineDate: '2026-12-20', isOverdue: true }),
        due('done last week', { deadlineDate: '2026-12-20' }),
      ],
      '2026-12-25',
      timezone
    );
    expect(days.map((day) => [day.date, ids(day.items)])).toEqual([
      ['2026-12-25', ['trip', 'late']],
      ['2026-12-26', ['tomorrow early', 'tomorrow late']],
    ]);
  });

  it('shows times on the person’s own clock', () => {
    const meeting = entry('meeting', {
      startAt: '2026-12-26T04:00:00.000Z',
      endAt: '2026-12-26T05:00:00.000Z',
    });
    expect(describeCalendarTime(meeting, timezone).replace(/\u202f/g, ' ')).toBe(
      '10:00 AM – 11:00 AM'
    );
    expect(describeCalendarTime(due('rent', { deadlineDate: '2026-12-26' }), timezone)).toBe(
      'Any time'
    );
  });
});
