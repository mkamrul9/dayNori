/**
 * Prepares Daynori to run on this computer: writes .env with random local passwords, starts the
 * database (Docker, unless one already answers), brings it up to date and builds the shared code.
 * Safe to run again; an existing .env is never changed.
 *
 *   pnpm local:setup
 */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');

/** With no arguments, `command` is a whole shell line; Windows can only start pnpm that way. */
function run(command, args) {
  const options = { cwd: root, stdio: 'inherit' };
  const result = args
    ? spawnSync(command, args, options)
    : spawnSync(command, { ...options, shell: true });
  return result.status === 0;
}

function stop(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

if (!fs.existsSync(envFile)) {
  const random = () => crypto.randomBytes(18).toString('hex');
  fs.writeFileSync(
    envFile,
    fs
      .readFileSync(path.join(root, '.env.example'), 'utf8')
      .replace(/^(DB_PASSWORD|PGPASSWORD)=$/gm, (_line, name) => `${name}=${random()}`),
    { mode: 0o600 }
  );
  console.log('Wrote .env with random passwords for this computer.');
}
process.loadEnvFile(envFile);

const { PGHOST, PGDATABASE, DB_USER, DB_PASSWORD } = process.env;
if (!/^(127\.0\.0\.1|localhost)$/.test(PGHOST ?? ''))
  stop('PGHOST in .env is another computer. This script only prepares a local database.');
if (!DB_PASSWORD) stop('DB_PASSWORD in .env is empty. Fill it in, then run this again.');

async function connect() {
  const client = new pg.Client({ connectionTimeoutMillis: 3000 });
  await client.connect();
  return client;
}

let database = await connect().catch((error) => error);
if (database.code === 'ECONNREFUSED') {
  console.log('Starting the database with Docker…');
  if (!run('docker', ['compose', 'up', '--detach', '--wait', 'db']))
    stop('Docker did not start the database. Open Docker Desktop, then run this again.');
  database = await connect().catch((error) => error);
}
if (database instanceof Error)
  stop(
    `Could not open the database "${PGDATABASE}": ${database.message}\n` +
      'Another PostgreSQL may already use this port. Change PGPORT and DB_PORT in .env to a free one.'
  );

if (!run(process.execPath, ['--import', 'tsx', 'infra/supabase/migrator.ts']))
  stop('The database could not be brought up to date. The reason is above.');
// The app signs in as this limited account, never as the database owner.
await database.query(
  `ALTER ROLE ${pg.escapeIdentifier(DB_USER)} PASSWORD ${pg.escapeLiteral(DB_PASSWORD)}`
);
await database.end();

console.log('Building the shared code…');
const build = 'pnpm --filter "@daynori/api..." --filter "@daynori/web^..." build';
if (!run(build)) stop('The build failed. The reason is above.');

console.log('\nReady. Start Daynori with:  pnpm local:start');
