import * as z from '../zod.js';
import { ResponseMetaSchema } from './common.js';

export const HealthCheckDataSchema = z.object({
  status: z.literal('ok'),
  version: z.string(),
  environment: z.string(),
});

export const HealthCheckResponseSchema = z.object({
  data: HealthCheckDataSchema,
  meta: ResponseMetaSchema,
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

/** Optional services this deployment has connected. Never describes a user's own permissions. */
export const ServiceCapabilitiesSchema = z.object({
  files: z.boolean(),
  expenses: z.boolean(),
  webPush: z.boolean(),
});
export type ServiceCapabilities = z.infer<typeof ServiceCapabilitiesSchema>;

export const ServiceCapabilitiesResponseSchema = z.object({
  data: ServiceCapabilitiesSchema,
  meta: ResponseMetaSchema,
});

export type ServiceCapabilitiesResponse = z.infer<typeof ServiceCapabilitiesResponseSchema>;

export const ReadinessStatusSchema = z.enum(['ready', 'degraded', 'unavailable']);

export const ReadinessCheckDataSchema = z.object({
  status: ReadinessStatusSchema,
  checks: z.object({
    database: z.enum(['connected', 'disconnected']),
    auth: z.enum(['ready', 'unconfigured', 'unavailable']).optional(),
  }),
});

export const ReadinessCheckResponseSchema = z.object({
  data: ReadinessCheckDataSchema,
  meta: ResponseMetaSchema,
});

export type ReadinessCheckResponse = z.infer<typeof ReadinessCheckResponseSchema>;
