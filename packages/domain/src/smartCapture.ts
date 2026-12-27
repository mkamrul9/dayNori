/**
 * Smart capture — turns an ordinary message into organizer items.
 *
 * Runs entirely on the device: no network, no model, no cost, so capture keeps working
 * offline and on a free account. A server-side model may produce the same `CaptureItem`
 * shape, but it is an optional refinement and never a requirement.
 *
 * Invariants:
 * - Pure and deterministic for a given (text, now, timezone).
 * - Never drops words silently: whatever is not understood ends up in a note.
 * - Never invents a date. A date/time is only set when the message contains one.
 */

import {
  addCalendarDays,
  getCalendarDateInTimezone,
  isValidCalendarDateString,
  isValidIanaTimezone,
} from './tasks.js';
import { fixKeywordSpelling } from './captureSpelling.js';
import {
  extractAlarm,
  localClock,
  resolveAlarm,
  stripAlarmLead,
  wantsAlarm,
  type CaptureAlarm,
  type SpokenAlarm,
} from './captureAlarm.js';

export const CAPTURE_KINDS = ['task', 'event', 'routine', 'expense', 'note', 'journal'] as const;
export type CaptureKind = (typeof CAPTURE_KINDS)[number];

export type CapturePriority = 'low' | 'normal' | 'high' | 'urgent';

export interface CaptureItem {
  kind: CaptureKind;
  title: string;
  /** Longer body for notes and journal entries; null for the other kinds. */
  body: string | null;
  /** YYYY-MM-DD in the user's timezone. */
  date: string | null;
  /** HH:MM, 24-hour, in the user's timezone. */
  time: string | null;
  endTime: string | null;
  priority: CapturePriority;
  /** ISO weekday numbers (1 = Monday … 7 = Sunday). Empty means every day. Routines only. */
  weekdays: number[];
  /** Exact decimal string, never a float. Expenses only. */
  amount: string | null;
  currency: string | null;
  /** When to ring. Tasks, events and routines only. */
  alarm: CaptureAlarm | null;
  /** The part of the message this came from. */
  sourceText: string;
  /** False when the destination was a best guess the person may want to change. */
  confident: boolean;
  /** Something the person should know, e.g. a repeat that cannot be represented. */
  notice: string | null;
}

export type CaptureQuestion =
  | { type: 'agenda'; startDate: string; endDate: string; label: string }
  | { type: 'spending'; startDate: string; endDate: string; label: string }
  | { type: 'search'; query: string };

export type CaptureInterpretation =
  | { intent: 'file'; items: CaptureItem[]; truncated: boolean }
  | { intent: 'question'; question: CaptureQuestion }
  | { intent: 'empty' };

export interface CaptureContext {
  now: Date;
  timezone: string;
  defaultCurrency?: string;
}

export const CAPTURE_MAX_CHARS = 4000;
export const CAPTURE_MAX_ITEMS = 25;
const TITLE_MAX = 200;

/* ------------------------------------------------------------------ */
/* Text helpers                                                        */
/* ------------------------------------------------------------------ */

/** Word boundaries that also hold for Bangla, where `\b` does not work. */
const START = '(?<![\\p{L}\\p{M}\\p{N}])';
const END = '(?![\\p{L}\\p{M}\\p{N}])';
const word = (source: string, flags = 'iu') => new RegExp(`${START}(?:${source})${END}`, flags);

const BANGLA_DIGITS = '০১২৩৪৫৬৭৮৯';

function normalizeInput(text: string): string {
  return (
    text
      .normalize('NFC')
      .replace(/[০-৯]/g, (d) => String(BANGLA_DIGITS.indexOf(d)))
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\r\n?/g, '\n')
      // "9.30 am" and "at 9.30" are clock times, not decimals.
      .replace(/\b(\d{1,2})\.([0-5]\d)(?=\s*[ap]\.?m\b)/gi, '$1:$2')
      .replace(/\b(at\s+\d{1,2})\.([0-5]\d)(?![\d.])/gi, '$1:$2')
      .replace(/[\t\u00A0]+/g, ' ')
      .trim()
  );
}

function tidy(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/^[\s,.;:!?\-–—]+|[\s,;:\-–—]+$/g, '')
    .replace(/\.+$/, '')
    .trim();
}

function sentenceCase(text: string): string {
  return text ? text.charAt(0).toLocaleUpperCase() + text.slice(1) : text;
}

function clampTitle(text: string): string {
  if (text.length <= TITLE_MAX) return text;
  const cut = text.slice(0, TITLE_MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : cut.length)}…`;
}

const pad = (n: number) => String(n).padStart(2, '0');

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

const WEEKDAYS: Record<string, number> = {
  monday: 1,
  mon: 1,
  সোমবার: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  মঙ্গলবার: 2,
  wednesday: 3,
  wed: 3,
  বুধবার: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  বৃহস্পতিবার: 4,
  friday: 5,
  fri: 5,
  শুক্রবার: 5,
  saturday: 6,
  sat: 6,
  শনিবার: 6,
  sunday: 7,
  sun: 7,
  রবিবার: 7,
};
/** Short forms like "sat" and "sun" are ordinary words, so they only count after "on/next/every". */
const LONG_DAY =
  'monday|tuesday|wednesday|thursday|friday|saturday|sunday|সোমবার|মঙ্গলবার|বুধবার|বৃহস্পতিবার|শুক্রবার|শনিবার|রবিবার';
const ANY_DAY = `${LONG_DAY}|mon|tues?|wed|thu(?:rs?)?|fri|sat|sun`;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';

function isoWeekday(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}

function monthEnd(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
}

function shiftMonth(date: string, months: number): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  const d = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`;
}

/** A calendar date without a year means the next time that date comes round. */
function resolveMonthDay(month: number, day: number, year: number | null, today: string) {
  const thisYear = Number(today.slice(0, 4));
  const build = (y: number) => `${y}-${pad(month)}-${pad(day)}`;
  const candidate = build(year ?? thisYear);
  if (!isValidCalendarDateString(candidate)) return null;
  return year === null && candidate < today ? build(thisYear + 1) : candidate;
}

function resolveDayOfMonth(day: number, today: string): string | null {
  for (let i = 0; i < 3; i++) {
    const candidate = `${shiftMonth(today, i).slice(0, 8)}${pad(day)}`;
    if (isValidCalendarDateString(candidate) && candidate >= today) return candidate;
  }
  return null;
}

