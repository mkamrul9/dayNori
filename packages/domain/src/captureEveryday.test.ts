import { describe, expect, it } from 'vitest';
import { changeCaptureKind, interpretCapture, type CaptureItem } from './smartCapture.js';

/**
 * Everyday messages that used to be saved wrongly without a word: at the wrong hour, without
 * their alarm, with half of them missing, or as money spent instead of received.
 */

// Tuesday 29 December 2026, 15:00 in Dhaka.
const ctx = { now: new Date('2026-12-29T09:00:00Z'), timezone: 'Asia/Dhaka' };
const TODAY = '2026-12-29';
const TOMORROW = '2026-12-30';

const interpret = (text: string, context = ctx) => interpretCapture(text, context);
function file(text: string, context = ctx): CaptureItem[] {
  const result = interpret(text, context);
  if (result.intent !== 'file') throw new Error(`expected items, got ${JSON.stringify(result)}`);
  return result.items;
}
function one(text: string, context = ctx): CaptureItem {
  const items = file(text, context);
  expect(items.map((item) => `${item.kind}: ${item.title}`)).toHaveLength(1);
  return items[0]!;
}

describe('the right hour', () => {
  it.each([
    ['call mom at 7 tomorrow morning', 'Call mom', TOMORROW, '07:00'],
    ['call mom tomorrow morning', 'Call mom', TOMORROW, '08:00'],
    ['call mom tomorrow evening at 7', 'Call mom', TOMORROW, '19:00'],
    ['call mom at 9 tonight', 'Call mom', TODAY, '21:00'],
    ['call mom this evening', 'Call mom', TODAY, '19:00'],
    ['class at 8:30 tomorrow morning', 'Class', TOMORROW, '08:30'],
    ['flight tomorrow night at 11', 'Flight', TOMORROW, '23:00'],
    ['wake up at 5 tomorrow', 'Wake up', TOMORROW, '05:00'],
    ['call mom in 2 hours', 'Call mom', TODAY, '17:01'],
    ['buy milk tonight', 'Buy milk', TODAY, null],
  ])('%s', (text, title, date, time) => {
    expect(one(text)).toMatchObject({ title, date, time });
  });

  it.each([
    ['interview 2 Jan 10:00-11:00', '10:00', '11:00'],
    ['meeting from 2 to 4 tomorrow', '14:00', '16:00'],
    ['meeting between 10 am and 11 am tomorrow', '10:00', '11:00'],
  ])('%s', (text, time, endTime) => {
    expect(one(text)).toMatchObject({ kind: 'event', time, endTime });
  });

  it.each(['run 5 km in 30 minutes', 'study chapters from 1 to 5'])(
    'finds no clock time in "%s"',
    (text) => {
      expect(one(text)).toMatchObject({ date: null, time: null });
    }
  );
});

describe('Bangla times', () => {
  it.each([
    ['আগামীকাল সকাল ১০টায় মিটিং', 'event', 'মিটিং', TOMORROW, '10:00'],
    ['কাল দুপুর ১২টায় ক্লাস', 'event', 'ক্লাস', TOMORROW, '12:00'],
    ['সন্ধ্যা সাড়ে ৭টায় দাওয়াত', 'event', 'দাওয়াত', TODAY, '19:30'],
    ['রাত ৮টায় ওষুধ খেতে হবে', 'task', 'ওষুধ খেতে হবে', TODAY, '20:00'],
    ['প্রতিদিন সকাল ৭টায় হাঁটা', 'routine', 'হাঁটা', null, '07:00'],
  ])('%s', (text, kind, title, date, time) => {
    expect(one(text)).toMatchObject({ kind, title: title.normalize('NFC'), date, time });
  });

  it('does not take five books for five o’clock', () => {
    expect(one('৫টা বই কিনতে হবে')).toMatchObject({ kind: 'task', time: null });
  });
});

describe('alarms that must ring', () => {
  it.each([
    ['remind me to call mom in 20 minutes', 'Call mom', TODAY, '15:21'],
    ['remind me at 7 tomorrow evening to call mom', 'Call mom', TOMORROW, '19:00'],
    ['remind me tomorrow evening to call mom', 'Call mom', TOMORROW, '19:00'],
    ['wake me up at 6 tomorrow morning', 'Wake up', TOMORROW, '06:00'],
    ['set a 6 am alarm', 'Alarm', TOMORROW, '06:00'],
    ['set a timer for 10 minutes', 'Timer', TODAY, '15:11'],
    ['meeting tomorrow at 10 am, set alarm', 'Meeting', TOMORROW, '10:00'],
    ['meeting tomorrow at 10 am with alarm', 'Meeting', TOMORROW, '10:00'],
    ['meeting tomorrow at 10 am and 9:30 am alarm', 'Meeting', TOMORROW, '09:30'],
  ])('%s', (text, title, date, time) => {
    expect(one(text)).toMatchObject({ title, alarm: { date, time } });
  });

  it('names a repeating alarm after itself', () => {
    expect(one('set an alarm for 5:30 am every weekday')).toMatchObject({
      kind: 'routine',
      title: 'Alarm',
      weekdays: [1, 2, 3, 4, 5],
      alarm: { date: null, time: '05:30' },
    });
  });

  it.each(['remind me to buy milk', 'buy milk, remind me', 'remind me to call mom today'])(
    'says that nothing will ring for "%s"',
    (text) => {
      expect(one(text)).toMatchObject({ alarm: null, notice: expect.stringMatching(/alarm/i) });
    }
  );
});

