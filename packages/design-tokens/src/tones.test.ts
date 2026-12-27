import { expect, it } from 'vitest';
import { getContrastRatio, toneOf, tones, TONE_NAMES } from './index.js';

it.each(TONE_NAMES)('%s keeps its label readable on its own tint in both themes', (name) => {
  for (const mode of ['light', 'dark'] as const) {
    const tone = tones[name][mode];
    expect(getContrastRatio(tone.ink, tone.soft)).toBeGreaterThanOrEqual(4.5);
  }
});

it('falls back for a colour it does not know, including inherited property names', () => {
  expect(toneOf('green')).toBe('green');
  expect(toneOf('#ff0000')).toBe('blue');
  expect(toneOf('constructor', 'slate')).toBe('slate');
  expect(toneOf(null)).toBe('blue');
});
