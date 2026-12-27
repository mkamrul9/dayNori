import crypto from 'node:crypto';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import {
  createAdminPool,
  createRuntimePool,
  withTenantContext,
} from '../../apps/api/src/db/index.js';
import { Migrator } from '../../infra/supabase/migrator.js';
import { SafeLogger } from '../../apps/api/src/plugins/logger.js';
import { buildServer } from '../../apps/api/src/server.js';
import {
  createConfiguredStorageProvider,
  DatabaseStorageProvider,
} from '../../apps/api/src/modules/files/supabaseProvider.js';
import {
  setDefaultStorageProvider,
  StorageFullError,
} from '../../apps/api/src/modules/files/storageAdapter.js';
import {
  PolicyMalwareScanner,
  setDefaultMalwareScanner,
} from '../../apps/api/src/modules/files/scanner.js';
import {
  cancelUploadReservation,
  deleteFileItem,
  finalizeFileUpload,
  getFileDownloadCapability,
  reserveFileUpload,
} from '../../apps/api/src/modules/files/service.js';

const BUCKET = 'private_assets';
const admin = createAdminPool();
const runtime = createRuntimePool();
const userId = crypto.randomUUID();
const workspaceId = crypto.randomUUID();
const bytes = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY1cAAAAASUVORK5CYII=',
  'base64'
);
const settings = {
  DAYNORI_FILE_STORAGE: 'database',
  DAYNORI_API_ORIGIN: 'https://api.example.test',
  REAUTH_SIGNING_SECRET: crypto.randomBytes(32).toString('hex'),
};
const provider = createConfiguredStorageProvider(runtime, settings)!;
const app = buildServer({
  runtimePool: runtime,
  allowUnauthenticatedStartup: true,
  logger: new SafeLogger(() => {}),
});

const tenant = <T>(fn: Parameters<typeof withTenantContext<T>>[2]) =>
  withTenantContext(runtime, { userId, workspaceId }, fn);
const reserve = (declaredBytes = bytes.length) =>
  tenant((client) =>
    reserveFileUpload(client, {
      workspaceId,
      actorId: userId,
      request: { fileName: 'synthetic.png', declaredMimeType: 'image/png', declaredBytes },
    })
  );
const pathAndQuery = (url: string) => new URL(url).pathname + new URL(url).search;
const send = (url: string, payload = bytes) =>
  app.inject({
    method: 'PUT',
    url: pathAndQuery(url),
    headers: { 'content-type': 'image/png' },
    payload,
  });
const upload = async () => {
  const reservation = await reserve();
  expect((await send(reservation.uploadUrl)).statusCode).toBe(200);
  const done = await tenant((client) =>
    finalizeFileUpload(client, {
      workspaceId,
      actorId: userId,
      reservationId: reservation.reservationId,
    })
  );
  expect(done.status).toBe('verified');
  return reservation;
};

beforeAll(async () => {
  const migrator = new Migrator();
  try {
    await migrator.migrate();
  } finally {
    await migrator.close();
  }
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
  setDefaultStorageProvider(provider);
  setDefaultMalwareScanner(new PolicyMalwareScanner());
  await provider.prepare();
  await app.ready();
});
afterAll(async () => {
  await admin.query('DELETE FROM app.file_blobs WHERE workspace_id = $1', [workspaceId]);
  await app.close();
  await provider.close();
  await runtime.end();
  await admin.end();
});

it('is chosen only by its own setting and reports itself ready', () => {
  expect(provider).toBeInstanceOf(DatabaseStorageProvider);
  expect(provider.isConfigured()).toBe(true);
  expect(
    createConfiguredStorageProvider(runtime, { ...settings, DAYNORI_FILE_STORAGE: undefined })
  ).toBeUndefined();
  // Links must never be signed with a missing or weak secret.
  expect(() =>
    createConfiguredStorageProvider(runtime, { ...settings, REAUTH_SIGNING_SECRET: 'short' })
  ).toThrow('signing secret');
});

it('adds, opens and never overwrites a file', async () => {
  const reservation = await reserve();
  expect((await send(reservation.uploadUrl, Buffer.alloc(bytes.length + 1))).statusCode).toBe(413);
  expect((await send(reservation.uploadUrl)).statusCode).toBe(200);
  expect((await send(reservation.uploadUrl)).statusCode).toBe(409);
  await expect(provider.putObject(BUCKET, reservation.objectPath, bytes)).rejects.toThrow('exists');
  await tenant((client) =>
    finalizeFileUpload(client, {
      workspaceId,
      actorId: userId,
      reservationId: reservation.reservationId,
    })
  );
  const link = await tenant((client) =>
    getFileDownloadCapability(client, workspaceId, reservation.fileId)
  );
  const opened = await app.inject({ method: 'GET', url: pathAndQuery(link.downloadUrl) });
  expect(opened.statusCode).toBe(200);
  expect(opened.rawPayload).toEqual(bytes);
  expect(opened.headers['content-type']).toContain('image/png');
});

