import React from 'react';
import { describe, expect, it } from 'vitest';
import { colors } from '@daynori/design-tokens';
import { Icon, IconInk, MobileButton } from '@daynori/ui-mobile';
import { create } from './test-render.js';

describe('icon colour', () => {
  it('follows the theme, then the button, then an explicit colour', () => {
    const { text, action } = colors.dark;
    const tree = JSON.stringify(
      create(
        React.createElement(
          IconInk.Provider,
          { value: text.primary },
          React.createElement(Icon, { name: 'x' }),
          React.createElement(
            MobileButton,
            { themeMode: 'dark', accessibilityLabel: 'Done' },
            React.createElement(Icon, { name: 'check' })
          ),
          React.createElement(Icon, { name: 'trash', color: '#abcdef' })
        )
      ).toJSON()
    );
    const tints = [...tree.matchAll(/"tintColor":"([^"]+)"/g)].map((match) => match[1]);
    expect(tints).toEqual([text.primary, action.label, '#abcdef']);
  });
});
