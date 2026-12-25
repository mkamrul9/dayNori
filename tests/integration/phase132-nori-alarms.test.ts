import crypto from 'node:crypto';
import { generateKeyPair, SignJWT, exportJWK, type JSONWebKeySet } from 'jose';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Pool } from 'pg';
import { buildServer, JwtVerifier } from '../../apps/api/src/index.js';
import { createAdminPool, createRuntimePool } from '../../apps/api/src/db/index.js';
import { Migrator } from '../../infra/supabase/migrator.js';
import { createApiClient, type DaynoriApiClient } from '@daynori/api-client';
import { addCalendarDays, getCalendarDateInTimezone } from '@daynori/domain';
import { NoriConversation, type ItemHeaderRecord } from '@daynori/sync';

const TIMEZONE = 'Asia/Dhaka';

/**
 * From a spoken sentence to a stored alarm, through the real API and database. Only the
 * on-device queue is replaced: each saved command is pushed as the sync engine would send it.
 */
describe('Nori alarms, end to end', () => {
  let adminPool: Pool;
  let runtimePool: Pool;
  let server: ReturnType<typeof buildServer>;
  let client: DaynoriApiClient;
  let workspaceId: string;
  const userId = crypto.randomUUID();
  const issuer = 'https://auth.daynori.test';
  const audience = 'daynori-api';
  const kid = 'nori-alarms-key';

  beforeAll(async () => {
    adminPool = createAdminPool();
    runtimePool = createRuntimePool();
    await new Migrator(adminPool).migrate();
    const keyPair = await generateKeyPair('RS256');
    const jwk = await exportJWK(keyPair.publicKey);
    const localJwks: JSONWebKeySet = { keys: [{ ...jwk, kid, alg: 'RS256', use: 'sig' }] };
    server = buildServer({
      runtimePool,
      jwtVerifier: new JwtVerifier({ issuer, audience, localJwks }),
      allowUnauthenticatedStartup: false,
    });
    const baseUrl = await server.listen({ port: 0, host: '127.0.0.1' });
    const token = await new SignJWT({
      sub: userId,
      aud: audience,
      iss: issuer,
      role: 'authenticated',
      aal: 'aal1',
      session_id: crypto.randomUUID(),
    })
      .setProtectedHeader({ alg: 'RS256', kid })
      .setIssuedAt()
      .setExpirationTime('1h')
      .sign(keyPair.privateKey);
    client = createApiClient({ baseUrl, token });
    await adminPool.query(
      `INSERT INTO app.profiles (id, display_name) VALUES ($1, 'Alarm tester')`,
      [userId]
    );
    const ws = await adminPool.query<{ id: string }>(
      `INSERT INTO app.workspaces (name, kind, owner_id) VALUES ('Mine', 'personal', $1) RETURNING id`,
      [userId]
    );
    workspaceId = ws.rows[0]!.id;
    await adminPool.query(
      `INSERT INTO app.workspace_memberships (workspace_id, user_id, role) VALUES ($1, $2, 'owner')`,
      [workspaceId, userId]
    );
  });

  afterAll(async () => {
    await server?.close();
    await adminPool?.end();
    await runtimePool?.end();
  });

  function createChat() {
    const headers = new Map<string, ItemHeaderRecord>();
    const chat = new NoriConversation({
      timezone: () => TIMEZONE,
      workspace: async () => ({
        workspaceId,
        expenses: client,
        query: client,
        reminders: client,
        engine: {
          getItemHeader: async (id: string) => headers.get(id) ?? null,
          saveItem: async (header, _draft, command, options) => {
            const response = await client.syncPush({
              commands: [
                {
                  operationId: crypto.randomUUID(),
                  deviceId: crypto.randomUUID(),
                  workspaceId,
                  commandVersion: 1,
                  schemaVersion: 1,
                  dependencyOperationIds: [],
                  entityType: header.kind,
                  entityId: header.id,
                  command,
                  baseRevision: header.serverRevision ?? 0,
                  payload: options?.payload ?? {},
                  clientTimestamp: new Date().toISOString(),
                } as never,
              ],
            });
            const result = response.data.results[0]!;
            if (result.status !== 'accepted') throw new Error(JSON.stringify(result));
            headers.set(header.id, { ...header, serverRevision: result.serverRevision ?? 1 });
            return {} as never;
          },
        },
      }),
    });
    const say = async (text: string) => {
      await chat.send(text);
      const reply = chat.getMessages().at(-1)!;
      if (reply.role !== 'nori') throw new Error('expected a reply');
      expect(reply.entries.map((entry) => entry.error)).toEqual(reply.entries.map(() => null));
      return reply;
    };
    return { chat, say };
  }
  const alarmsFor = async (targetId: string) =>
    (await client.listReminderInstances(workspaceId, { targetId })).data;
  const clockIn = (iso: string) =>
    new Date(iso).toLocaleTimeString('en-GB', {
      timeZone: TIMEZONE,
      hour: '2-digit',
      minute: '2-digit',
    });
  const tomorrow = () => addCalendarDays(getCalendarDateInTimezone(new Date(), TIMEZONE), 1);

  it('sets a 9:30 alarm for a 10:00 meeting, queues its delivery, and removes it on undo', async () => {
    const { chat, say } = createChat();
    const reply = await say('tomorrow I have a meeting at 10 am set alarm notification at 9.30 am');
    expect(reply.text).toBe('Saved 1 event. The alarm is set.');
    const entry = reply.entries[0]!;
    const [alarm, ...others] = await alarmsFor(entry.filed!.id);
    expect(others).toEqual([]);
    // Dhaka is UTC+6 all year.
    expect(alarm!.scheduledAt).toBe(`${tomorrow()}T03:30:00.000Z`);

    const jobs = await adminPool.query<{ run_at: Date }>(
      `SELECT run_at FROM app.background_jobs
       WHERE task_type = 'reminder_delivery' AND payload->>'instanceId' = $1`,
      [alarm!.id]
    );
    expect(jobs.rows.map((job) => job.run_at.toISOString())).toEqual([alarm!.scheduledAt]);

    await chat.undo(reply.id, entry.key);
    expect((await alarmsFor(entry.filed!.id)).map((a) => a.status)).toEqual(['invalidated']);
  });

  it('rings for a date-only reminder at nine in the morning', async () => {
    const { say } = createChat();
    const reply = await say('remind me to pay rent tomorrow');
    const [alarm] = await alarmsFor(reply.entries[0]!.filed!.id);
    expect(alarm!.scheduledAt).toBe(`${tomorrow()}T03:00:00.000Z`);
  });

  it('rings on the day of an all-day event', async () => {
    const { say } = createChat();
    const reply = await say('remind me at 8 am about the birthday party tomorrow');
    const [alarm] = await alarmsFor(reply.entries[0]!.filed!.id);
    expect(alarm!.scheduledAt).toBe(`${tomorrow()}T02:00:00.000Z`);
  });

  it('rings before a routine, and keeps going after the first two weeks', async () => {
    const { say } = createChat();
    const reply = await say('gym every day at 7 am, alarm 15 minutes before');
    const targetId = reply.entries[0]!.filed!.id;
    const first = await alarmsFor(targetId);
    expect(new Set(first.map((alarm) => clockIn(alarm.scheduledAt)))).toEqual(new Set(['06:45']));

    // As if twelve days had passed: only the first two alarms are left.
    await adminPool.query(
      `DELETE FROM app.reminder_instances WHERE target_id = $1 AND scheduled_at > $2`,
      [targetId, first[1]!.scheduledAt]
    );
    await client.listReminderInstances(workspaceId);
    expect((await alarmsFor(targetId)).length).toBe(first.length);
  });

  it('does not ring twice when a lost request is sent again', async () => {
    const { say } = createChat();
    const reply = await say('dentist tomorrow at 3 pm');
    const targetId = reply.entries[0]!.filed!.id;
    const rule = {
      id: crypto.randomUUID(),
      targetType: 'calendar_event' as const,
      targetId,
      offsetMinutes: 30,
      timezone: TIMEZONE,
    };
    await client.createReminderRule(workspaceId, rule);
    await client.createReminderRule(workspaceId, rule);
    expect(await alarmsFor(targetId)).toHaveLength(1);
  });
});