it('keeps the bytes when a delete is undone and erases them when it is saved', async () => {
  const { fileId, objectPath } = await upload();
  await expect(
    tenant(async (client) => {
      await deleteFileItem(client, workspaceId, userId, fileId);
      throw new Error('synthetic failure');
    })
  ).rejects.toThrow('synthetic failure');
  expect(await provider.getObject(BUCKET, objectPath)).toEqual(bytes);
  await tenant((client) => deleteFileItem(client, workspaceId, userId, fileId));
  expect(await provider.getObject(BUCKET, objectPath)).toBeNull();
});

it('erases a cancelled upload and refuses its link afterwards', async () => {
  const reservation = await reserve();
  expect((await send(reservation.uploadUrl)).statusCode).toBe(200);
  await tenant((client) =>
    cancelUploadReservation(client, workspaceId, userId, reservation.reservationId)
  );
  expect(await provider.headObject(BUCKET, reservation.objectPath)).toBeNull();
  expect((await send(reservation.uploadUrl)).statusCode).toBe(403);
});

it('does not run out of connections when many uploads finish together', async () => {
  const saved = await Promise.all([upload(), upload(), upload(), upload()]);
  expect(saved).toHaveLength(4);
});

it('holds export archives, removes abandoned objects and keeps real files', async () => {
  const archive = `exports/${workspaceId}/${crypto.randomUUID()}.zip`;
  const kept = await upload();
  await provider.putObject(BUCKET, archive, bytes, { contentType: 'application/zip' });
  expect(await provider.headObject(BUCKET, archive)).toEqual({
    contentLength: bytes.length,
    contentType: 'application/zip',
  });
  await admin.query(
    "UPDATE app.file_blobs SET created_at = now() - interval '2 days' WHERE workspace_id = $1",
    [workspaceId]
  );
  await upload();
  expect(await provider.getObject(BUCKET, archive)).toBeNull();
  expect(await provider.getObject(BUCKET, kept.objectPath)).toEqual(bytes);
});

it('refuses files that are too big or that would fill the database', async () => {
  await expect(reserve(10 * 1024 * 1024 + 1)).rejects.toThrow('up to 10 MB');
  await expect(
    provider.putObject(BUCKET, `exports/${workspaceId}/big.zip`, Buffer.alloc(20 * 1024 * 1024 + 1))
  ).rejects.toThrow('limit is 20 MB');
  // Pretends the ceiling is reached inside a transaction that is undone, so no bulk data is written.
  const client = await admin.connect();
  try {
    await client.query('BEGIN');
    await client.query('ALTER TABLE app.file_blobs DROP CONSTRAINT file_blobs_check');
    await client.query(
      `INSERT INTO app.file_blobs (object_path, workspace_id, content_type, byte_size, content)
       SELECT $1 || n, $2, 'application/octet-stream', 20971520, 'x' FROM generate_series(1, 10) n`,
      [`${workspaceId}/filler/1/`, workspaceId]
    );
    const result = await client.query<{ outcome: string }>(
      "SELECT app.store_file_blob($1, $2, 'image/png') AS outcome",
      [`${workspaceId}/filler/1/last`, bytes]
    );
    expect(result.rows[0]?.outcome).toBe('full');
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});

it('tells the person plainly when storage is full', async () => {
  const reservation = await reserve();
  const write = vi.spyOn(provider, 'putObject').mockRejectedValueOnce(new StorageFullError());
  const refused = await send(reservation.uploadUrl);
  expect(refused.statusCode).toBe(507);
  expect(refused.json().message).toContain('File storage is full');
  write.mockRestore();
  expect((await send(reservation.uploadUrl)).statusCode).toBe(200);
});

it('gives the server login no direct access to stored bytes', async () => {
  await expect(runtime.query('SELECT 1 FROM app.file_blobs')).rejects.toThrow('permission denied');
  await expect(runtime.query('DELETE FROM app.file_blobs')).rejects.toThrow('permission denied');
  const open = await admin.query<{ name: string }>(
    `SELECT proname AS name FROM pg_proc WHERE pronamespace = 'app'::regnamespace
     AND proname LIKE '%file_blob' AND has_function_privilege('public', oid, 'EXECUTE')`
  );
  expect(open.rows).toEqual([]);
});
