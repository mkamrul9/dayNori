import fs from 'node:fs';
import path from 'node:path';
import { FEATURE_DEFINITIONS } from '@daynori/domain';
import { expect, it } from 'vitest';
import { accountPlace } from './accountPlaces';

it('asks for an account on every page that keeps someone’s own things', () => {
  for (const page of ['/', '/today', '/plan', '/library', '/journal', '/files', '/expenses'])
    expect(accountPlace(page), page).not.toBeNull();
  expect(accountPlace('/plan/calendar')?.name).toBe('Calendar');
  expect(accountPlace('/files/anything')?.name).toBe('Files');
});

it('leaves public pages open', () => {
  const open = ['/privacy', '/terms', '/get', '/help', '/support', '/features', '/settings'];
  for (const page of [...open, '/confirm-email', '/reset-password'])
    expect(accountPlace(page), page).toBeNull();
  expect(accountPlace('/planets')).toBeNull();
});

it('only lists features whose page exists', () => {
  const app = path.resolve(__dirname, '../app');
  for (const feature of FEATURE_DEFINITIONS)
    expect(fs.existsSync(path.join(app, feature.webPath, 'page.tsx')), feature.id).toBe(true);
});