describe('nothing left out', () => {
  const brief = (text: string) =>
    file(text).map((item) => [item.title, item.time, item.alarm?.time ?? null]);

  it('keeps every time that was said', () => {
    expect(brief('take medicine every day at 8 am and 8 pm')).toEqual([
      ['Take medicine', '08:00', null],
      ['Take medicine', '20:00', null],
    ]);
    expect(brief('take pills at 8 am, 2 pm and 10 pm daily').map(([, time]) => time)).toEqual([
      '08:00',
      '14:00',
      '22:00',
    ]);
  });

  it('rings for each of them', () => {
    const both = [
      ['Take medicine', '08:00', '08:00'],
      ['Take medicine', '20:00', '20:00'],
    ];
    expect(brief('remind me to take medicine every day at 8 am and 8 pm')).toEqual(both);
    expect(brief('take medicine every day at 8 am and 8 pm, remind me')).toEqual(both);
    expect(brief('take medicine every day at 8 am and 8 pm, remind me 10 minutes before')).toEqual([
      ['Take medicine', '08:00', '07:50'],
      ['Take medicine', '20:00', '19:50'],
    ]);
  });

  it('keeps both days of a one-off, and one weekly timetable', () => {
    expect(file('meeting monday and tuesday at 3pm').map((item) => item.date)).toEqual([
      '2027-01-04',
      '2027-01-05',
    ]);
    expect(one('gym mon wed fri 6pm')).toMatchObject({
      kind: 'routine',
      title: 'Gym',
      weekdays: [1, 3, 5],
      time: '18:00',
    });
    expect(file('the sun sat low, I felt calm').map((item) => item.kind)).not.toContain('routine');
  });

  it('keeps titles whole', () => {
    expect(one('pay rent on the 1st of every month')).toMatchObject({
      title: 'Pay rent',
      date: '2027-01-01',
      notice: expect.stringContaining('every month'),
    });
    expect(one('move dentist to Monday').title).toBe('Move dentist to Monday');
  });
});

describe('written dates', () => {
  const newYork = { now: ctx.now, timezone: 'America/New_York' };
  it('reads day and month in the order used where the person lives', () => {
    expect(one('project deadline 31/12/2026')).toMatchObject({ date: '2026-12-31' });
    expect(one('appointment 05/01/2027 at 4 pm')).toMatchObject({ date: '2027-01-05' });
    expect(one('appointment 05/01/2027 at 4 pm', newYork)).toMatchObject({ date: '2027-05-01' });
    // There is no month 31, so this can only be read one way.
    expect(one('appointment 31/12/2026 at 4 pm', newYork)).toMatchObject({ date: '2026-12-31' });
  });
});

describe('money in and money out', () => {
  it.each([
    ['got salary 45000 taka', 'income', 'Salary', '45000'],
    ['received 5000 from Karim', 'income', 'From Karim', '5000'],
    ['Karim paid me 500', 'income', 'Karim paid me', '500'],
    ['got 500 taka from Rafi', 'income', 'From Rafi', '500'],
    ['sold old phone for 8000 taka', 'income', 'Sold old phone', '8000'],
    ['বেতন পেয়েছি ৪৫০০০ টাকা', 'income', 'বেতন', '45000'],
    ['income: 3000 freelance logo', 'income', 'Freelance logo', '3000'],
    ['paid salary 5000 to the maid', 'expense', 'Salary to the maid', '5000'],
    ['driver salary 12000 taka', 'expense', 'Driver salary', '12000'],
    ['got groceries from Shwapno 500 taka', 'expense', 'Got groceries from Shwapno', '500'],
    ['lunch 250', 'expense', 'Lunch', '250'],
  ])('%s', (text, kind, title, amount) => {
    expect(one(text)).toMatchObject({ kind, title, amount, currency: 'BDT', date: TODAY });
  });

  it.each(['my salary is 45000 taka', 'bus 52', 'dinner 8'])('keeps "%s" as a note', (text) => {
    expect(one(text).kind).toBe('note');
  });

  it('moves an entry between the two without losing the amount', () => {
    const spent = one('spent 250 on lunch');
    expect(changeCaptureKind(spent, 'income', ctx)).toMatchObject({
      kind: 'income',
      amount: '250',
    });
  });

  it('totals what came in separately', () => {
    expect(interpret('how much did I earn this month?')).toMatchObject({
      question: { type: 'income', startDate: '2026-12-01', endDate: '2026-12-31' },
    });
    expect(interpret('expenses this month')).toMatchObject({ question: { type: 'spending' } });
  });
});

describe('talking to Nori', () => {
  it.each([
    ['hi', 'greeting'],
    ['thank you!', 'thanks'],
    ['what can you do?', 'help'],
  ])('answers "%s" instead of saving it', (text, topic) => {
    expect(interpret(text)).toEqual({ intent: 'small_talk', topic });
  });

  it('keeps only the useful half of a greeting', () => {
    expect(one('good morning, buy milk').title).toBe('Buy milk');
  });

  it.each([
    ['delete the milk task', 'milk'],
    ['mark buy milk as done', 'buy milk'],
    ['cancel my gym reminder', 'gym'],
  ])('looks up what "%s" is about instead of adding a new item', (text, query) => {
    expect(interpret(text)).toEqual({
      intent: 'question',
      question: { type: 'search', query, change: true },
    });
  });

  it.each([
    'cancel my dentist appointment',
    'change my password tomorrow',
    'edit the meeting notes',
    'delete old photos',
  ])('keeps the errand "%s" as a task', (text) => {
    expect(one(text).kind).toBe('task');
  });

  it('files a diary entry as one', () => {
    expect(one('Dear diary, today was a good day')).toMatchObject({
      kind: 'journal',
      body: 'Today was a good day',
    });
  });
});
