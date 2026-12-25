import { expect, it } from 'vitest';
import { FOLDER_ICON_CHOICES, FOLDER_TEMPLATES, QUICK_GUIDE } from '@daynori/domain';
import { iconPaths, tones } from '@daynori/design-tokens';

it('folder starters only use icons and colours the apps can draw', () => {
  for (const icon of [...FOLDER_ICON_CHOICES, ...FOLDER_TEMPLATES.map((t) => t.icon)])
    expect(Object.keys(iconPaths)).toContain(icon);
  for (const template of FOLDER_TEMPLATES) expect(Object.keys(tones)).toContain(template.color);
});

it('the quick guide only uses icons the apps can draw', () => {
  for (const step of QUICK_GUIDE)
    for (const example of step.examples) expect(Object.keys(iconPaths)).toContain(example.icon);
});
