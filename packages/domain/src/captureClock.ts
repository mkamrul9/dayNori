/**
 * Clock wording that has to be settled before a message is read: Bangla times, "between … and …",
 * and several times or days in one breath. Callers keep the original words for notes and journals.
 */

const START = '(?<![\\p{L}\\p{M}\\p{N}])';
const END = '(?![\\p{L}\\p{M}\\p{N}])';
/** Bangla letters such as য় have two encodings; messages arrive in this one. */
const bangla = (source: string) => source.normalize('NFC');

const BANGLA_CLOCK = new RegExp(
  bangla(
    `${START}(?:(ভোর|সকাল|দুপুর|বিকাল|বিকেল|সন্ধ্যা|সন্ধ্যে|রাত)(?:ে|বেলা|বেলায়|য়|ের|র)?\\s*)?` +
      `(সাড়ে|সোয়া|পৌনে)?\\s*(\\d{1,2})(?::(\\d{2}))?\\s*(টায়|টার|টা)?${END}`
  ),
  'giu'
);
const HALF_PAST = bangla('সাড়ে');
const QUARTER_PAST = bangla('সোয়া');
const QUARTER_TO = bangla('পৌনে');
const AT_THE_HOUR = bangla('টায়');

/** "সকাল ১০টায়" becomes "at 10:00 am". Expects digits already turned into 0-9. */
function readBanglaClock(text: string): string {
  return text.replace(
    BANGLA_CLOCK,
    (
      whole: string,
      part: string | undefined,
      shift: string | undefined,
      hourText: string,
      minuteText: string | undefined,
      counter: string | undefined
    ) => {
      // "৫টা বই" is five books. Without a part of the day only "টায়" means o'clock.
      const isClock = part ? counter || minuteText || shift : counter === AT_THE_HOUR;
      let hour = Number(hourText);
      let minute = Number(minuteText ?? 0);
      if (!isClock || hour < 1 || hour > 12 || minute > 59) return whole;
      if (shift === HALF_PAST) minute = 30;
      else if (shift === QUARTER_PAST) minute = 15;
      else if (shift === QUARTER_TO) {
        minute = 45;
        hour = hour === 1 ? 12 : hour - 1;
      }
      let half: 'am' | 'pm';
      if (part === 'ভোর' || part === 'সকাল') half = hour === 12 ? 'pm' : 'am';
      else if (part === 'দুপুর') half = hour === 10 || hour === 11 ? 'am' : 'pm';
      else if (part === 'রাত') {
        // Midnight belongs to the evening it ends, as "at midnight" does in English.
        if (hour === 12 && minute === 0) return 'at midnight';
        half = hour === 12 || hour <= 4 ? 'am' : 'pm';
      } else if (part) half = 'pm';
      // The same guess as a bare "at 5" in English.
      else half = hour <= 7 || hour === 12 ? 'pm' : 'am';
      return `at ${hour}:${String(minute).padStart(2, '0')} ${half}`;
    }
  );
}

const CLOCK = '\\d{1,2}(?::\\d{2})?\\s*[ap]\\.?m\\.?|\\d{1,2}:\\d{2}|noon|midnight';
const BETWEEN = new RegExp(`${START}between\\s+(${CLOCK})\\s+and\\s+(${CLOCK})`, 'iu');

export function settleClockWords(text: string): string {
  return readBanglaClock(text).replace(BETWEEN, 'from $1 to $2');
}

const AND = '(?:\\s*,\\s*(?:and\\s+)?|\\s*&\\s*|\\s+(?:and|ও|এবং|আর)\\s+)';
const CLOCKS = new RegExp(`${START}(?:${CLOCK})(?:${AND}(?:at\\s+)?(?:${CLOCK})){1,5}${END}`, 'iu');
const DAY = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
const DAYS = new RegExp(`${START}(?:${DAY})${AND}(?:${DAY})${END}`, 'iu');

function oneEach(text: string, list: RegExp, single: RegExp): string[] {
  const match = list.exec(text);
  if (!match) return [text];
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  return [...match[0].matchAll(single)].map((found) => `${before}${found[0]}${after}`);
}

/** "at 8 am and 8 pm" is two things to do, so neither time may be dropped. */
export function onePerClock(text: string): string[] {
  return oneEach(text, CLOCKS, new RegExp(CLOCK, 'giu'));
}

/** "monday and tuesday", when it is not a weekly repeat, is one of each. */
export function onePerDay(text: string): string[] {
  return oneEach(text, DAYS, new RegExp(DAY, 'giu'));
}