interface Extracted<T> {
  value: T | null;
  rest: string;
}

type DateRule = [RegExp, (m: RegExpExecArray, today: string) => string | null];

const LEAD = '(?:(?:due|by|on|before|until|this|for)\\s+){0,4}';
const DATE_RULES: DateRule[] = [
  [word(`${LEAD}(\\d{4}-\\d{2}-\\d{2})`), (m) => (isValidCalendarDateString(m[1]!) ? m[1]! : null)],
  [word(`${LEAD}(?:the\\s+)?day after tomorrow|পরশু(?:দিন)?`), (_m, t) => addCalendarDays(t, 2)],
  [
    word(`${LEAD}(?:tomorrow|tmrw|tmr|tomorow|tommorow|tommorrow)|আগামীকাল|আগামিকাল|কালকে|কাল`),
    (_m, t) => addCalendarDays(t, 1),
  ],
  [word(`${LEAD}(?:today|tonight)|আজকে|আজ`), (_m, t) => t],
  [word('yesterday|last night|গতকাল'), (_m, t) => addCalendarDays(t, -1)],
  [
    word('in\\s+(\\d{1,3}|an?|two|three|four|five|six)\\s+(day|week|month)s?'),
    (m, t) => {
      const words: Record<string, number> = {
        a: 1,
        an: 1,
        two: 2,
        three: 3,
        four: 4,
        five: 5,
        six: 6,
      };
      const n = words[m[1]!.toLowerCase()] ?? Number(m[1]);
      const unit = m[2]!.toLowerCase();
      return addCalendarDays(t, unit === 'day' ? n : unit === 'week' ? n * 7 : n * 30);
    },
  ],
  [word(`${LEAD}next week`), (_m, t) => addCalendarDays(t, 7)],
  [word(`${LEAD}(?:the\\s+)?weekend`), (_m, t) => addCalendarDays(t, (6 - isoWeekday(t) + 7) % 7)],
  [
    word(
      `${LEAD}(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+(${MONTH})(?:,?\\s+(\\d{4}))?`
    ),
    (m, t) =>
      resolveMonthDay(
        MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase()) + 1,
        Number(m[1]),
        m[3] ? Number(m[3]) : null,
        t
      ),
  ],
  [
    word(`${LEAD}(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`),
    (m, t) =>
      resolveMonthDay(
        MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase()) + 1,
        Number(m[2]),
        m[3] ? Number(m[3]) : null,
        t
      ),
  ],
  [
    word(
      `(?:${LEAD}(?:next|coming)\\s+(${ANY_DAY})|(?:on|by|this|before|until|due)\\s+(${ANY_DAY})|(${LONG_DAY}))`
    ),
    (m, t) => {
      const target = WEEKDAYS[(m[1] ?? m[2] ?? m[3])!.toLowerCase()];
      if (!target) return null;
      // Always a future day: on a Friday, "Friday" means next week's.
      return addCalendarDays(t, (target - isoWeekday(t) + 7) % 7 || 7);
    },
  ],
  [
    word('(?:on|by|before|due)\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)'),
    (m, t) => resolveDayOfMonth(Number(m[1]), t),
  ],
];

function extractDate(text: string, today: string): Extracted<string> {
  for (const [pattern, resolve] of DATE_RULES) {
    const match = pattern.exec(text);
    if (!match) continue;
    const value = resolve(match, today);
    if (value) return { value, rest: cut(text, match) };
  }
  return { value: null, rest: text };
}

function cut(text: string, match: RegExpExecArray): string {
  return `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`;
}

/* ------------------------------------------------------------------ */
/* Times                                                               */
/* ------------------------------------------------------------------ */

function toClock(
  hourText: string,
  minuteText: string | undefined,
  meridiem?: string
): string | null {
  let hour = Number(hourText);
  const minute = minuteText ? Number(minuteText) : 0;
  const suffix = meridiem?.toLowerCase().replace(/\./g, '');
  if (minute > 59 || hour > 23) return null;
  if (suffix) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (suffix === 'pm' ? 12 : 0);
  } else if (!minuteText && hour >= 1 && hour <= 7) {
    // A bare "at 5" is almost always the afternoon in a planner.
    hour += 12;
  }
  return `${pad(hour)}:${pad(minute)}`;
}

const AMPM = '([ap]\\.?m\\.?)';
const TIME_RANGE = word(
  `(?:from\\s+|at\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*${AMPM}?\\s*(?:-|–|to|until|till)\\s*(\\d{1,2})(?::(\\d{2}))?\\s*${AMPM}`
);
const PART_OF_DAY = '(morning|afternoon|evening|night)s?';

/** The named part of the day decides am or pm, so "every morning at 7" is never 19:00. */
function clockInPart(hour: string, minute: string | undefined, part: string): string | null {
  const early = part.toLowerCase() === 'morning' || (/night/i.test(part) && Number(hour) === 12);
  return toClock(hour, minute, early ? 'am' : 'pm');
}

const TIME_RULES: Array<[RegExp, (m: RegExpExecArray) => string | null]> = [
  [
    word(`(?:in the\\s+)?${PART_OF_DAY}\\s+at\\s+(\\d{1,2})(?::(\\d{2}))?(?!\\s*[ap]\\.?m)`),
    (m) => clockInPart(m[2]!, m[3], m[1]!),
  ],
  [
    word(`(?:at\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s+(?:in the|at)\\s+${PART_OF_DAY}`),
    (m) => clockInPart(m[1]!, m[2], m[3]!),
  ],
  [
    // With am or pm there is no doubt, so a slip like "on 10 am" still reads as a time.
    word(`(?:(?:at|by|around|before|on|in|oin|ta)\\s+)?(\\d{1,2})(?::(\\d{2}))?\\s*${AMPM}`),
    (m) => toClock(m[1]!, m[2], m[3]),
  ],
  [word('(?:(?:at|by|around|before)\\s+)?(\\d{1,2}):(\\d{2})'), (m) => toClock(m[1]!, m[2])],
  [word('(?:at|around)\\s+(?:12\\s+)?noon|at midday|noon'), () => '12:00'],
  [word('(?:at|before|around)\\s+midnight'), () => '23:59'],
  [word("at\\s+(\\d{1,2})(?:\\s*o'?clock)?"), (m) => toClock(m[1]!, undefined)],
];

