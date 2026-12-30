import * as z from '../zod.js';
import {
  ApiErrorResponseSchema,
  HealthCheckResponseSchema,
  ReadinessCheckResponseSchema,
  CreateWorkspaceRequestSchema,
  WorkspaceSchema,
  WorkspaceResponseSchema,
  WorkspaceListResponseSchema,
  AddMemberRequestSchema,
  MembershipSchema,
  MemberResponseSchema,
  MemberListResponseSchema,
  CreateItemRequestSchema,
  ItemSchema,
  ItemResponseSchema,
  ItemListResponseSchema,
  SyncPushRequestSchema,
  SyncPushResponseSchema,
  SyncPullResponseSchema,
  SyncBootstrapResponseSchema,
} from './index.js';

/** String formats that OpenAPI names; the key is zod's own name for the format. */
const OPENAPI_STRING_FORMATS: Record<string, string> = {
  guid: 'uuid',
  uuid: 'uuid',
  email: 'email',
  datetime: 'date-time',
};

/** Limits and formats set on a schema, such as `.min(1)` or `.guid()`. */
function checksOf(schema: z.core.$ZodType): z.core.$ZodChecks['_zod']['def'][] {
  return (schema._zod.def.checks ?? []).map((check) => (check as z.core.$ZodChecks)._zod.def);
}

export function zodToOpenApi(schema: z.core.$ZodType): Record<string, unknown> {
  const def = (schema as z.core.$ZodTypes)._zod.def;

  switch (def.type) {
    case 'string': {
      const res: Record<string, unknown> = { type: 'string' };
      for (const check of checksOf(schema)) {
        if (check.check === 'string_format') {
          const format = OPENAPI_STRING_FORMATS[check.format];
          if (format) res['format'] = format;
        }
        if (check.check === 'min_length') res['minLength'] = check.minimum;
        if (check.check === 'max_length') res['maxLength'] = check.maximum;
      }
      return res;
    }
    case 'number': {
      const res: Record<string, unknown> = { type: 'integer' };
      for (const check of checksOf(schema)) {
        if (check.check === 'greater_than') res['minimum'] = check.value;
        if (check.check === 'less_than') res['maximum'] = check.value;
      }
      return res;
    }
    case 'boolean':
      return { type: 'boolean' };
    case 'enum':
      return { type: 'string', enum: Object.values(def.entries) };
    case 'literal':
      return { type: typeof def.values[0], enum: def.values };
    case 'array':
      return { type: 'array', items: zodToOpenApi(def.element) };
    case 'object': {
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [key, field] of Object.entries(def.shape)) {
        properties[key] = zodToOpenApi(field);
        const fieldType = (field as z.core.$ZodTypes)._zod.def.type;
        if (fieldType !== 'optional' && fieldType !== 'default') required.push(key);
      }
      const res: Record<string, unknown> = { type: 'object', properties };
      if (required.length > 0) res['required'] = required;
      return res;
    }
    case 'optional':
    case 'default':
      return zodToOpenApi(def.innerType);
    case 'nullable':
      return { ...zodToOpenApi(def.innerType), nullable: true };
    case 'pipe':
      return zodToOpenApi(def.out);
    case 'union':
      // A discriminated union stays a plain object here, as before.
      if ('discriminator' in def) return { type: 'object' };
      return { anyOf: def.options.map(zodToOpenApi) };
    case 'record':
      return { type: 'object', additionalProperties: true };
    default:
      return { type: 'object' };
  }
}

