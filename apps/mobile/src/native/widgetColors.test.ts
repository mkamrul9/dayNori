import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { colors, type ThemeMode } from '@daynori/design-tokens';

const res = path.resolve(import.meta.dirname, '../../modules/daynori-device/android/src/main/res');

describe('home-screen widget colours', () => {
  it.each([
    ['light', 'values'],
    ['dark', 'values-night'],
  ] as Array<[ThemeMode, string]>)('match the app in %s', (mode, folder) => {
    const xml = readFileSync(path.join(res, folder, 'daynori_widget.xml'), 'utf8');
    const color = (name: string) =>
      new RegExp(`name="daynori_widget_${name}">(#[0-9A-F]{6})<`).exec(xml)?.[1];
    const palette = colors[mode];
    expect(color('surface')).toBe(palette.surface);
    expect(color('text')).toBe(palette.text.primary);
    expect(color('text_secondary')).toBe(palette.text.secondary);
    expect(color('action')).toBe(palette.action.primary);
    expect(color('action_label')).toBe(palette.action.label);
  });
});