function extractTime(text: string): Extracted<{ start: string; end: string | null }> {
  const range = TIME_RANGE.exec(text);
  if (range) {
    const end = toClock(range[4]!, range[5], range[6]);
    let start = toClock(range[1]!, range[2], range[3] ?? range[6]);
    // "11 to 1pm" starts in the morning even though only the end says pm.
    if (start && end && start >= end && !range[3]) start = toClock(range[1]!, range[2], 'am');
    if (start && end && start < end) return { value: { start, end }, rest: cut(text, range) };
  }
  for (const [pattern, resolve] of TIME_RULES) {
    const match = pattern.exec(text);
    const start = match ? resolve(match) : null;
    if (match && start) return { value: { start, end: null }, rest: cut(text, match) };
  }
  return { value: null, rest: text };
}

/** Only used where the item needs a time and the message named a part of the day. */
const DAY_PARTS: Array<[RegExp, string]> = [
  [word('(?:in the\\s+|every\\s+|each\\s+)?mornings?|সকালে?'), '08:00'],
  [word('(?:in the\\s+|every\\s+|each\\s+)?afternoons?|দুপুরে?|বিকেলে?'), '15:00'],
  [word('(?:in the\\s+|every\\s+|each\\s+)?evenings?|সন্ধ্যায়?'), '19:00'],
  [word('(?:at\\s+|every\\s+|each\\s+)?(?:night|bedtime)|রাতে'), '21:00'],
];

function extractDayPart(text: string): Extracted<string> {
  for (const [pattern, value] of DAY_PARTS) {
    const match = pattern.exec(text);
    if (match) return { value, rest: cut(text, match) };
  }
  return { value: null, rest: text };
}

/* ------------------------------------------------------------------ */
/* Repeats, priority, money                                            */
/* ------------------------------------------------------------------ */

const REPEAT_DAILY = word(
  'every\\s*day|everyday|daily|each day|(?:every|each)(?=\\s+(?:morning|afternoon|evening|night))|প্রতিদিন|রোজ'
);
const REPEAT_WORKDAYS = word(
  '(?:every|each)\\s+(?:weekday|workday|working day)|(?:on\\s+)?weekdays'
);
const REPEAT_WEEKENDS = word('(?:every|each)\\s+weekend|(?:on\\s+)?weekends');
const REPEAT_DAYS = word(
  `(?:every|each|প্রতি)\\s+((?:${ANY_DAY})(?:(?:\\s*,\\s*|\\s+and\\s+|\\s*&\\s*|\\s*,\\s*and\\s+)(?:${ANY_DAY}))*)|on\\s+((?:mon|tues|wednes|thurs|fri|satur|sun)days)`
);
const REPEAT_UNSUPPORTED = word(
  '(?:every|each)\\s+(?:other\\s+\\p{L}+|\\d+\\s+\\p{L}+|month|year|quarter|hour)|monthly|yearly|annually|hourly'
);

function extractRepeat(text: string): Extracted<number[]> {
  const days = REPEAT_DAYS.exec(text);
  if (days) {
    const found = [...(days[1] ?? days[2] ?? '').matchAll(word(`(${ANY_DAY})s?`, 'giu'))]
      .map((m) => WEEKDAYS[m[1]!.toLowerCase()])
      .filter((d): d is number => d !== undefined);
    if (found.length > 0) {
      return { value: [...new Set(found)].sort((a, b) => a - b), rest: cut(text, days) };
    }
  }
  for (const [pattern, value] of [
    [REPEAT_WORKDAYS, [1, 2, 3, 4, 5]],
    [REPEAT_WEEKENDS, [6, 7]],
    [REPEAT_DAILY, []],
  ] as Array<[RegExp, number[]]>) {
    const match = pattern.exec(text);
    if (match) return { value, rest: cut(text, match) };
  }
  return { value: null, rest: text };
}

function extractPriority(text: string): { value: CapturePriority; rest: string } {
  const rules: Array<[RegExp, CapturePriority]> = [
    [
      word("(?:this is\\s+|it's\\s+)?(?:very\\s+)?urgent(?:ly)?|asap|as soon as possible|জরুরি"),
      'urgent',
    ],
    [
      word("(?:with\\s+)?(?:high|top) priority|(?:this is\\s+|it's\\s+)?(?:very\\s+)?important"),
      'high',
    ],
    [word('(?:with\\s+)?low priority|no rush|whenever'), 'low'],
  ];
  for (const [pattern, value] of rules) {
    const match = pattern.exec(text);
    if (match) return { value, rest: cut(text, match) };
  }
  return { value: 'normal', rest: text };
}

const CURRENCY_WORDS: Array<[string, string]> = [
  ['৳|taka|tk\\.?|bdt|টাকা', 'BDT'],
  ['₹|rupees?|rs\\.?|inr', 'INR'],
  ['€|euros?|eur', 'EUR'],
  ['£|pounds?|quid|gbp', 'GBP'],
  ['¥|yen|jpy', 'JPY'],
  ['\\$|dollars?|bucks?|usd', 'USD'],
];
const ANY_CURRENCY = CURRENCY_WORDS.map(([source]) => source).join('|');
const NUMBER = '(\\d{1,3}(?:,\\d{2,3})+(?:\\.\\d{1,2})?|\\d+(?:\\.\\d{1,2})?)(k)?';
const MONEY_WITH_CURRENCY = new RegExp(
  `(?<![\\p{L}\\p{N}.,])(?:(${ANY_CURRENCY})\\s*${NUMBER}|${NUMBER}\\s*(${ANY_CURRENCY}))(?![\\p{L}\\p{N}])`,
  'iu'
);
const BARE_NUMBER = new RegExp(
  `(?<![\\p{L}\\p{N}.,:/-])${NUMBER}(?![\\p{L}\\p{N}:/-]|\\.\\d)`,
  'iu'
);

function currencyCode(token: string): string | null {
  for (const [source, code] of CURRENCY_WORDS) {
    if (new RegExp(`^(?:${source})$`, 'iu').test(token)) return code;
  }
  return null;
}

