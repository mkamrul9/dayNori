import { afterEach, expect, it, vi } from 'vitest';
import { ServiceCapabilitiesResponseSchema } from '@daynori/contracts';
import { buildServer } from '../../apps/api/src/server.js';
import { getDeletionDisclosure } from '../../apps/api/src/modules/lifecycle/deletionService.js';

afterEach(() => vi.unstubAllEnvs());

it('discloses pending provider erasure in the free profile', () => {
  vi.stubEnv('DAYNORI_CORE_PREVIEW', 'true');
  expect(getDeletionDisclosure()).toContain('Auth-provider cleanup remains pending');
  expect(getDeletionDisclosure()).not.toContain('within 30 days');
});

it('serves every core feature in the free profile, still behind sign-in', async () => {
  vi.stubEnv('DAYNORI_CORE_PREVIEW', 'true');
  const app = buildServer({
    jwtConfig: {
      issuer: 'https://preview.test',
      audience: 'authenticated',
      secret: 'synthetic-preview-test',
    },
  });
  try {
    for (const url of [
      '/v1/workspaces/test/files/reservations',
      '/v1/workspaces/test/reminders/rules',
      '/v1/devices',
    ])
      expect((await app.inject({ method: 'POST', url })).statusCode, url).toBe(401);
    expect((await app.inject('/v1/users/me/preferences')).statusCode).toBe(401);
  } finally {
    await app.close();
  }
});

it('tells the apps which services are connected without needing a sign-in', async () => {
  const app = buildServer({
    enableExpenses: true,
    jwtConfig: { issuer: 'https://preview.test', audience: 'authenticated', secret: 'synthetic' },
  });
  try {
    const response = await app.inject('/v1/public/capabilities');
    expect(response.statusCode).toBe(200);
    expect(ServiceCapabilitiesResponseSchema.parse(response.json()).data.expenses).toBe(true);
  } finally {
    await app.close();
  }
});
