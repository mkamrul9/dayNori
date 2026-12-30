/**
 * The zod that all Daynori schemas use. Import it from here (`import * as z from './zod.js'`), or as `z`
 * from `@daynori/contracts` in an app, instead of from 'zod'.
 *
 * Zod 4.6 counts Unicode characters in `.max()` and `.length()`, so an emoji is one character. JavaScript's
 * `length`, our domain rules and the text boxes in the apps count it as two. With zod's own count, every
 * text limit would let through up to twice the text it used to. `string()` below refuses that text.
 */
import * as zod from 'zod';

export * from 'zod';

// Zod can speed itself up by generating code with `new Function`. The website's Content-Security-Policy blocks
// that, and every visitor's browser would log the attempt as an error. This must run before any schema is made.
zod.config({ jitless: true });

type CheckParams = Parameters<typeof zod.maxLength>[1];

/** Refuses text that zod's own check accepts only because it counts an emoji as one character. */
function maxUnits(maximum: number, params: CheckParams, exact: boolean) {
  const message = typeof params === 'string' ? params : params?.message;
  return zod.check<string>((ctx) => {
    const units = ctx.value.length;
    // Above twice the maximum zod's own check has already failed, so long text is never counted here.
    if (units <= maximum || units > maximum * 2 || [...ctx.value].length > maximum) return;
    ctx.issues.push({
      code: 'too_big',
      origin: 'string',
      maximum,
      inclusive: true,
      ...(exact ? { exact } : {}),
      input: ctx.value,
      continue: true,
      ...(message === undefined ? {} : { message }),
    });
  });
}

const DaynoriString = zod.core.$constructor<zod.ZodString, zod.core.$ZodStringDef>(
  'DaynoriString',
  (inst, def) => {
    zod.ZodString.init(inst, def);
    inst.max = (maximum, params) =>
      inst.check(zod.maxLength(maximum, params), maxUnits(maximum, params, false));
    inst.length = (length, params) =>
      inst.check(zod.length(length, params), maxUnits(length, params, true));
  }
);

export function string(): zod.ZodString {
  return new DaynoriString({ type: 'string' });
}