/** Scales "1.5k" on the digits themselves so money never passes through a float. */
function exactAmount(digits: string, thousands: boolean): string | null {
  const [whole, fraction = ''] = digits.replace(/,/g, '').split('.');
  const scaled = thousands
    ? `${whole}${fraction.padEnd(3, '0')}`
    : fraction
      ? `${whole}.${fraction.padEnd(2, '0')}`
      : whole!;
  const trimmed = scaled.replace(/^0+(?=\d)/, '');
  return /[1-9]/.test(trimmed) && trimmed.length <= 13 ? trimmed : null;
}

function extractMoney(
  text: string,
  allowBare: boolean
): Extracted<{ amount: string; currency: string | null }> {
  const marked = MONEY_WITH_CURRENCY.exec(text);
  if (marked) {
    const amount = exactAmount((marked[2] ?? marked[4])!, Boolean(marked[3] ?? marked[5]));
    const currency = currencyCode((marked[1] ?? marked[6])!);
    if (amount) return { value: { amount, currency }, rest: cut(text, marked) };
  }
  if (allowBare) {
    const bare = BARE_NUMBER.exec(text);
    const amount = bare ? exactAmount(bare[1]!, Boolean(bare[2])) : null;
    if (bare && amount) return { value: { amount, currency: null }, rest: cut(text, bare) };
  }
  return { value: null, rest: text };
}

const TIMEZONE_CURRENCY: Array<[RegExp, string]> = [
  [/^Asia\/(Dhaka|Dacca)$/, 'BDT'],
  [/^Asia\/(Kolkata|Calcutta)$/, 'INR'],
  [/^Asia\/Tokyo$/, 'JPY'],
  [/^Europe\/(London|Belfast|Jersey|Guernsey|Isle_of_Man)$/, 'GBP'],
  [
    /^Europe\/(Berlin|Paris|Madrid|Rome|Amsterdam|Brussels|Vienna|Dublin|Lisbon|Helsinki|Athens|Luxembourg)$/,
    'EUR',
  ],
];

export function defaultCurrencyForTimezone(timezone: string): string {
  return TIMEZONE_CURRENCY.find(([pattern]) => pattern.test(timezone))?.[1] ?? 'USD';
}

/* ------------------------------------------------------------------ */
/* Intent vocabulary                                                   */
/* ------------------------------------------------------------------ */

const ACTION_VERBS =
  'add|answer|apply|arrange|ask|assemble|back ?up|bake|book|bring|build|buy|call|cancel|change|charge|check|clean|clear|collect|complete|confirm|contact|cook|create|decide|deliver|design|do|donate|download|draft|drop|edit|email|exercise|fill|find|finish|fix|follow up|get|give|go|grab|hire|install|invite|iron|learn|list|mail|make|message|mop|move|order|organi[sz]e|pack|paint|pay|phone|pick up|plan|plant|post|practi[cs]e|prepare|print|publish|purchase|put|read|record|register|renew|repair|replace|reply|research|reserve|return|review|ring|run|schedule|sell|send|set up|ship|shop|sign|solve|sort|start|stop|study|submit|sweep|switch|take|talk|tell|test|text|tidy|transfer|translate|try|turn|update|upload|vacuum|verify|visit|walk|wash|watch|water|wrap|write|drink|eat|meditate|stretch|pray|sleep|wake up|jog|workout|work out';
const EVENT_NOUNS =
  "meeting|meet-?up|appointment|dentist|doctor'?s?|flight|train|party|birthday|anniversary|wedding|interview|dinner|lunch|breakfast|brunch|coffee|class|lecture|exam|concert|conference|webinar|match|game|movie|event|ceremony|festival|visit|session|standup|stand-up|demo|call with|date with|মিটিং|পরীক্ষা|ক্লাস|দাওয়াত";

const NEED_TO =
  "(?:and\\s+|also\\s+|then\\s+|please\\s+|pls\\s+|plz\\s+|can you\\s+|could you\\s+|hey\\s+|nori\\s*,?\\s+)*(?:(?:remind me|don'?t (?:let me )?forget|remember)\\s+(?:to\\s+)?|(?:i|we)(?:'ve| have)?\\s+(?:need|want|have|got|ought|plan)\\s+to\\s+|(?:i|we)\\s+(?:must|should|gotta|will)\\s+|i'?ll\\s+|i'?d like to\\s+|need to\\s+|have to\\s+|must\\s+|gotta\\s+)";
const POLITE =
  /^(?:and|also|then|plus|please|pls|plz|ok(?:ay)?|hey|can you|could you|nori)[\s,]+/iu;
const NEED_TO_PATTERN = new RegExp(`^${NEED_TO}`, 'iu');
const STARTS_WITH_ACTION = new RegExp(`^(?:${ACTION_VERBS})(?![\\p{L}\\p{M}\\p{N}])`, 'iu');
const STARTS_WITH_MEET = /^(?:meet|meeting)\b/iu;
const HAS_EVENT_NOUN = word(EVENT_NOUNS);

/** "note: …", "todo - …", "add a task to …", "new expense …" */
const EXPLICIT: Array<[CaptureKind, RegExp]> = (
  [
    ['task', 'tasks?|to-?dos?|reminders?|কাজ'],
    ['event', 'events?|calendar(?: events?)?'],
    ['routine', 'routines?|habits?'],
    ['expense', 'expenses?|খরচ'],
    ['journal', 'journal(?: entry)?|diary|dear diary|জার্নাল|ডায়েরি'],
    ['note', 'notes?|ideas?|memo|নোট'],
  ] as Array<[CaptureKind, string]>
).map(([kind, names]) => [
  kind,
  new RegExp(
    `^(?:(?:(?:please\\s+)?(?:add|create|make|new|save|log|take|write|record|set|jot down)\\s+(?:an?\\s+|new\\s+|the\\s+|my\\s+)*(?:${names})(?:\\s+(?:to|that|for|about|called|named|saying|of))?|(?:${names})(?=\\s*[:\\-–]))\\s*[:\\-–]?\\s+|(?:${names})\\s*[:]\\s*)`,
    'iu'
  ),
]);

