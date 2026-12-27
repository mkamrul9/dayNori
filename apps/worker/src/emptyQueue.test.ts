import { expect, it, vi } from 'vitest';
import { DaynoriWorker, type DatabasePool } from './worker.js';

it('gives its database connection back when no job is due', async () => {
  const release = vi.fn();
  const query = vi.fn(async () => ({ rows: [], rowCount: 0 }));
  const pool = { connect: async () => ({ query, release }) } as unknown as DatabasePool;
  const worker = new DaynoriWorker();
  worker.start();

  // More quiet checks than a pool has connections.
  for (let check = 0; check < 25; check++)
    expect(await worker.pollAndProcessNextJob(pool)).toBeNull();

  expect(release).toHaveBeenCalledTimes(25);
  worker.stop();
});
