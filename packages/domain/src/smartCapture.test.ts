import { describe, expect, it } from 'vitest';
import {
  CAPTURE_MAX_ITEMS,
  changeCaptureKind,
  interpretCapture,
  type CaptureContext,
  type CaptureItem,
} from './smartCapture.js';

// Friday 25 December 2026, 10:00 in Dhaka.
const ctx: CaptureContext = { now: new Date('2026-12-25T04:00:00Z'), timezone: 'Asia/Dhaka' };

function file(text: string, context = ctx): CaptureItem[] {
  const result = interpretCapture(text, context);
  if (result.intent !== 'file') throw new Error(`expected items, got ${JSON.stringify(result)}`);
  return result.items;
}
const one = (text: string) => {
  const items = file(text);
  expect(items.map((i) => `${i.kind}:${i.title}`)).toHaveLength(1);
  return items[0]!;
};

describe('smart capture: a single thought', () => {
  it.each([
    [
      'call mom tomorrow at 5pm',
      { kind: 'task', title: 'Call mom', date: '2026-12-26', time: '17:00' },
    ],
    ['remind me to pay rent on the 1st', { kind: 'task', title: 'Pay rent', date: '2027-01-01' }],
    [
      'I need to finish the report by monday',
      { kind: 'task', title: 'Finish the report', date: '2026-12-28' },
    ],
    ['buy milk, eggs and bread', { kind: 'task', title: 'Buy milk, eggs and bread', date: null }],
    [
      'urgent: send the invoice today',
      { kind: 'task', title: 'Send the invoice', priority: 'urgent', date: '2026-12-25' },
    ],
    ['submit tax form 15 january', { kind: 'task', title: 'Submit tax form', date: '2027-01-15' }],
    [
      'prepare for the meeting tomorrow',
      { kind: 'task', title: 'Prepare for the meeting', date: '2026-12-26' },
    ],
    [
      'dentist appointment next tuesday at 3:30 pm',
      { kind: 'event', title: 'Dentist appointment', date: '2026-12-29', time: '15:30' },
    ],
    [
      'meeting with Rahim tomorrow from 3 to 4pm',
      {
        kind: 'event',
        title: 'Meeting with Rahim',
        date: '2026-12-26',
        time: '15:00',
        endTime: '16:00',
      },
    ],
    [
      'lunch with Sara on sunday',
      { kind: 'event', title: 'Lunch with Sara', date: '2026-12-27', time: null },
    ],
    [
      'drink water every day at 8am',
      { kind: 'routine', title: 'Drink water', weekdays: [], time: '08:00' },
    ],
    [
      'gym every monday, wednesday and friday at 7am',
      { kind: 'routine', title: 'Gym', weekdays: [1, 3, 5], time: '07:00' },
    ],
    ['meditate every morning', { kind: 'routine', title: 'Meditate', time: '08:00' }],
    [
      'spent 250 on lunch',
      { kind: 'expense', title: 'Lunch', amount: '250', currency: 'BDT', date: '2026-12-25' },
    ],
    [
      'paid $12.50 for coffee yesterday',
      { kind: 'expense', title: 'Coffee', amount: '12.50', currency: 'USD', date: '2026-12-24' },
    ],
    [
      'groceries 1,250 taka',
      { kind: 'expense', title: 'Groceries', amount: '1250', currency: 'BDT' },
    ],
    [
      'bought shoes for 1.5k tk',
      { kind: 'expense', title: 'Shoes', amount: '1500', currency: 'BDT' },
    ],
    ['note: wifi password is sunflower42', { kind: 'note', title: 'Wifi password is sunflower42' }],
    ['I felt really calm today after the walk', { kind: 'journal', date: '2026-12-25' }],
  ] as Array<[string, Partial<CaptureItem>]>)('%s', (text, expected) => {
    expect(one(text)).toMatchObject(expected);
  });

  it('treats a future purchase as something to do, not money already spent', () => {
    expect(one('buy shoes for 2000 taka tomorrow').kind).toBe('task');
    expect(one('pay the electricity bill 1200 taka').kind).toBe('task');
  });

  it('rolls a clock time that has already passed to tomorrow', () => {
    expect(one('call the bank at 9am')).toMatchObject({ date: '2026-12-26', time: '09:00' });
    expect(one('call the bank at 11am')).toMatchObject({ date: '2026-12-25', time: '11:00' });
  });

  it('says so when a repeat cannot be represented', () => {
    const item = one('pay rent every month');
    expect(item.kind).toBe('task');
    expect(item.notice).toMatch(/every month/);
  });

  it('understands everyday Bangla', () => {
    expect(one('আগামীকাল বাজার করতে হবে')).toMatchObject({ kind: 'task', date: '2026-12-26' });
    expect(one('দুপুরের খাবার ২৫০ টাকা খরচ')).toMatchObject({
      kind: 'expense',
      amount: '250',
      currency: 'BDT',
    });
    expect(one('প্রতিদিন হাঁটা')).toMatchObject({ kind: 'routine', title: 'হাঁটা' });
  });
});

