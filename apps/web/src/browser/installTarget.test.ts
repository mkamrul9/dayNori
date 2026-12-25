import { expect, it } from 'vitest';
import { detectDevice } from './installTarget';

it('recognises phones, tablets and computers', () => {
  expect(detectDevice('Mozilla/5.0 (Linux; Android 15; Pixel 9)', 5)).toBe('android');
  expect(detectDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X)', 5)).toBe('apple');
  const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15';
  expect(detectDevice(mac, 5)).toBe('apple');
  expect(detectDevice(mac, 0)).toBe('computer');
});
