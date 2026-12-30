import * as z from '../zod.js';
import { ResponseMetaSchema } from './common.js';

export const KnowledgePresetKindSchema = z.enum(['guide', 'cheatsheet', 'reference']);
export type KnowledgePresetKind = z.infer<typeof KnowledgePresetKindSchema>;

export const KnowledgeSavedViewFilterSchema = z.object({
  presetKind: z.enum(['guide', 'cheatsheet', 'reference', 'all']).optional(),
  folderId: z.string().guid().nullable().optional(),
  tagNames: z.array(z.string().min(1).max(64)).max(10).optional(),
  isPinned: z.boolean().optional(),
  isArchived: z.boolean().optional().default(false),
  searchQuery: z.string().max(100).optional(),
  sortBy: z.enum(['title', 'updatedAt', 'createdAt', 'rank']).optional().default('updatedAt'),
  sortOrder: z.enum(['asc', 'desc']).optional().default('desc'),
});
export type KnowledgeSavedViewFilter = z.infer<typeof KnowledgeSavedViewFilterSchema>;

export const SavedViewSchema = z.object({
  id: z.string().guid(),
  workspaceId: z.string().guid(),
  userId: z.string().guid(),
  name: z.string().min(1).max(100),
  description: z.string().max(255).nullable().optional(),
  icon: z.string().max(64).nullable().optional(),
  color: z.string().max(64).nullable().optional(),
  entityType: z.enum(['knowledge', 'notes', 'all']).default('knowledge'),
  filter: KnowledgeSavedViewFilterSchema,
  rank: z.string().default('0'),
  isPinned: z.boolean().default(false),
  isShared: z.boolean().default(false),
  revision: z.number().int().nonnegative().default(1),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});
export type SavedView = z.infer<typeof SavedViewSchema>;

export const CreateSavedViewRequestSchema = z
  .object({
    id: z.string().guid().optional(),
    name: z.string().min(1).max(100),
    description: z.string().max(255).optional(),
    icon: z.string().max(64).optional(),
    color: z.string().max(64).optional(),
    entityType: z.enum(['knowledge', 'notes', 'all']).optional().default('knowledge'),
    filter: KnowledgeSavedViewFilterSchema.optional().prefault({}),
    rank: z.string().optional().default('0'),
    isPinned: z.boolean().optional().default(false),
    isShared: z.boolean().optional().default(false),
  })
  .strict();
export type CreateSavedViewRequest = z.input<typeof CreateSavedViewRequestSchema>;

export const UpdateSavedViewRequestSchema = z
  .object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(255).nullable().optional(),
    icon: z.string().max(64).nullable().optional(),
    color: z.string().max(64).nullable().optional(),
    filter: KnowledgeSavedViewFilterSchema.optional(),
    rank: z.string().optional(),
    isPinned: z.boolean().optional(),
    isShared: z.boolean().optional(),
    expectedRevision: z.number().int().nonnegative().optional(),
  })
  .strict();
export type UpdateSavedViewRequest = z.input<typeof UpdateSavedViewRequestSchema>;

export const SavedViewResponseSchema = z.object({
  data: SavedViewSchema,
  meta: ResponseMetaSchema,
});
export type SavedViewResponse = z.infer<typeof SavedViewResponseSchema>;

export const SavedViewListResponseSchema = z.object({
  data: z.array(SavedViewSchema),
  meta: ResponseMetaSchema,
});
export type SavedViewListResponse = z.infer<typeof SavedViewListResponseSchema>;

// --- Resolved Item Links & Backlinks ---

export const ResolvedItemLinkTargetSchema = z.object({
  id: z.string().guid(),
  title: z.string(),
  kind: z.string(),
  folderId: z.string().guid().nullable(),
  isAvailable: z.boolean(),
  unavailableReason: z.enum(['deleted', 'not_found', 'unauthorized']).optional(),
});
export type ResolvedItemLinkTarget = z.infer<typeof ResolvedItemLinkTargetSchema>;

export const ResolvedItemLinkSchema = z.object({
  id: z.string().guid(),
  workspaceId: z.string().guid(),
  sourceItemId: z.string().guid(),
  targetItemId: z.string().guid(),
  linkType: z.string(),
  direction: z.enum(['outgoing', 'incoming']),
  targetId: z.string().guid(),
  targetTitle: z.string().nullable(),
  isAvailable: z.boolean(),
  unavailableReason: z.enum(['deleted', 'not_found', 'unauthorized']).optional(),
  createdAt: z.string().datetime(),
  target: ResolvedItemLinkTargetSchema,
});
export type ResolvedItemLink = z.infer<typeof ResolvedItemLinkSchema>;

export const ResolvedItemLinkListResponseSchema = z.object({
  data: z.array(ResolvedItemLinkSchema),
  meta: ResponseMetaSchema,
});
export type ResolvedItemLinkListResponse = z.infer<typeof ResolvedItemLinkListResponseSchema>;