describe('smart capture: a whole brain dump', () => {
  it('sorts one run-on message into separate places', () => {
    const items = file(
      'call mom tomorrow at 5pm, spent 250 on lunch and drink water every day at 8am. Dentist on monday at 3pm. note: gate code is 4411'
    );
    expect(items.map((i) => i.kind)).toEqual(['task', 'expense', 'routine', 'event', 'note']);
  });

  it('accepts lists', () => {
    const items = file('- buy milk\n- email Karim\n1. book flight tomorrow');
    expect(items.map((i) => i.title)).toEqual(['Buy milk', 'Email Karim', 'Book flight']);
  });

  it('keeps neighbouring reflections as one journal entry', () => {
    const items = file('Today was a long day. I felt tired but proud. Call dad tomorrow');
    expect(items.map((i) => i.kind)).toEqual(['journal', 'task']);
    expect(items[0]!.body).toContain('proud');
  });

  it('does not split words that merely look like a new thought', () => {
    expect(file('buy bread and butter')).toHaveLength(1);
    expect(file('email Dr. Khan about the results')).toHaveLength(1);
  });

  it('keeps everything past the item limit instead of dropping it', () => {
    const lines = Array.from({ length: CAPTURE_MAX_ITEMS + 3 }, (_, i) => `buy thing number ${i}`);
    const result = interpretCapture(lines.join('\n'), ctx);
    if (result.intent !== 'file') throw new Error('expected items');
    expect(result.truncated).toBe(true);
    expect(result.items.at(-1)!.body).toContain(`number ${CAPTURE_MAX_ITEMS + 2}`);
  });
});

describe('smart capture: questions', () => {
  const ask = (text: string) => {
    const result = interpretCapture(text, ctx);
    return result.intent === 'question' ? result.question : result;
  };
  it('recognises agenda, spending and lookup questions', () => {
    expect(ask('what do I have tomorrow?')).toMatchObject({
      type: 'agenda',
      startDate: '2026-12-26',
    });
    expect(ask("what's due this week")).toMatchObject({ type: 'agenda', endDate: '2027-01-01' });
    expect(ask('how much did I spend this month?')).toMatchObject({
      type: 'spending',
      startDate: '2026-12-01',
      endDate: '2026-12-31',
    });
    expect(ask("what's my wifi password?")).toEqual({ type: 'search', query: 'wifi password' });
    expect(ask('find gate code')).toEqual({ type: 'search', query: 'gate code' });
  });
  it('does not mistake a to-do for a question', () => {
    expect(file('find a plumber tomorrow')[0]).toMatchObject({ kind: 'task' });
    expect(file('remind me to ask what time it starts')[0]).toMatchObject({ kind: 'task' });
  });
});

describe('smart capture: safety and correction', () => {
  it('ignores empty input and stays fast on hostile input', () => {
    expect(interpretCapture('  \n ', ctx)).toEqual({ intent: 'empty' });
    expect(interpretCapture('!!!', ctx)).toEqual({ intent: 'empty' });
    const started = performance.now();
    for (const text of [
      'and '.repeat(5000),
      'a, '.repeat(5000),
      '1,'.repeat(5000),
      'by on '.repeat(5000),
      'set an '.repeat(5000) + 'alarm',
      'remind me at 9 '.repeat(2000),
    ])
      interpretCapture(text, ctx);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('falls back to UTC for an unknown timezone', () => {
    expect(file('call mom tomorrow', { ...ctx, timezone: 'Nope/Zone' })[0]!.date).toBe(
      '2026-12-26'
    );
  });

  it('re-files an item without losing the original words', () => {
    const task = one('call mom tomorrow at 5pm');
    expect(changeCaptureKind(task, 'note', ctx)).toMatchObject({
      kind: 'note',
      body: 'Call mom tomorrow at 5pm',
    });
    expect(changeCaptureKind(task, 'event', ctx)).toMatchObject({
      kind: 'event',
      date: '2026-12-26',
      time: '17:00',
    });
    expect(changeCaptureKind(one('buy milk'), 'expense', ctx)).toMatchObject({
      kind: 'expense',
      amount: null,
    });
  });
});

describe('smart capture: labels and parts of the day', () => {
  const read = (text: string) => {
    const result = interpretCapture(text, {
      now: new Date('2026-12-25T04:00:00.000Z'),
      timezone: 'Asia/Dhaka',
    });
    if (result.intent !== 'file') throw new Error('expected items');
    return result.items;
  };

  it('starts something new at a label in the middle of a sentence', () => {
    const items = read(
      'drink water every morning at 8, idea: a garden, with herbs, and call it Eden'
    );
    expect(items.map((i) => [i.kind, i.title])).toEqual([
      ['routine', 'Drink water'],
      ['note', expect.stringContaining('garden')],
    ]);
    expect(items[1]?.sourceText).toContain('Eden');
  });

  it.each([
    ['walk the dog every morning at 7', '07:00'],
    ['read every evening at 9', '21:00'],
    ['call mom tomorrow at 7 in the morning', '07:00'],
    ['call mom tomorrow at 11 at night', '23:00'],
    ['run every morning at 6:30', '06:30'],
  ])('%s', (text, time) => {
    const [item] = read(text);
    expect(item?.time).toBe(time);
    expect(item?.title).not.toMatch(/morning|evening|night/i);
  });
});
