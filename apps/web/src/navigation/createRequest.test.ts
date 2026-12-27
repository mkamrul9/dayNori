import fs from 'node:fs';
import path from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { CREATE_PAGES, requestCreate, takeCreateRequest } from './createRequest';

afterEach(() => vi.unstubAllGlobals());

it('hands a request to the matching page once', () => {
  vi.stubGlobal('window', { dispatchEvent: () => true });
  requestCreate('routine');
  expect(takeCreateRequest('task')).toBe(false);
  expect(takeCreateRequest('routine')).toBe(true);
  expect(takeCreateRequest('routine')).toBe(false);
});

it('forgets a request nobody answered', () => {
  vi.stubGlobal('window', { dispatchEvent: () => true });
  const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
  requestCreate('note');
  now.mockReturnValue(60_000);
  expect(takeCreateRequest('note')).toBe(false);
  now.mockRestore();
});

it('has a page that answers every kind', () => {
  const app = path.resolve(__dirname, '..');
  for (const [kind, page] of Object.entries(CREATE_PAGES)) {
    const file = page === '/today' ? 'components/TodayView.tsx' : `app${page}/page.tsx`;
    expect(fs.readFileSync(path.join(app, file), 'utf8'), kind).toMatch(
      new RegExp(`useCreateRequest\\(\\s*'${kind}'`)
    );
  }
});
