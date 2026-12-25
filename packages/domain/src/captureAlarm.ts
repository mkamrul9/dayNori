import { addCalendarDays, getCalendarDateInTimezone } from './tasks.js';

/** When to ring. `date` is null for routines, which ring on every scheduled day. */
export interface CaptureAlarm {
  /** YYYY-MM-DD in the user's timezone. */
  date: string | null;
  /** HH:MM, 24-hour, in the user's timezone. */
  time: string;
}

/** An alarm as it was said, before it is matched with the thing it belongs to. */
export type SpokenAlarm =
  | { type: 'before'; minutes: number }
  | { type: 'in'; minutes: number }
  | {
      type: 'clock';
      day: string | null;
      time: string;
      /** "9:30" could be morning or evening. */ ambiguous: boolean;
    };

export interface AlarmPhrase {
  alarm: SpokenAlarm;
  /** The message without the alarm phrase. */
  rest: string;
  /** "remind me at 5 to call mom": the time belongs to the thing itself. */
  ownsTime: boolean;
}

const NOUN =
  '(?:alarm|reminder|notification|alert)s?(?:\\s+(?:alarm|reminder|notification|alert)s?)*';
const TRIGGER =
  '(?:(?:please|also|and|then|with|set|add|put|create|make|give|send|get|keep|turn on|schedule|up|me|an?|the|my)\\s+){0,6}' +
  `(?:${NOUN}|(?:remind|notify|alert|wake)\\s+me(?:\\s+up)?)`;
const DAY =
  'today|tonight|tomorrow|tmrw|tmr|(?:next\\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)';
const COUNT = '\\d{1,3}|half an|an?|one|two|three|five|ten|fifteen|twenty|thirty|forty[- ]five';
const UNIT = 'minutes?|mins?|hours?|hrs?|h|m';
const AFTER = '(?:\\s+(?:for|about|of)\\s+(?:it|that|this))?';
const EDGE = '(?![\\p{L}\\p{N}:])';

const RELATIVE = new RegExp(
  `(?<![\\p{L}\\p{N}])${TRIGGER}\\s+(?:(?:for|at|to go off|to ring)\\s+)*` +
    `(?:(in|after)\\s+(${COUNT})\\s*(${UNIT})|(${COUNT})\\s*(${UNIT})\\s*(?:before|earlier|prior|ahead|early)(?:hand)?(?:\\s+(?:it|that|then|the \\p{L}+))?)${AFTER}${EDGE}`,
  'iu'
);
const CLOCK = new RegExp(
  `(?<![\\p{L}\\p{N}])${TRIGGER}\\s+(?:(?:on|for)\\s+)?(?:(${DAY})\\s+)?((?:for|at|to go off at|to ring at|by)\\s+)?` +
    `(?:(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?(?:\\s*o'?clock)?(?:\\s+(?:in the|at)\\s+(morning|afternoon|evening|night))?|(noon|midday))` +
    `(?:\\s+(?:on\\s+)?(${DAY}))?${AFTER}${EDGE}`,
  'iu'
);
/** "remind me to …", "set an alarm for …": the person wants to be told, whenever it is. */
const WANTS_ALARM = new RegExp(
  `^(?:(?:hey|ok(?:ay)?|nori)[\\s,]+)*${TRIGGER}(?![\\p{L}\\p{N}])`,
  'iu'
);
const NOUN_LEAD = new RegExp(
  `^(?:(?:hey|ok(?:ay)?|nori)[\\s,]+)*(?:(?:please|also|and|then|set|add|put|create|make|give|send|get|keep|turn on|schedule|up|me|an?|the|my)\\s+){0,6}${NOUN}(?![\\p{L}\\p{N}])\\s*[:,-]?\\s*(?:(?:for|to|about|that|of)\\s+)?`,
  'iu'
);

const WORD_COUNTS: Record<string, number> = {
  a: 1,
  an: 1,
  one: 1,
  two: 2,
  three: 3,
  five: 5,
  ten: 10,
  fifteen: 15,
  twenty: 20,
  thirty: 30,
  'forty five': 45,
  'half an': 0.5,
};

function minutesOf(count: string, unit: string): number {
  const amount = WORD_COUNTS[count.toLowerCase().replace('-', ' ')] ?? Number(count);
  return Math.round(amount * (/^h/i.test(unit) ? 60 : 1));
}

const pad = (n: number) => String(n).padStart(2, '0');

