import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  Keyboard: { addListener: () => ({ remove() {} }) },
  Platform: { OS: 'android' },
  StatusBar: {},
  Dimensions: { get: () => ({ height: 800, width: 400 }) },
}));
const { remainingKeyboardPadding } = await import('./androidInsets.js');

describe('remainingKeyboardPadding', () => {
  it('adds nothing when the window already made room for the keyboard', () => {
    expect(remainingKeyboardPadding(300, 800, 500)).toBe(0);
    expect(remainingKeyboardPadding(300, 800, 480)).toBe(0);
  });
  it('adds the keyboard height when it covers the window', () => {
    expect(remainingKeyboardPadding(300, 800, 800)).toBe(300);
  });
  it('adds only the missing part when the window shrank a little', () => {
    expect(remainingKeyboardPadding(300, 800, 760)).toBe(260);
    expect(remainingKeyboardPadding(0, 800, 500)).toBe(0);
  });
});