export function generateCanonicalOpenApiSpec(): Record<string, unknown> {
  return {
    openapi: '3.0.3',
    info: {
      title: 'Daynori API',
      version: '0.1.0',
      description:
        'Canonical versioned HTTP API for Daynori organizer service, generated dynamically from shared Zod contracts.',
    },
    servers: [
      {
        url: '/v1',
        description: 'V1 Service Endpoint',
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description:
            'RS256, EdDSA, or HS256 signed JWT containing verified user claims. Anonymous, service, and admin tokens rejected.',
        },
      },
      schemas: {
        ApiErrorResponse: zodToOpenApi(ApiErrorResponseSchema),
        HealthCheckResponse: zodToOpenApi(HealthCheckResponseSchema),
        ReadinessCheckResponse: zodToOpenApi(ReadinessCheckResponseSchema),
        CreateWorkspaceRequest: zodToOpenApi(CreateWorkspaceRequestSchema),
        Workspace: zodToOpenApi(WorkspaceSchema),
        WorkspaceResponse: zodToOpenApi(WorkspaceResponseSchema),
        WorkspaceListResponse: zodToOpenApi(WorkspaceListResponseSchema),
        AddMemberRequest: zodToOpenApi(AddMemberRequestSchema),
        Membership: zodToOpenApi(MembershipSchema),
        MemberResponse: zodToOpenApi(MemberResponseSchema),
        MemberListResponse: zodToOpenApi(MemberListResponseSchema),
        CreateItemRequest: zodToOpenApi(CreateItemRequestSchema),
        Item: zodToOpenApi(ItemSchema),
        ItemResponse: zodToOpenApi(ItemResponseSchema),
        ItemListResponse: zodToOpenApi(ItemListResponseSchema),
        SyncPushRequest: zodToOpenApi(SyncPushRequestSchema),
        SyncPushResponse: zodToOpenApi(SyncPushResponseSchema),
        SyncPullResponse: zodToOpenApi(SyncPullResponseSchema),
        SyncBootstrapResponse: zodToOpenApi(SyncBootstrapResponseSchema),
      },
    },
    paths: {
      '/v1/health': {
        get: {
          summary: 'Service liveness probe',
          responses: {
            '200': {
              description: 'Service is alive',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/HealthCheckResponse' },
                },
              },
            },
          },
        },
      },
      '/v1/ready': {
        get: {
          summary: 'Service readiness probe',
          responses: {
            '200': {
              description: 'Service is ready to handle traffic',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ReadinessCheckResponse' },
                },
              },
            },
            '503': {
              description: 'Service unavailable or unready dependencies',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ReadinessCheckResponse' },
                },
              },
            },
          },
        },
      },
      '/v1/workspaces': {
        post: {
          summary: 'Create a new workspace with caller as owner',
          security: [{ BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateWorkspaceRequest' },
              },
            },
          },
          responses: {
            '201': {
              description: 'Workspace created',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WorkspaceResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
        get: {
          summary: 'List authorized workspaces for caller',
          security: [{ BearerAuth: [] }],
          responses: {
            '200': {
              description: 'List of workspaces',
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WorkspaceListResponse' },
                },
              },
            },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
      '/v1/workspaces/{workspaceId}': {
        get: {
          summary: 'Get workspace details by ID',
          security: [{ BearerAuth: [] }],
          parameters: [
            {
              name: 'workspaceId',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/WorkspaceResponse' },
                },
              },
            },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '404': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
      '/v1/workspaces/{workspaceId}/members': {
        post: {
          summary: 'Add member to workspace',
          security: [{ BearerAuth: [] }],
          parameters: [
            {
              name: 'workspaceId',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/AddMemberRequest' },
              },
            },
          },
          responses: {
            '201': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/MemberResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '404': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
      '/v1/workspaces/{workspaceId}/items': {
        post: {
          summary: 'Create item in workspace',
          security: [{ BearerAuth: [] }],
          parameters: [
            {
              name: 'workspaceId',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CreateItemRequest' },
              },
            },
          },
          responses: {
            '201': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ItemResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '404': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
        get: {
          summary: 'List items in workspace with keyset pagination',
          security: [{ BearerAuth: [] }],
          parameters: [
            {
              name: 'workspaceId',
              in: 'path',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 },
            },
            {
              name: 'cursor',
              in: 'query',
              required: false,
              schema: { type: 'string' },
            },
            {
              name: 'kind',
              in: 'query',
              required: false,
              schema: { type: 'string' },
            },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/ItemListResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '404': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
      '/v1/sync/push': {
        post: {
          summary: 'Push batch mutations with durable idempotency',
          security: [{ BearerAuth: [] }],
          requestBody: {
            required: true,
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SyncPushRequest' },
              },
            },
          },
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/SyncPushResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '403': { $ref: '#/components/schemas/ApiErrorResponse' },
            '409': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
      '/v1/sync/pull': {
        get: {
          summary: 'Pull ordered workspace changes using opaque checkpoint cursor',
          security: [{ BearerAuth: [] }],
          parameters: [
            {
              name: 'workspaceId',
              in: 'query',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
            {
              name: 'cursor',
              in: 'query',
              required: false,
              schema: { type: 'string' },
            },
            {
              name: 'limit',
              in: 'query',
              required: false,
              schema: { type: 'integer', minimum: 1, maximum: 500, default: 50 },
            },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/SyncPullResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '403': { $ref: '#/components/schemas/ApiErrorResponse' },
            '404': { $ref: '#/components/schemas/ApiErrorResponse' },
            '409': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
      '/v1/sync/bootstrap': {
        get: {
          summary: 'Bootstrap workspace items and high-watermark sync cursor',
          security: [{ BearerAuth: [] }],
          parameters: [
            {
              name: 'workspaceId',
              in: 'query',
              required: true,
              schema: { type: 'string', format: 'uuid' },
            },
          ],
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: { $ref: '#/components/schemas/SyncBootstrapResponse' },
                },
              },
            },
            '400': { $ref: '#/components/schemas/ApiErrorResponse' },
            '401': { $ref: '#/components/schemas/ApiErrorResponse' },
            '403': { $ref: '#/components/schemas/ApiErrorResponse' },
            '404': { $ref: '#/components/schemas/ApiErrorResponse' },
          },
        },
      },
    },
  };
}
