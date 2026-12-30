import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import * as contracts from '@daynori/contracts';
import { MAX_NOTE_NODES, validateNoteDocument } from '@daynori/domain';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { PoolClient } from 'pg';
import { validateAndPreviewImport } from '../../apps/api/src/modules/portability/importService.js';
import { createZipArchive } from '../../apps/api/src/modules/portability/zipArchive.js';
import { createErrorHandler } from '../../apps/api/src/plugins/errorHandler.js';
import { SafeLogger } from '../../apps/api/src/plugins/logger.js';

const { z } = contracts;
type Schema = contracts.z.core.$ZodType;

const isSchema = (value: unknown): value is Schema =>
  typeof value === 'object' && value !== null && '_zod' in value;

/** Paths of the lists in a schema that accept any number of entries. */
function listsWithoutLimit(schema: Schema, at = '', parents: Schema[] = []): string[] {
  if (parents.includes(schema)) return [];
  const inside = (child: Schema, name = '') =>
    listsWithoutLimit(child, at + name, [...parents, schema]);
  const def = (schema as contracts.z.core.$ZodTypes)._zod.def;

  switch (def.type) {
    case 'array': {
      const limited = (def.checks ?? []).some((check) =>
        ['max_length', 'length_equals'].includes(check._zod.def.check)
      );
      return [...(limited ? [] : [`${at}[]`]), ...inside(def.element, '[]')];
    }
    case 'object':
      return Object.entries(def.shape).flatMap(([key, field]) => inside(field, `.${key}`));
    case 'record':
      return inside(def.valueType, '{}');
    case 'union':
      return def.options.flatMap((option) => inside(option));
    case 'pipe':
      // The note schema checks its size, nested lists included, before it reads any of them.
      return schema === contracts.NoteDocumentRequestSchema
        ? []
        : [...inside(def.in), ...inside(def.out)];
    case 'optional':
    case 'nullable':
    case 'default':
    case 'prefault':
      return inside(def.innerType);
    default:
      return [];
  }
}

const requestSchemas = Object.entries(contracts).filter(
  (entry): entry is [string, Schema] =>
    /(Request|Body|Query|Command|Params)/.test(entry[0]) &&
    !entry[0].includes('Response') &&
    isSchema(entry[1])
);

const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
const paragraph = (nodes: number) => ({
  type: 'paragraph' as const,
  content: Array.from({ length: nodes }, (_, index) => ({
    type: 'text' as const,
    text: 'a',
    marks: index % 2 ? (['bold', 'italic'] as const).slice() : [],
  })),
});

describe('Lists in requests', () => {
  it('all have a limit, so one request cannot fill the memory with problems', () => {
    expect(requestSchemas.length).toBeGreaterThan(100);
    const missing = requestSchemas.flatMap(([name, schema]) => listsWithoutLimit(schema, name));
    expect(missing).toEqual([]);
  });

  it.each([
    ['ids', contracts.RebalanceSiblingsRequestSchema, (junk: unknown[]) => ({ siblingIds: junk })],
    ['tags', contracts.CreateTaskRequestSchema, (junk: unknown[]) => ({ title: 'a', tags: junk })],
    [
      'a note',
      contracts.CreateNoteRequestSchema,
      (junk: unknown[]) => ({ document: { content: junk } }),
    ],
    [
      'lists nested in a note',
      contracts.CreateNoteRequestSchema,
      (junk: unknown[]) => ({
        document: {
          content: Array.from({ length: 100 }, () => ({
            type: 'paragraph',
            content: junk.slice(0, 1_000),
          })),
        },
      }),
    ],
  ])('refuse an oversized list of %s with one problem', (_, schema, request) => {
    const result = schema.safeParse(request(new Array(100_000).fill(0)));
    expect(result.error?.issues).toHaveLength(1);
  });

  it('accept the largest note that the domain accepts', () => {
    // The document and the paragraph are nodes too.
    const document = { version: 1 as const, type: 'doc' as const, content: [paragraph(4_990)] };
    expect(() => validateNoteDocument(document)).not.toThrow();
    expect(contracts.CreateNoteRequestSchema.safeParse({ document }).success).toBe(true);
    expect(contracts.MAX_REQUEST_NOTE_ENTRIES).toBeGreaterThanOrEqual(MAX_NOTE_NODES * 3);
  });

  it('do not limit replies, so an imported note of any size still opens', () => {
    const document = { content: [paragraph(contracts.MAX_REQUEST_NOTE_ENTRIES + 1)] };
    expect(contracts.NoteDocumentSchema.safeParse(document).success).toBe(true);
    expect(contracts.NoteDocumentRequestSchema.safeParse(document).success).toBe(false);
  });
});

