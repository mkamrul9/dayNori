import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Pool, PoolClient } from 'pg';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { JwtVerifier } from '../../apps/api/src/auth/jwt.js';
import { createAdminPool, createRuntimePool } from '../../apps/api/src/db/index.js';
import { SafeLogger } from '../../apps/api/src/plugins/logger.js';
import { buildServer } from '../../apps/api/src/server.js';

const admin = createAdminPool();
const runtime = createRuntimePool();
const userId = crypto.randomUUID();
const workspaceId = crypto.randomUUID();
let failCommit = false;
let token = '';
let app: ReturnType<typeof buildServer>;

/** The real pool, except that saving can be made to fail at the very last step. */
const pool = new Proxy(runtime, {
  get(target, key) {
    if (key !== 'connect') {
      const value: unknown = Reflect.get(target, key);
      return typeof value === 'function' ? value.bind(target) : value;
    }
    return async (): Promise<PoolClient> => {
      const client = await target.connect();
      return new Proxy(client, {
        get(inner, name) {
          const value: unknown = Reflect.get(inner, name);
          if (name !== 'query' || typeof value !== 'function')
            return typeof value === 'function' ? value.bind(inner) : value;
          return (sql: unknown, ...rest: unknown[]) =>
            failCommit && sql === 'COMMIT;'
              ? Promise.reject(new Error('synthetic commit failure'))
              : value.call(inner, sql, ...rest);
        },
      });
    };
  },
}) as Pool;

beforeAll(async () => {
  const keys = await generateKeyPair('RS256');
  const issuer = 'https://issuer.example.test';
  const jwk = { ...(await exportJWK(keys.publicKey)), kid: 'k', alg: 'RS256', use: 'sig' };
  token = await new SignJWT({ role: 'authenticated', session_id: crypto.randomUUID() })
    .setProtectedHeader({ alg: 'RS256', kid: 'k' })
    .setSubject(userId)
    .setIssuer(issuer)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(keys.privateKey);
  await admin.query("INSERT INTO app.profiles (id, display_name) VALUES ($1, 'Synthetic')", [
    userId,
  ]);
  await admin.query(
    "INSERT INTO app.workspaces (id, name, kind, owner_id) VALUES ($1, 'Synthetic', 'personal', $2)",
    [workspaceId, userId]
  );
  await admin.query(
    "INSERT INTO app.workspace_memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner')",
    [workspaceId, userId]
  );
  app = buildServer({
    runtimePool: pool,
    jwtVerifier: new JwtVerifier({
      issuer,
      audience: 'authenticated',
      localJwks: { keys: [jwk] },
      allowedAlgorithms: ['RS256'],
    }),
    logger: new SafeLogger(() => {}),
  });
  await app.ready();
});
afterAll(async () => {
  await app.close();
  await runtime.end();
  await admin.end();
});

const create = (kind: 'notes' | 'tasks') =>
  app.inject({
    method: 'POST',
    url: `/v1/workspaces/${workspaceId}/${kind}`,
    headers: { authorization: `Bearer ${token}` },
    payload: { title: 'Synthetic' },
  });

it.each(['notes', 'tasks'] as const)(
  'never says %s were saved when the save failed',
  async (kind) => {
    failCommit = true;
    try {
      expect((await create(kind)).statusCode).toBeGreaterThanOrEqual(500);
    } finally {
      failCommit = false;
    }
    const saved = await create(kind);
    expect(saved.statusCode).toBe(201);
    expect(saved.json().data.title).toBe('Synthetic');
  }
);

it('keeps every route from replying inside its transaction', () => {
  const routes = path.resolve(import.meta.dirname, '../../apps/api/src/routes/v1');
  for (const name of fs.readdirSync(routes).filter((file) => file.endsWith('.ts'))) {
    const source = fs.readFileSync(path.join(routes, name), 'utf8');
    // The callback ends where its opening line's indentation closes again.
    const callbacks = source.matchAll(
      /^( *)(?:return|await|const .* =) .*\bwith(?:Tenant|User|Operator)Context\([\s\S]*?^\1\}?\);/gm
    );
    for (const [body] of callbacks) expect(body, name).not.toMatch(/reply[\s\S]{0,60}?\.send\(/);
  }
});
