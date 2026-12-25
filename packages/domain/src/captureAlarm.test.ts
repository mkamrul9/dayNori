import { describe, expect, it } from 'vitest';
import { alarmLeadMinutes } from './captureAlarm.js';
import { changeCaptureKind, interpretCapture, type CaptureItem } from './smartCapture.js';

// Friday 25 December 2026, 10:00 in Dhaka.
const ctx = { now: new Date('2026-12-25T04:00:00Z'), timezone: 'Asia/Dhaka' };

function read(text: string): CaptureItem[] {
  const result = interpretCapture(text, ctx);
  if (result.intent !== 'file') throw new Error(`expected items, got ${result.intent}`);
  return result.items;
}
function one(text: string): CaptureItem {
  const items = read(text);
  expect(items.map((i) => `${i.kind}: ${i.title}`)).toHaveLength(1);
  return items[0]!;
}
const TOMORROW = '2026-12-26';

describe('alarms said along with something', () => {
  it.each([
    'tomorrow I have a meeting at 10 am set alarm notification at 9.30 am',
    'Tomorrow I have a meeting at 10am, set an alarm at 9:30am',
    'tomorrow i have meeting at 10 am. set alarm for 9:30',
    'meeting tomorrow at 10 am and remind me at 9:30 am',
    'meeting tomorrow at 10 am, alarm 30 minutes before',
    'meeting tomorrow at 10 am remind me half an hour before',
    'tomroow i ahve meting oin 10 am set aklarm notificaiton at 9.30 am',
    'tomorow I have meeting on 10am set alrm for 9.30am',
  ])('%s', (text) => {
    expect(one(text)).toMatchObject({
      kind: 'event',
      title: 'Meeting',
      date: TOMORROW,
      time: '10:00',
      alarm: { date: TOMORROW, time: '09:30' },
    });
  });

  it.each([
    ['dinner tomorrow at 8pm, alarm at 7:30', TOMORROW, '19:30'],
    ['flight tomorrow at 6am, set alarm at 10pm', '2026-12-25', '22:00'],
    ['flight tomorrow at 6 am, wake me up at 4', TOMORROW, '04:00'],
    ['exam tomorrow at 9 am, notify me 1 hour before', TOMORROW, '08:00'],
  ])('%s', (text, date, time) => {
    expect(one(text).alarm).toEqual({ date, time });
  });
});

describe('reminders on their own', () => {
  it.each([
    ['remind me to call mom at 5pm tomorrow', 'Call mom', TOMORROW, '17:00'],
    ['remind me at 5pm tomorrow to call mom', 'Call mom', TOMORROW, '17:00'],
    ['remind me in 20 minutes to check the oven', 'Check the oven', '2026-12-25', '10:21'],
    ['wake me up at 6 am tomorrow', 'Wake up', TOMORROW, '06:00'],
    ['set an alarm for 7 am', 'Alarm', TOMORROW, '07:00'],
    ['set an alarm for dentist tomorrow at 3pm', 'Dentist', TOMORROW, '15:00'],
  ])('%s', (text, title, date, time) => {
    expect(one(text)).toMatchObject({ title, date, time, alarm: { date, time } });
  });

  it('rings at nine in the morning when only the day was said', () => {
    expect(one('remind me to pay rent tomorrow')).toMatchObject({
      kind: 'task',
      title: 'Pay rent',
      time: null,
      alarm: { date: TOMORROW, time: '09:00' },
    });
  });

  it('rings with a routine on each of its days', () => {
    expect(one('remind me every day at 8 am to take medicine')).toMatchObject({
      kind: 'routine',
      title: 'Take medicine',
      time: '08:00',
      alarm: { date: null, time: '08:00' },
    });
  });
});

describe('alarms that cannot be set', () => {
  it('says so instead of guessing', () => {
    expect(one('meeting today at 11 am, alarm at 9 am')).toMatchObject({
      alarm: null,
      notice: expect.stringContaining('already passed'),
    });
    expect(one('birthday party tomorrow, remind me 1 hour before')).toMatchObject({
      alarm: null,
      notice: expect.stringContaining('Give it a time'),
    });
  });

  it('never respells real words or the text of a note', () => {
    expect(one('buy the remainder of the melting chocolate').title).toBe(
      'Buy the remainder of the melting chocolate'
    );
    expect(one('note: wifi is Tomorow2 and pin is meting').body).toBe(
      'Wifi is Tomorow2 and pin is meting'
    );
  });

  it('leaves ordinary messages alone', () => {
    expect(one('buy an alarm clock').alarm).toBeNull();
    expect(one('meeting tomorrow at 10 am').alarm).toBeNull();
    expect(one('spent 12.50 on coffee')).toMatchObject({ kind: 'expense', amount: '12.50' });
  });
});

it('keeps the alarm on the right item among several', () => {
  const items = read('buy milk, meeting tomorrow at 10 am, alarm at 9:30, and call mom at 5pm');
  expect(items.map((i) => [i.title, i.alarm?.time ?? null])).toEqual([
    ['Buy milk', null],
    ['Meeting', '09:30'],
    ['Call mom', null],
  ]);
});

it('keeps an alarm when the item moves, unless its new place cannot ring', () => {
  const event = one('meeting tomorrow at 10 am, alarm at 9:30 am');
  expect(changeCaptureKind(event, 'task', ctx).alarm).toEqual(event.alarm);
  expect(changeCaptureKind(event, 'note', ctx).alarm).toBeNull();
});

it('counts the minutes between an alarm and the start, across midnight', () => {
  const start = { date: TOMORROW, time: '06:00' };
  expect(alarmLeadMinutes({ date: '2026-12-25', time: '22:00' }, start)).toBe(480);
  expect(alarmLeadMinutes({ date: TOMORROW, time: '06:10' }, start)).toBe(-10);
});
