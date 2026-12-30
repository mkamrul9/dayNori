import * as z from '../zod.js';
import { ResponseMetaSchema } from './common.js';

export const ItemKindSchema = z.enum([
  'folder',
  'note',
  'task',
  'todo',
  'routine',
  'journal_entry',
  'file',
  'file_item',
  'calendar_event',
  'expense',
]);
export type ItemKind = z.infer<typeof ItemKindSchema>;

export const ItemSchema = z.object({
  id: z.string().guid(),
  workspaceId: z.string().guid(),
  folderId: z.string().guid().nullable(),
  kind: ItemKindSchema,
  createdBy: z.string().guid(),
  updatedBy: z.string().guid(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  deletedAt: z.string().datetime().nullable(),
  displayOrder: z.number().int(),
  revision: z.number().int().nonnegative().default(1),
  rank: z.string().default('0'),
  isArchived: z.boolean().default(false),
  isPinned: z.boolean().default(false),
  securityScope: z.enum(['standard', 'vault']).default('standard'),
  name: z.string().optional(),
  color: z.string().nullable().optional(),
  icon: z.string().nullable().optional(),
  parentId: z.string().guid().nullable().optional(),
});

export type Item = z.infer<typeof ItemSchema>;

/**
 * Strict mutation contract: rejects unknown mutation fields
 */
export const CreateItemRequestSchema = z
  .object({
    kind: ItemKindSchema,
    folderId: z.string().guid().nullable().optional(),
    displayOrder: z.number().int().optional(),
  })
  .strict();

export type CreateItemRequest = z.infer<typeof CreateItemRequestSchema>;
export type CreateItemRequestInput = z.input<typeof CreateItemRequestSchema>;

export const ItemListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
  folderId: z.string().guid().nullable().optional(),
  kind: ItemKindSchema.optional(),
});

export type ItemListQuery = z.infer<typeof ItemListQuerySchema>;
export type ItemListQueryInput = z.input<typeof ItemListQuerySchema>;

export const ItemParamsSchema = z.object({
  workspaceId: z.string().guid(),
  itemId: z.string().guid(),
});

export type ItemParams = z.infer<typeof ItemParamsSchema>;

export const ItemResponseSchema = z.object({
  data: ItemSchema,
  meta: ResponseMetaSchema,
});

export type ItemResponse = z.infer<typeof ItemResponseSchema>;

export const ItemListResponseSchema = z.object({
  data: z.array(ItemSchema),
  meta: ResponseMetaSchema,
});

export type ItemListResponse = z.infer<typeof ItemListResponseSchema>;