const SPENT = word(
  'spent|spend|paid|bought|purchased|cost(?:s|ed)?|expense|খরচ(?: করেছি| হয়েছে| হলো)?|কিনেছি|কিনলাম|দিয়েছি'
);
const FIRST_PERSON_REFLECTION =
  /^(?:(?:so|well|today|tonight|yesterday|this (?:morning|afternoon|evening|week)|last night|honestly)[\s,]+)*(?:(?:i|we)(?:'m|'ve| am| was| were| have been| had| felt| feel| went| did| got| enjoyed| loved| hated| learned| learnt| realized| realised| finally| managed| couldn't| didn't| can't believe| think| miss)\b|(?:it|today|the day|my day|this day) (?:was|has been|felt|went)\b|feeling\b|felt\b|grateful\b|thankful\b|had an?\b(?!.*\b(?:tomorrow|next)\b))/iu;
const FEELING_BN = /(?:লাগছে|লেগেছে|মন (?:ভালো|খারাপ))/u;
const FACT =
  /(?:^|\s)(?:is|are|=|means|equals|password|passcode|pin|code|address|number)(?:\s|:|$)/iu;
const REMEMBER_FACT = /^(?:please\s+)?(?:remember|note|fyi|keep in mind)(?:\s+that|\s*[:,])\s+/iu;

/* ------------------------------------------------------------------ */
/* Splitting one message into separate things                          */
/* ------------------------------------------------------------------ */

const BULLET = /^\s*(?:[-*•‣]|\d{1,2}[.)]|\[[ xX]?\])\s+/;
const SENTENCE_BREAK = /(?<=[.!?।])\s+(?=[\p{L}\p{N}"'$€£₹৳])|\s*;\s*/u;
const ABBREVIATION = /\b(?:mr|mrs|ms|dr|prof|st|vs|etc|e\.g|i\.e|no|tk|rs|a\.m|p\.m)\.$/iu;

const CLAUSE_SEPARATOR =
  /\s*,\s*(?:and\s+|then\s+|also\s+|plus\s+)*|\s+(?:and then|and also|and|then|also|plus)\s+|\s+আর\s+|\s+এবং\s+/giu;
/** A written label such as "idea:" always opens something new, even mid-sentence. */
const LABEL_START =
  /^(?:tasks?|to-?dos?|reminders?|events?|routines?|habits?|expenses?|notes?|ideas?|memo|journal|diary)\s*:/iu;
const STARTS_WITH_DAY = new RegExp(`^(?:${ANY_DAY})s?(?![\\p{L}])`, 'iu');
const CLAUSE_START = new RegExp(
  `^(?:${NEED_TO}|(?:${ACTION_VERBS}|meet|meeting|spent|paid|bought|note|journal|todo|task|remind|every|each)(?![\\p{L}\\p{M}\\p{N}])|(?:i|we|i'm|i've)\\s|(?:an?\\s+|the\\s+|my\\s+)?(?:${EVENT_NOUNS})(?![\\p{L}\\p{M}\\p{N}]))`,
  'iu'
);

function splitSentences(line: string): string[] {
  const out: string[] = [];
  for (const part of line.split(SENTENCE_BREAK)) {
    if (!part) continue;
    const previous = out[out.length - 1];
    if (previous && ABBREVIATION.test(previous)) out[out.length - 1] = `${previous} ${part}`;
    else out.push(part);
  }
  return out;
}

/**
 * Splits at "," / "and" / "then" only when a new thought clearly starts there, so
 * "buy milk, eggs and bread" stays whole while "buy milk and call mom" does not.
 */
function splitClauses(sentence: string): string[] {
  const out: string[] = [];
  let from = 0;
  for (const match of sentence.matchAll(CLAUSE_SEPARATOR)) {
    const left = sentence.slice(from, match.index);
    const right = sentence.slice(match.index + match[0].length);
    const leftWords = left.trim().split(/\s+/).length;
    const separatesMoney =
      MONEY_WITH_CURRENCY.test(left) && MONEY_WITH_CURRENCY.test(right.split(/,|\band\b/)[0]!);
    const labelled = LABEL_START.test(right);
    if (!labelled && (leftWords < 2 || !(CLAUSE_START.test(right) || separatesMoney))) continue;
    // "every Monday and Friday": a day list is one schedule, not two thoughts.
    if (STARTS_WITH_DAY.test(right)) continue;
    out.push(left);
    from = match.index + match[0].length;
    const label = labelled ? explicitKind(right)?.kind : undefined;
    // "note: a, b and c" keeps everything after the label together.
    if (label === 'note' || label === 'journal') break;
  }
  out.push(sentence.slice(from));
  return out;
}

function explicitKind(text: string): { kind: CaptureKind; rest: string } | null {
  for (const [kind, pattern] of EXPLICIT) {
    const match = pattern.exec(text);
    if (match) return { kind, rest: text.slice(match[0].length) };
  }
  const fact = REMEMBER_FACT.exec(text);
  return fact ? { kind: 'note', rest: text.slice(fact[0].length) } : null;
}

function splitThoughts(text: string): string[] {
  const out: string[] = [];
  // Someone who labels a block "note:" or "journal:" means all of it.
  const whole = explicitKind(text);
  if (whole && (whole.kind === 'note' || whole.kind === 'journal')) return [text];
  for (const rawLine of text.split(/\n+/)) {
    const line = rawLine.replace(BULLET, '').trim();
    if (!line) continue;
    const labelled = explicitKind(line);
    if (labelled && (labelled.kind === 'note' || labelled.kind === 'journal')) {
      out.push(line);
      continue;
    }
    for (const sentence of splitSentences(line)) {
      if (FIRST_PERSON_REFLECTION.test(sentence) && !SPENT.test(sentence)) out.push(sentence);
      else out.push(...splitClauses(sentence));
    }
  }
  return out.map((s) => s.trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/* ------------------------------------------------------------------ */
/* Classification                                                      */
/* ------------------------------------------------------------------ */

function blank(kind: CaptureKind, sourceText: string): CaptureItem {
  return {
    kind,
    title: '',
    body: null,
    date: null,
    time: null,
    endTime: null,
    priority: 'normal',
    weekdays: [],
    amount: null,
    currency: null,
    alarm: null,
    sourceText,
    confident: true,
    notice: null,
  };
}

function stripLeadIns(text: string): string {
  let out = text.trim();
  for (let i = 0; i < 4; i++) {
    const next = out.replace(NEED_TO_PATTERN, '').replace(POLITE, '').trim();
    if (next === out || !next) break;
    out = next;
  }
  return out;
}

/** Leftover connectives once a date or amount has been lifted out of the sentence. */
function trimConnectives(text: string): string {
  let out = tidy(text);
  for (let i = 0; i < 3; i++) {
    const next = tidy(
      out.replace(/\s+(?:at|on|by|due|before|until|from|in|for|and|every|the)$/iu, '')
    );
    if (next === out) break;
    out = next;
  }
  return out;
}

function titleFrom(text: string, fallback: string): string {
  return clampTitle(sentenceCase(trimConnectives(text) || tidy(fallback) || 'Untitled'));
}

function buildNote(text: string, sourceText: string, confident: boolean): CaptureItem {
  const body = text.trim();
  const firstLine = body.split(/\n|(?<=[.!?।])\s/u)[0]!;
  const title =
    firstLine.length > 80 ? `${firstLine.slice(0, 77).replace(/\s+\S*$/, '')}…` : firstLine;
  return {
    ...blank('note', sourceText),
    title: sentenceCase(tidy(title)) || 'Quick note',
    body: sentenceCase(body),
    confident,
  };
}

function buildJournal(text: string, sourceText: string, today: string): CaptureItem {
  const yesterday = word('yesterday|last night|গতকাল').test(text);
  return {
    ...blank('journal', sourceText),
    title: 'Journal entry',
    body: sentenceCase(text.trim()),
    date: yesterday ? addCalendarDays(today, -1) : today,
  };
}

function buildExpense(
  text: string,
  sourceText: string,
  today: string,
  fallbackCurrency: string,
  allowBare: boolean
): CaptureItem | null {
  // Dates go first so "paid rent on 5 May" is not read as an amount of 5.
  const date = extractDate(text, today);
  const money = extractMoney(date.rest, allowBare);
  if (!money.value) return null;
  const label = money.rest
    .replace(word("(?:i|we)(?:'ve| have)?(?: just)?", 'giu'), ' ')
    .replace(
      word('spent|spend|paid|cost(?:s|ed)?|expense|খরচ(?: করেছি| হয়েছে| হলো)?|দিয়েছি', 'giu'),
      ' '
    )
    .replace(/^\s*(?:for|on|to|in|at|the|was|were|is)\s+/iu, '')
    .replace(/^\s*(?:for|on|to|in|at|the)\s+/iu, '');
  return {
    ...blank('expense', sourceText),
    title: titleFrom(label.replace(word('bought|purchased', 'iu'), ' '), 'Expense'),
    date: date.value && date.value <= today ? date.value : today,
    amount: money.value.amount,
    currency: money.value.currency ?? fallbackCurrency,
    confident: money.value.currency !== null || SPENT.test(text),
  };
}

function interpretThought(source: string, ctx: Required<CaptureContext>): CaptureItem {
  const today = getCalendarDateInTimezone(ctx.now, ctx.timezone);
  const labelled = explicitKind(source.replace(POLITE, ''));
  const text = labelled?.rest.trim() || source.trim();
  const forced = labelled?.rest.trim() ? labelled.kind : null;

  if (forced === 'note') return buildNote(text, source, true);
  if (forced === 'journal') return buildJournal(text, source, today);

  const needsTo = NEED_TO_PATTERN.test(text.replace(POLITE, ''));
  const body = stripLeadIns(text);
  const isAction = needsTo || STARTS_WITH_ACTION.test(body);

  if (forced === 'expense' || (!forced && !isAction)) {
    const expense = buildExpense(
      text,
      source,
      today,
      ctx.defaultCurrency,
      forced === 'expense' || SPENT.test(text)
    );
    if (expense) return expense;
  }

  const looksReflective =
    !forced && !needsTo && (FIRST_PERSON_REFLECTION.test(text) || FEELING_BN.test(text));
  if (looksReflective) return buildJournal(text, source, today);

  const repeat = extractRepeat(body);
  if (forced === 'routine' || (repeat.value && forced !== 'task' && forced !== 'event')) {
    const time = extractTime(repeat.rest);
    const part = time.value ? { value: null, rest: time.rest } : extractDayPart(time.rest);
    return {
      ...blank('routine', source),
      title: titleFrom(part.rest, body),
      time: time.value?.start ?? part.value,
      weekdays: repeat.value ?? [],
      confident: repeat.value !== null,
    };
  }

  const priority = extractPriority(body);
  // Clock ranges before dates: "5-6 pm" must not be mistaken for a day of the month.
  const time = extractTime(priority.rest);
  const date = extractDate(time.rest, today);
  const unsupportedRepeat = REPEAT_UNSUPPORTED.exec(body);
  const notice = unsupportedRepeat
    ? `“${unsupportedRepeat[0]}” can’t repeat automatically yet, so this was saved once.`
    : null;

  const eventLike =
    forced === 'event' ||
    (!forced &&
      Boolean(date.value || time.value) &&
      (STARTS_WITH_MEET.test(body) ||
        (!STARTS_WITH_ACTION.test(body) && HAS_EVENT_NOUN.test(body))));

  // A clock time with no day means the next time that hour comes round.
  let when = date.value;
  if (!when && time.value) {
    const clock = new Intl.DateTimeFormat('en-GB', {
      timeZone: ctx.timezone,
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(ctx.now);
    when = time.value.start > clock ? today : addCalendarDays(today, 1);
  }

  if (eventLike) {
    const part = time.value ? { value: null, rest: date.rest } : extractDayPart(date.rest);
    const title = part.rest.replace(
      /^\s*(?:i|we)?(?:'ve| have|'ve got| got| there'?s)\s+(?:an?\s+)?/iu,
      ''
    );
    return {
      ...blank('event', source),
      title: titleFrom(title, body),
      date: when ?? today,
      time: time.value?.start ?? part.value,
      endTime: time.value?.end ?? null,
      confident: when !== null,
      notice,
    };
  }

  if (forced === 'task' || isAction || when) {
    return {
      ...blank('task', source),
      title: titleFrom(date.rest, body),
      date: when,
      time: time.value?.start ?? null,
      priority: priority.value,
      confident: forced === 'task' || isAction,
      notice,
    };
  }

  return buildNote(source, source, FACT.test(source) || source.length > 60);
}

const DEFAULT_REMINDER_TIME = '09:00';
const canRing = (item: CaptureItem) =>
  item.kind === 'task' || item.kind === 'event' || item.kind === 'routine';

function toTask(item: CaptureItem): CaptureItem {
  return { ...blank('task', item.sourceText), title: titleFrom(item.title, 'Reminder') };
}

function withAlarm(
  item: CaptureItem,
  spoken: SpokenAlarm,
  ownsTime: boolean,
  ctx: Required<CaptureContext>
): CaptureItem {
  const today = getCalendarDateInTimezone(ctx.now, ctx.timezone);
  const context = {
    now: ctx.now,
    timezone: ctx.timezone,
    dayOf: (text: string) => (text === 'tonight' ? today : extractDate(text, today).value),
  };
  if (item.kind === 'routine') {
    // Any day works here: a routine rings on each of its days, so only the clock matters.
    const ring = resolveAlarm(
      spoken,
      { date: addCalendarDays(today, 2), time: item.time },
      context
    );
    if (!ring) return { ...item, notice: 'Give it a time and I can set an alarm before it.' };
    return { ...item, time: item.time ?? ring.time, alarm: { date: null, time: ring.time } };
  }
  const alarm = resolveAlarm(spoken, item, context);
  if (!alarm) return { ...item, notice: 'Give it a time and I can set an alarm before it.' };
  if (
    alarm.date < today ||
    (alarm.date === today && alarm.time <= localClock(ctx.now, ctx.timezone))
  )
    return { ...item, notice: 'That alarm time has already passed, so no alarm was set.' };
  if (ownsTime && !item.time) return { ...item, date: alarm.date, time: alarm.time, alarm };
  if (!item.time && item.date && item.date !== alarm.date)
    return { ...item, notice: 'Give it a time to have an alarm on a different day.' };
  return { ...item, date: item.date ?? alarm.date, alarm };
}

/** Reads one thought, or returns only an alarm when that is all it holds. */
function interpretWithAlarm(
  written: string,
  ctx: Required<CaptureContext>
): CaptureItem | { alarmOnly: SpokenAlarm; sourceText: string } {
  const read = interpretCorrected(fixKeywordSpelling(written), ctx);
  // Notes and journals keep every word as it was written.
  if ('kind' in read && (read.kind === 'note' || read.kind === 'journal'))
    return interpretThought(written, ctx);
  return { ...read, sourceText: written };
}

function interpretCorrected(
  source: string,
  ctx: Required<CaptureContext>
): CaptureItem | { alarmOnly: SpokenAlarm; sourceText: string } {
  const labelled = explicitKind(source.replace(POLITE, ''))?.kind;
  if (labelled === 'note' || labelled === 'journal' || labelled === 'expense')
    return interpretThought(source, ctx);

  const spoken = extractAlarm(source);
  if (spoken) {
    const rest = spoken.rest.replace(POLITE, '').trim();
    if (!/\p{L}{2}/u.test(rest)) return { alarmOnly: spoken.alarm, sourceText: source };
    const read = { ...interpretThought(rest, ctx), sourceText: source };
    if (read.kind === 'expense') return read;
    return withAlarm(canRing(read) ? read : toTask(read), spoken.alarm, spoken.ownsTime, ctx);
  }
  if (!wantsAlarm(source)) return interpretThought(source, ctx);

  // "remind me to pay rent tomorrow": asked for, but without saying when to ring.
  const said = stripAlarmLead(source).trim() || source;
  const read = { ...interpretThought(said, ctx), sourceText: source };
  if (read.kind === 'expense') return read;
  const base = canRing(read) ? read : toTask(read);
  const item = {
    ...base,
    title: titleFrom(base.title.replace(/^(?:to|that|about)\s+/iu, ''), base.title),
  };
  if (item.kind === 'routine')
    return item.time ? { ...item, alarm: { date: null, time: item.time } } : item;
  if (!item.date) return item;
  const today = getCalendarDateInTimezone(ctx.now, ctx.timezone);
  const time = item.time ?? DEFAULT_REMINDER_TIME;
  const isPast =
    item.date < today || (item.date === today && time <= localClock(ctx.now, ctx.timezone));
  return isPast ? item : { ...item, alarm: { date: item.date, time } };
}

/** An alarm said on its own belongs to the thing just before it, or stands alone. */
function interpretThoughts(thoughts: string[], ctx: Required<CaptureContext>): CaptureItem[] {
  const items: CaptureItem[] = [];
  for (const thought of thoughts) {
    const read = interpretWithAlarm(thought, ctx);
    if (!('alarmOnly' in read)) {
      items.push(read);
      continue;
    }
    const previous = items.at(-1);
    if (previous && canRing(previous) && !previous.alarm) {
      items[items.length - 1] = {
        ...withAlarm(previous, read.alarmOnly, false, ctx),
        sourceText: `${previous.sourceText}, ${read.sourceText}`,
      };
    } else {
      const title = /wake/i.test(read.sourceText) ? 'Wake up' : 'Alarm';
      items.push(
        withAlarm({ ...blank('task', read.sourceText), title }, read.alarmOnly, true, ctx)
      );
    }
  }
  return items;
}

/** Neighbouring reflections are one diary entry, not one per sentence. */
function mergeJournal(items: CaptureItem[]): CaptureItem[] {
  const out: CaptureItem[] = [];
  for (const item of items) {
    const previous = out[out.length - 1];
    if (previous?.kind === 'journal' && item.kind === 'journal' && previous.date === item.date) {
      previous.body = `${previous.body}\n\n${item.body}`;
      previous.sourceText = `${previous.sourceText} ${item.sourceText}`;
    } else {
      out.push({ ...item });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Questions                                                           */
/* ------------------------------------------------------------------ */

const QUESTION_START =
  /^(?:what(?:'s| is| are| do| did| was)?|when|where|which|who|how much|how many|show(?: me)?|find|search(?: for)?|look up|list|do i|did i|have i|am i|is there|any(?:thing)?|tell me)\b/iu;
const AGENDA = word(
  'agenda|schedule[d]?|calendar|plans?|planned|tasks?|to-?dos?|due|happening|events?|meetings?|appointments?|busy|free|have|on|do|my day|my week|up'
);
const SPENDING = word('spen[dt]|spending|expenses?|cost|paid');
const SEARCH_NOISE = word(
  "what(?:'s| is| are| was)?|when|where|which|who|how|show|find|search|look|up|list|tell|me|my|the|a|an|did|do|i|is|are|was|have|has|any|about|for|of|on|in|to|put|write|wrote|say|said|note|notes|please|saved?|s",
  'giu'
);

function questionRange(text: string, today: string) {
  const monthStart = `${today.slice(0, 8)}01`;
  const weekStart = addCalendarDays(today, 1 - isoWeekday(today));
  if (word('last month').test(text)) {
    const start = shiftMonth(today, -1);
    return { startDate: start, endDate: monthEnd(start), label: 'last month', explicit: true };
  }
  if (word('this month|month').test(text))
    return { startDate: monthStart, endDate: monthEnd(today), label: 'this month', explicit: true };
  if (word('last week').test(text))
    return {
      startDate: addCalendarDays(weekStart, -7),
      endDate: addCalendarDays(weekStart, -1),
      label: 'last week',
      explicit: true,
    };
  if (word('next week').test(text))
    return {
      startDate: addCalendarDays(weekStart, 7),
      endDate: addCalendarDays(weekStart, 13),
      label: 'next week',
      explicit: true,
    };
  if (word('this week|week|upcoming|coming up').test(text))
    return {
      startDate: today,
      endDate: addCalendarDays(today, 7),
      label: 'the next 7 days',
      explicit: true,
    };
  const day = extractDate(text, today).value;
  if (day) {
    const label =
      day === today
        ? 'today'
        : day === addCalendarDays(today, 1)
          ? 'tomorrow'
          : day === addCalendarDays(today, -1)
            ? 'yesterday'
            : day;
    return { startDate: day, endDate: day, label, explicit: true };
  }
  return { startDate: today, endDate: today, label: 'today', explicit: false };
}

function interpretQuestion(text: string, today: string): CaptureQuestion | null {
  const single = !/\n/.test(text) && text.length <= 300;
  const asks = QUESTION_START.test(text.replace(POLITE, '')) || /[?？]\s*$/.test(text);
  if (!single || !asks || NEED_TO_PATTERN.test(text)) return null;
  // "find a plumber tomorrow" is something to do, not something to look up.
  if (/^find\s+(?:an?|some)\s/iu.test(text) && !/\?\s*$/.test(text)) return null;

  const range = questionRange(text, today);
  const bounds = { startDate: range.startDate, endDate: range.endDate, label: range.label };
  if (SPENDING.test(text)) {
    return range.explicit
      ? { type: 'spending', ...bounds }
      : {
          type: 'spending',
          startDate: `${today.slice(0, 8)}01`,
          endDate: monthEnd(today),
          label: 'this month',
        };
  }
  const terms = text
    .replace(/[?？!.,]/g, ' ')
    .replace(SEARCH_NOISE, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    AGENDA.test(text) &&
    (range.explicit || !terms || word('agenda|schedule|calendar|tasks?|to-?dos?|due').test(text))
  ) {
    return { type: 'agenda', ...bounds };
  }
  return terms ? { type: 'search', query: terms.slice(0, 120) } : { type: 'agenda', ...bounds };
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export function interpretCapture(rawText: string, context: CaptureContext): CaptureInterpretation {
  const text = normalizeInput(rawText.slice(0, CAPTURE_MAX_CHARS));
  if (!text || !/[\p{L}\p{N}]/u.test(text)) return { intent: 'empty' };

  const timezone = isValidIanaTimezone(context.timezone) ? context.timezone : 'UTC';
  const ctx: Required<CaptureContext> = {
    now: context.now,
    timezone,
    defaultCurrency: context.defaultCurrency ?? defaultCurrencyForTimezone(timezone),
  };
  const question = interpretQuestion(
    fixKeywordSpelling(text),
    getCalendarDateInTimezone(ctx.now, timezone)
  );
  if (question) return { intent: 'question', question };

  const thoughts = splitThoughts(text);
  const kept = thoughts.slice(0, CAPTURE_MAX_ITEMS);
  const items = mergeJournal(interpretThoughts(kept, ctx));
  const truncated = thoughts.length > kept.length || rawText.length > CAPTURE_MAX_CHARS;
  if (thoughts.length > kept.length) {
    // Over the limit, the remainder is kept verbatim instead of being dropped.
    const remainder = thoughts.slice(CAPTURE_MAX_ITEMS).join('\n');
    items.push({ ...buildNote(remainder, remainder, false), title: 'More from your message' });
  }
  return { intent: 'file', items, truncated };
}

/** Re-files one item somewhere else, re-reading its original words for that destination. */
export function changeCaptureKind(
  item: CaptureItem,
  kind: CaptureKind,
  context: CaptureContext
): CaptureItem {
  if (item.kind === kind) return item;
  const timezone = isValidIanaTimezone(context.timezone) ? context.timezone : 'UTC';
  const today = getCalendarDateInTimezone(context.now, timezone);
  const text = item.sourceText;
  const shared = { ...item, kind, confident: true, notice: null };
  // A routine's alarm has no date, so it cannot carry over to something that happens once.
  const datedAlarm = { alarm: item.alarm?.date ? item.alarm : null };
  switch (kind) {
    case 'note':
      return buildNote(explicitKind(text)?.rest.trim() || text, text, true);
    case 'journal':
      return buildJournal(explicitKind(text)?.rest.trim() || text, text, today);
    case 'expense': {
      const currency = context.defaultCurrency ?? defaultCurrencyForTimezone(timezone);
      return (
        buildExpense(text, text, today, currency, true) ?? {
          ...blank('expense', text),
          title: item.title,
          date: today,
          currency,
          confident: false,
          notice: 'Add an amount before saving this expense.',
        }
      );
    }
    case 'event':
      return {
        ...shared,
        ...datedAlarm,
        body: null,
        date: item.date ?? today,
        amount: null,
        currency: null,
      };
    case 'routine':
      return {
        ...shared,
        body: null,
        date: null,
        endTime: null,
        alarm: item.alarm && item.time ? { date: null, time: item.alarm.time } : null,
        weekdays: extractRepeat(text).value ?? [],
        amount: null,
        currency: null,
      };
    case 'task':
      return {
        ...shared,
        ...datedAlarm,
        body: null,
        endTime: null,
        weekdays: [],
        amount: null,
        currency: null,
      };
  }
}
