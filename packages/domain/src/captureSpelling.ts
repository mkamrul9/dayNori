/**
 * Fixes typing slips in the few words that decide a date or an alarm: "tomroow", "aklarm".
 * Everything else is left exactly as written, because it is the person's own text.
 */
const KNOWN: ReadonlyArray<readonly [word: string, slips: number]> = [
  ['tomorrow', 2],
  ['yesterday', 2],
  ['today', 1],
  ['tonight', 1],
  ['monday', 1],
  ['tuesday', 1],
  ['wednesday', 2],
  ['thursday', 1],
  ['friday', 1],
  ['saturday', 2],
  ['sunday', 1],
  ['morning', 1],
  ['afternoon', 2],
  ['evening', 1],
  ['meeting', 1],
  ['appointment', 2],
  ['alarm', 1],
  ['remind', 1],
  ['reminder', 1],
  ['notification', 2],
  ['minutes', 1],
  ['before', 1],
];
const CORRECT = new Set(KNOWN.map(([word]) => word));

/** Real words one slip away from a known one. */
const REAL_WORDS = new Set(
  (
    'melting meetings mourning moaning remainder reminded reminders remained remand reminds ' +
    'toady sundae sundry sundays mondays fridays tuesdays thursdays saturdays alarms alarmed ' +
    'mornings evenings minute minuted minuses minutest'
  ).split(' ')
);

/** Edits needed between two words, counting a swap of neighbours as one. */
function slipsBetween(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) => [
    i,
    ...Array<number>(b.length).fill(0),
  ]);
  for (let j = 0; j <= b.length; j++) rows[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1]![j]! + 1, rows[i]![j - 1]! + 1, rows[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        best = Math.min(best, rows[i - 2]![j - 2]! + 1);
      rows[i]![j] = best;
    }
  }
  return rows[a.length]![b.length]!;
}

export function fixKeywordSpelling(text: string): string {
  const joined = text.replace(/\b(i|we)\s+(?:ahve|hvae|haev|hav|ahev)\b/gi, '$1 have');
  return joined.replace(/(?<![\p{L}\p{N}@#/._-])[a-z]{4,14}(?![\p{L}\p{N}@/_])/giu, (written) => {
    const word = written.toLowerCase();
    if (CORRECT.has(word) || REAL_WORDS.has(word)) return written;
    for (const [known, slips] of KNOWN) {
      if (known[0] !== word[0] || Math.abs(known.length - word.length) > slips) continue;
      if (slipsBetween(word, known) <= slips) return known;
    }
    return written;
  });
}
