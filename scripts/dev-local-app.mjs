/**
 * One-command local Daynori: synthetic sign-in + real API on the configured local
 * PostgreSQL + the actual Next.js app. For development and visual checks only; the
 * identity server here is a fixture, never evidence about a hosted provider.
 *
 *   node --env-file=.env scripts/dev-local-app.mjs [--production] [--database-files] [--sample]
 *
 * `--sample` (what `pnpm local:start` uses) fills the first account with a made-up day.
 *
 * `--open-signup` signs new accounts in at once, like a server that sends no confirmation email.
 *
 * Accounts are written to the ignored artifacts/local/dev-app/accounts.json.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { generateKeyPair, exportJWK, SignJWT } from 'jose';
import { buildServer } from '../apps/api/dist/server.js';
import {
  MemoryStorageProvider,
  setDefaultStorageProvider,
} from '../apps/api/dist/modules/files/storageAdapter.js';
import { createConfiguredStorageProvider } from '../apps/api/dist/modules/files/supabaseProvider.js';
import { getDefaultRuntimePool } from '../apps/api/dist/db/index.js';
import {
  PolicyMalwareScanner,
  setDefaultMalwareScanner,
} from '../apps/api/dist/modules/files/scanner.js';
import { createApiClient } from '../packages/api-client/dist/index.js';
import { addSampleDay } from './sample-day.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const local = path.join(root, 'artifacts/local/dev-app');
const authPort = Number(process.env.DAYNORI_DEV_AUTH_PORT || 54399);
const apiPort = Number(process.env.DAYNORI_DEV_API_PORT || 3101);
const webPort = Number(process.env.DAYNORI_DEV_WEB_PORT || 3110);
const authUrl = `http://127.0.0.1:${authPort}`;
const issuer = `${authUrl}/auth/v1`;

if (
  process.env.NODE_ENV === 'production' ||
  !/^(127\.0\.0\.1|localhost)$/.test(process.env.DB_HOST ?? '')
) {
  throw new Error('dev-local-app only runs against a loopback development database.');
}
fs.mkdirSync(local, { recursive: true });

const kid = 'dev-local-app';
const pair = await generateKeyPair('RS256');
const publicKey = { ...(await exportJWK(pair.publicKey)), kid, alg: 'RS256', use: 'sig' };
const sessions = new Map();
const accounts = ['primary', 'second'].map((label) => ({
  id: crypto.randomUUID(),
  email: `dev-${label}-${Date.now()}@example.test`,
  password: crypto.randomBytes(18).toString('hex'),
}));

async function issueSession(account) {
  const access_token = await new SignJWT({
    role: 'authenticated',
    email: account.email,
    aal: 'aal1',
    session_id: crypto.randomUUID(),
  })
    .setProtectedHeader({ alg: 'RS256', kid })
    .setSubject(account.id)
    .setIssuer(issuer)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(pair.privateKey);
  const refresh_token = crypto.randomBytes(32).toString('hex');
  const value = {
    access_token,
    refresh_token,
    token_type: 'bearer',
    expires_in: 28800,
    user: {
      id: account.id,
      email: account.email,
      user_metadata: { display_name: 'Local tester' },
    },
  };
  sessions.set(access_token, { account, value });
  sessions.set(refresh_token, { account, value });
  return value;
}

// No email leaves this computer: the link an email would hold is printed here instead.
const emailLinks = new Map();
function sendLink(account, page, type) {
  const hash = crypto.randomBytes(28).toString('hex');
  emailLinks.set(hash, { account, type });
  console.log(`Email to ${account.email}: http://localhost:${webPort}/${page}?token_hash=${hash}`);
}

const auth = http.createServer(async (req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8192) return reply(413, {});
  }
  let input;
  try {
    input = raw ? JSON.parse(raw) : {};
  } catch {
    return reply(400, { error: 'invalid json' });
  }
  const url = new URL(req.url, issuer);
  if (url.pathname.endsWith('/jwks.json')) return reply(200, { keys: [publicKey] });
  if (url.pathname.endsWith('/token')) {
    const account =
      url.searchParams.get('grant_type') === 'refresh_token'
        ? sessions.get(input.refresh_token)?.account
        : accounts.find((a) => a.email === input.email && a.password === input.password);
    if (account?.unconfirmed) return reply(400, { error_description: 'Email not confirmed' });
    if (!account) return reply(400, { error_description: 'Invalid synthetic account' });
    return reply(200, await issueSession(account));
  }
  if (url.pathname.endsWith('/signup') && input.email && input.password) {
    let account = accounts.find((a) => a.email === input.email);
    if (process.argv.includes('--open-signup')) {
      if (account) return reply(422, { msg: 'User already registered' });
      account = { id: crypto.randomUUID(), ...input };
      accounts.push(account);
      return reply(200, await issueSession(account));
    }
    if (!account) {
      account = { id: crypto.randomUUID(), ...input, unconfirmed: true };
      accounts.push(account);
    }
    if (account.unconfirmed) sendLink(account, 'confirm-email', 'email');
    return reply(200, { id: account.id });
  }
  if (url.pathname.endsWith('/recover')) {
    const account = accounts.find((a) => a.email === input.email);
    if (account) sendLink(account, 'reset-password', 'recovery');
    return reply(200, {});
  }
  if (url.pathname.endsWith('/verify')) {
    const link = emailLinks.get(input.token_hash);
    if (link?.type !== input.type) return reply(403, { error_code: 'otp_expired' });
    emailLinks.delete(input.token_hash);
    delete link.account.unconfirmed;
    return reply(200, await issueSession(link.account));
  }
  const token = req.headers.authorization?.replace(/^Bearer /i, '');
  if (url.pathname.endsWith('/user') && req.method === 'PUT' && sessions.has(token)) {
    sessions.get(token).account.password = input.password;
    return reply(200, {});
  }
  if (url.pathname.endsWith('/user') && sessions.has(token)) {
    return reply(200, sessions.get(token).value.user);
  }
  if (url.pathname.endsWith('/logout')) {
    sessions.delete(token);
    return reply(200, {});
  }
  return reply(401, { error: 'unauthorized' });
});
await new Promise((resolve, reject) => {
  auth.once('error', reject);
  auth.listen(authPort, '127.0.0.1', resolve);
});

// Uploads live only in memory unless asked for the hosted preview's database storage.
const databaseFiles = process.argv.includes('--database-files')
  ? createConfiguredStorageProvider(getDefaultRuntimePool(), {
      DAYNORI_FILE_STORAGE: 'database',
      // Signed links must name an HTTPS origin; the web app rewrites them to its own address.
      DAYNORI_API_ORIGIN: 'https://api.localhost.test',
      REAUTH_SIGNING_SECRET: crypto.randomBytes(32).toString('hex'),
    })
  : undefined;
await databaseFiles?.prepare();
setDefaultStorageProvider(
  databaseFiles ?? new MemoryStorageProvider(`http://127.0.0.1:${apiPort}`)
);
setDefaultMalwareScanner(new PolicyMalwareScanner());

const api = buildServer({
  enableExpenses: true,
  jwtConfig: { issuer, audience: 'authenticated', localJwks: { keys: [publicKey] } },
  rateLimitOptions: { maxRequests: 10000, windowMs: 60_000 },
});
await api.listen({ host: '127.0.0.1', port: apiPort });

const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
for (const account of accounts) {
  const issued = await issueSession(account);
  const client = createApiClient({
    baseUrl: `http://127.0.0.1:${apiPort}`,
    token: issued.access_token,
  });
  const provision = await client.provisionPersonalWorkspace({
    displayName: 'Local tester',
    timeZone,
  });
  account.workspaceId = provision.data.workspace.id;
  const prefs = await client.getUserPreferences();
  await client.updateUserPreferences({
    expectedRevision: prefs.data.revision,
    preferences: {
      onboarding: {
        version: 1,
        step: 'completed',
        completed: false,
        skipped: true,
        skippedAt: new Date().toISOString(),
        selectedInterests: [],
        createdSampleItemIds: [],
      },
    },
  });
}
fs.writeFileSync(
  path.join(local, 'accounts.json'),
  JSON.stringify({ accounts, webPort, apiPort, authPort })
);
if (process.argv.includes('--sample')) {
  const apiUrl = `http://127.0.0.1:${apiPort}`;
  const { access_token: token } = await issueSession(accounts[0]);
  await addSampleDay({
    client: createApiClient({ baseUrl: apiUrl, token }),
    workspaceId: accounts[0].workspaceId,
    apiUrl,
    timeZone,
  });
}

const next = spawn(
  process.execPath,
  [
    path.join(root, 'apps/web/node_modules/next/dist/bin/next'),
    process.argv.includes('--production') ? 'start' : 'dev',
    '-p',
    String(webPort),
    // Without this, other devices on the same network could open the app.
    '-H',
    'localhost',
  ],
  {
    cwd: path.join(root, 'apps/web'),
    env: {
      ...process.env,
      SUPABASE_AUTH_URL: authUrl,
      DAYNORI_API_URL: `http://127.0.0.1:${apiPort}`,
      NEXT_PUBLIC_API_URL: `http://127.0.0.1:${apiPort}`,
      SUPABASE_JWKS_URL: `${issuer}/.well-known/jwks.json`,
      SUPABASE_JWT_ISSUER: issuer,
    },
    stdio: 'inherit',
    windowsHide: true,
  }
);
console.log(`Local Daynori starting on http://localhost:${webPort}`);
if (process.argv.includes('--sample')) {
  // Made up on every start and only valid on this computer, so it is safe to show.
  console.log(`Sign in with  ${accounts[0].email}\nPassword      ${accounts[0].password}`);
}

async function close() {
  next.kill();
  auth.close();
  await api.close();
  process.exit(0);
}
process.on('SIGINT', close);
process.on('SIGTERM', close);
next.on('exit', () => void close());
