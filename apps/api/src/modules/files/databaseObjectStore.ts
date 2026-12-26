import type { Pool } from 'pg';
import { FileValidationError } from '../../plugins/errorHandler.js';
import { StorageFullError } from './storageAdapter.js';

/**
 * File bytes inside PostgreSQL. The runtime login cannot read the table itself, only call the
 * functions from migration 00082. Callers authorize the person before using this.
 */
export class DatabaseObjectStore {
  /** Bounds a small server's memory. The table also holds export archives, up to 20 MB. */
  static readonly maxUploadBytes = 10 * 1024 * 1024;
  static readonly maxObjectBytes = 20 * 1024 * 1024;
  private isMissing = false;

  /** Needs its own pool: callers hold a request connection, so sharing one could deadlock. */
  constructor(private readonly pool: Pool) {
    // An idle connection dropped by the host must not stop the API; the next query reconnects.
    pool.on('error', () => console.error('File storage database connection dropped'));
  }

  get isAvailable(): boolean {
    return !this.isMissing;
  }

  async ensureReady(): Promise<void> {
    const result = await this.pool.query<{ is_ready: boolean }>(
      `SELECT to_regprocedure('app.store_file_blob(text,bytea,text)') IS NOT NULL AS is_ready`
    );
    this.isMissing = result.rows[0]?.is_ready !== true;
    if (this.isMissing) throw new Error('Database file storage is not installed');
  }

  private assertBucket(bucket: string): void {
    if (bucket !== 'private_assets') throw new Error('Invalid private object location');
  }

  async getObject(bucket: string, objectPath: string): Promise<Buffer | null> {
    this.assertBucket(bucket);
    const result = await this.pool.query<{ content: Buffer | null }>(
      'SELECT app.read_file_blob($1) AS content',
      [objectPath]
    );
    return result.rows[0]?.content ?? null;
  }

  async headObject(bucket: string, objectPath: string) {
    this.assertBucket(bucket);
    const result = await this.pool.query<{ byte_size: number; content_type: string }>(
      'SELECT byte_size, content_type FROM app.describe_file_blob($1)',
      [objectPath]
    );
    const row = result.rows[0];
    return row ? { contentLength: row.byte_size, contentType: row.content_type } : null;
  }

  async putObject(
    bucket: string,
    objectPath: string,
    bytes: Buffer,
    options?: { contentType?: string; upsert?: boolean }
  ): Promise<void> {
    this.assertBucket(bucket);
    if (bytes.length > DatabaseObjectStore.maxObjectBytes)
      throw new FileValidationError('This is too big to save here. The limit is 20 MB.');
    const result = await this.pool.query<{ outcome: string }>(
      'SELECT app.store_file_blob($1, $2, $3) AS outcome',
      [objectPath, bytes, options?.contentType ?? 'application/octet-stream']
    );
    const outcome = result.rows[0]?.outcome;
    if (outcome === 'full') throw new StorageFullError();
    if (outcome !== 'stored') throw new Error(`Private object write refused (${outcome})`);
  }

  async deleteObject(bucket: string, objectPath: string): Promise<void> {
    this.assertBucket(bucket);
    await this.pool.query('SELECT app.delete_file_blob($1)', [objectPath]);
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
