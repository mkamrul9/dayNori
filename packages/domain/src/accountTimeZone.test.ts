import { describe, expect, it } from 'vitest';
import { accountTimeZone } from './invariants.js';

describe('accountTimeZone', () => {
  it('shows device time until the account has a zone of its own', () => {
    expect(accountTimeZone('UTC', 'Asia/Dhaka')).toBe('Asia/Dhaka');
    expect(accountTimeZone(undefined, 'Asia/Dhaka')).toBe('Asia/Dhaka');
    expect(accountTimeZone('Europe/London', 'Asia/Dhaka')).toBe('Europe/London');
    expect(accountTimeZone('Etc/UTC', 'Asia/Dhaka')).toBe('Etc/UTC');
  });
});
