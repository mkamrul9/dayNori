import crypto from 'node:crypto';
import type { Pool } from 'pg';
import { createRuntimePool } from '../../db/client.js';
import { getRuntimeDatabaseConfig } from '../../db/config.js';
import { SupabaseObjectStore } from '../../providers/supabaseStorage.js';
import {
  CapabilityStorageProvider,
  createCapabilityAuthorizer,
  type CapabilityAuthorizer,
} from './capabilityProvider.js';
import { DatabaseObjectStore } from './databaseObjectStore.js';

export class SupabaseStorageProvider extends CapabilityStorageProvider<SupabaseObjectStore> {
  constructor(
    config: { url: string; serviceRoleKey: string; apiOrigin: string; signingSecret: string },
    authorize: CapabilityAuthorizer,
    transport?: typeof fetch
  ) {
    super(new SupabaseObjectStore(config, transport), config, authorize);
  }
  /** Creates the private bucket when missing and refuses one that is publicly readable. */
  prepare(): Promise<void> {
    return this.store.ensurePrivateBucket();
  }
  async close(): Promise<void> {
    // Nothing stays open between requests.
  }
}

/** Keeps small files in PostgreSQL. For a deployment without a storage service key (ADR 0134). */
export class DatabaseStorageProvider extends CapabilityStorageProvider<DatabaseObjectStore> {
  readonly maxUploadBytes = DatabaseObjectStore.maxUploadBytes;
  override isConfigured(): boolean {
    return this.store.isAvailable;
  }
  prepare(): Promise<void> {
    return this.store.ensureReady();
  }
  close(): Promise<void> {
    return this.store.close();
  }
}

function issuerOrigin(issuer: string | undefined): string {
  return issuer ? new URL(issuer).origin : '';
}

export function createConfiguredStorageProvider(
  pool: Pool,
  env: NodeJS.ProcessEnv = process.env,
  transport?: typeof fetch
): SupabaseStorageProvider | DatabaseStorageProvider | undefined {
  // The project URL alone is ordinary Auth configuration; only the server key connects storage.
  const serviceRoleKey = env['SUPABASE_SERVICE_ROLE_KEY'];
  const inDatabase = env['DAYNORI_FILE_STORAGE'] === 'database';
  const secretSource = serviceRoleKey ?? (inDatabase ? env['REAUTH_SIGNING_SECRET'] : undefined);
  if (!serviceRoleKey && !inDatabase) return undefined;
  const signingSecret =
    env['STORAGE_CAPABILITY_SECRET'] ??
    // Derived one-way, so a leaked upload link never helps recover the server's own secret.
    (secretSource && secretSource.length >= 16
      ? crypto
          .createHmac('sha256', secretSource)
          .update('daynori:storage-capability:v1')
          .digest('hex')
      : '');
  // Render publishes the service's own HTTPS origin.
  const apiOrigin = env['DAYNORI_API_ORIGIN'] ?? env['RENDER_EXTERNAL_URL'] ?? '';
  const authorize = createCapabilityAuthorizer(pool);
  if (!serviceRoleKey)
    return new DatabaseStorageProvider(
      new DatabaseObjectStore(createRuntimePool({ ...getRuntimeDatabaseConfig(), max: 2 })),
      { apiOrigin, signingSecret },
      authorize
    );
  return new SupabaseStorageProvider(
    {
      url: env['SUPABASE_URL'] ?? issuerOrigin(env['SUPABASE_JWT_ISSUER']),
      serviceRoleKey,
      apiOrigin,
      signingSecret,
    },
    authorize,
    transport
  );
}