describe('Validation that zod 4 would have changed', () => {
  it('counts an emoji as two in a text limit, as JavaScript and the domain rules do', () => {
    expect(z.string().max(4).safeParse('😀😀').success).toBe(true);
    expect(z.string().max(4, 'Too long').safeParse('😀😀😀').error?.issues).toMatchObject([
      { code: 'too_big', maximum: 4, message: 'Too long' },
    ]);
    expect(z.string().trim().min(1).max(4).safeParse(' 😀😀😀 ').success).toBe(false);
    expect(z.string().max(4).safeParse('abcde').error?.issues).toHaveLength(1);
    expect(z.string().length(3).safeParse('😀😀😀').success).toBe(false);
    expect(z.string().length(3).safeParse('BDT').success).toBe(true);
  });

  it('keeps every schema on the shared zod module that counts this way', () => {
    const root = path.resolve(__dirname, '../..');
    const direct = ['packages/contracts/src', 'apps/api/src', 'apps/worker/src']
      .flatMap((dir) =>
        fs
          .readdirSync(path.join(root, dir), { recursive: true, encoding: 'utf8' })
          .map((file) => path.posix.join(dir, file.replaceAll('\\', '/')))
      )
      .filter((file) => file.endsWith('.ts') && file !== 'packages/contracts/src/zod.ts')
      .filter((file) =>
        /import (\{[^}]*\bz\b[^}]*\}|\* as \w+|\w+) from 'zod/.test(
          fs.readFileSync(path.join(root, file), 'utf8')
        )
      );
    expect(direct).toEqual([]);
  });

  it('never generates code, which the Content-Security-Policy of the website blocks', () => {
    expect(z.config().jitless).toBe(true);
  });

  it('changes only the preferences that a request names', () => {
    const request = { preferences: { theme: 'dark' as const } };
    expect(contracts.UpdatePreferencesRequestSchema.parse(request)).toEqual(request);
    expect(
      contracts.UpdatePreferencesRequestSchema.safeParse({ preferences: { unknown: 1 } }).success
    ).toBe(false);
  });

  it('accepts ids that are not RFC 9562 UUIDs, which existing data contains', () => {
    const schema = contracts.RebalanceSiblingsRequestSchema;
    const seeded = '00000000-0000-0000-0000-000000000001';
    expect(schema.safeParse({ siblingIds: [id, seeded] }).success).toBe(true);
    expect(schema.safeParse({ siblingIds: ['not-an-id'] }).success).toBe(false);
  });
});

describe('Oversized input to the API', () => {
  it('names at most 100 problems in the reply', () => {
    const { error } = z.array(z.string()).safeParse(new Array(5_000).fill(0));
    let sent: contracts.ApiErrorResponse | undefined;
    const reply = {
      status: () => reply,
      send: (body: contracts.ApiErrorResponse) => {
        sent = body;
        return reply;
      },
    };
    createErrorHandler(new SafeLogger(() => {}))(
      error as Error,
      { id: 'request-1' } as FastifyRequest,
      reply as unknown as FastifyReply
    );
    expect(sent?.error.details).toHaveLength(100);
    expect((sent?.error.details as unknown[])[0]).toEqual({
      field: '0',
      message: 'Invalid input: expected string, received number',
      code: 'invalid_type',
    });
  });

  it('stops at the first invalid record of an imported archive', async () => {
    const manifest = { schemaVersion: 1, format: 'daynori-workspace-export-v1' };
    const archive = createZipArchive([
      { path: 'manifest.json', data: Buffer.from(JSON.stringify(manifest)) },
      {
        path: 'metadata/tags.json',
        data: Buffer.from(JSON.stringify([{ id, name: 'Home' }, ...new Array(50_000).fill(0)])),
      },
    ]);
    const client = { query: async () => ({ rows: [{ role: 'owner' }] }) } as unknown as PoolClient;

    const message = await validateAndPreviewImport(client, id, id, archive).then(
      () => 'accepted',
      (error: Error) => error.message
    );
    expect(message).toMatch(/^MALFORMED_IMPORT: metadata\/tags\.json .* Record 2: /);
    expect(message.length).toBeLessThan(1_000);
  });
});