function without(text: string, match: RegExpExecArray): string {
  return `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;])/g, '$1')
    .replace(/^[\s,.;]+|[\s,;]+$/g, '');
}

function phrase(text: string, match: RegExpExecArray, alarm: SpokenAlarm): AlarmPhrase {
  const rest = without(text, match);
  const lead = match.index === 0 || !/[\p{L}\p{N}]/u.test(text.slice(0, match.index));
  const own = lead ? /^(?:to|that|about|for)\s+/iu.exec(rest) : null;
  return { alarm, rest: own ? rest.slice(own[0].length) : rest, ownsTime: own !== null };
}

/** Cheap test first: most messages have no alarm and never reach the larger patterns. */
const MENTIONS_ALARM = /alarm|remind|notif|alert|wake/i;

export function extractAlarm(text: string): AlarmPhrase | null {
  if (!MENTIONS_ALARM.test(text)) return null;
  const relative = RELATIVE.exec(text);
  if (relative) {
    const [, isIn, inCount, inUnit, count, unit] = relative;
    const alarm: SpokenAlarm = isIn
      ? { type: 'in', minutes: minutesOf(inCount!, inUnit!) }
      : { type: 'before', minutes: minutesOf(count!, unit!) };
    return phrase(text, relative, alarm);
  }
  const clock = CLOCK.exec(text);
  if (!clock) return null;
  const [, dayBefore, preposition, hourText, minuteText, meridiem, part, noon, dayAfter] = clock;
  const day = (dayBefore ?? dayAfter ?? null)?.toLowerCase() ?? null;
  if (noon) return phrase(text, clock, { type: 'clock', day, time: '12:00', ambiguous: false });

  // "remind me 5 things" is not five o'clock.
  if (!preposition && !minuteText && !meridiem && !part) return null;
  let hour = Number(hourText);
  const minute = Number(minuteText ?? 0);
  if (hour > 23 || minute > 59) return null;
  const isMorning = /^a/i.test(meridiem ?? '') || part?.toLowerCase() === 'morning';
  const isLater = /^p/i.test(meridiem ?? '') || (part !== undefined && !isMorning);
  if ((isMorning || isLater) && hour > 12) return null;
  if (isMorning) hour %= 12;
  else if (isLater) hour = (hour % 12) + 12;
  const ambiguous = !isMorning && !isLater && hour >= 1 && hour <= 12;
  return phrase(text, clock, {
    type: 'clock',
    day,
    time: `${pad(hour)}:${pad(minute)}`,
    ambiguous,
  });
}

export function wantsAlarm(text: string): boolean {
  return MENTIONS_ALARM.test(text) && WANTS_ALARM.test(text);
}

/** Removes "set an alarm for" but leaves "remind me to", which the reader already handles. */
export function stripAlarmLead(text: string): string {
  return text.replace(NOUN_LEAD, '');
}

export function localClock(now: Date, timezone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
}

function toMinutes(time: string): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}

function fromMinutes(date: string, minutes: number): { date: string; time: string } {
  const days = Math.floor(minutes / 1440);
  const left = minutes - days * 1440;
  return {
    date: addCalendarDays(date, days),
    time: `${pad(Math.floor(left / 60))}:${pad(left % 60)}`,
  };
}

/** Whole minutes from the alarm to the start; negative when it rings afterwards. */
export function alarmLeadMinutes(
  alarm: { date: string; time: string },
  start: { date: string; time: string }
): number {
  const days = Math.round((Date.parse(start.date) - Date.parse(alarm.date)) / 86_400_000);
  return days * 1440 + toMinutes(start.time) - toMinutes(alarm.time);
}

/**
 * Works out the exact moment an alarm rings. Returns null when "before" has nothing to
 * count back from.
 */
export function resolveAlarm(
  spoken: SpokenAlarm,
  start: { date: string | null; time: string | null },
  context: { now: Date; timezone: string; dayOf: (text: string) => string | null }
): { date: string; time: string } | null {
  const today = getCalendarDateInTimezone(context.now, context.timezone);
  const clock = localClock(context.now, context.timezone);

  if (spoken.type === 'in') {
    // Rounded up, so "in 10 minutes" is never early.
    return fromMinutes(today, toMinutes(clock) + spoken.minutes + 1);
  }
  if (spoken.type === 'before') {
    if (!start.date || !start.time) return null;
    return fromMinutes(start.date, toMinutes(start.time) - spoken.minutes);
  }

  const day = spoken.day ? context.dayOf(spoken.day) : null;
  let options = [spoken.time];
  if (spoken.ambiguous) {
    const minutes = toMinutes(spoken.time);
    options = [spoken.time, fromMinutes(today, (minutes + 720) % 1440).time].sort();
  }
  if (start.date && start.time && !day) {
    // The closest reading that still rings before it starts.
    const earlier = options.filter((time) => time <= start.time!).at(-1);
    return earlier
      ? { date: start.date, time: earlier }
      : { date: addCalendarDays(start.date, -1), time: options.at(-1)! };
  }
  // On its own, "at 7" for tomorrow is a morning alarm and "tonight" is an evening one.
  const said = spoken.day === 'tonight' ? options.at(-1)! : options[0]!;
  const date = day ?? start.date;
  if (date) return { date, time: date === today && said <= clock ? options.at(-1)! : said };
  const next = options.find((time) => time > clock);
  return next
    ? { date: today, time: next }
    : { date: addCalendarDays(today, 1), time: options[0]! };
}
