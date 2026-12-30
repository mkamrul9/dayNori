import * as z from '../zod.js';
import { ResponseMetaSchema } from './common.js';
import { ItemSchema } from './item.js';

export const SyncCommandTypeSchema = z.enum([
  'createItem',
  'updateItem',
  'archiveItem',
  'unarchiveItem',
  'pinItem',
  'unpinItem',
  'trashItem',
  'restoreItem',
  'createFolder',
  'updateFolder',
  'moveFolder',
  'reorderFolder',
  'archiveFolder',
  'unarchiveFolder',
  'pinFolder',
  'unpinFolder',
  'trashFolder',
  'restoreFolder',
  'createNote',
  'updateNote',
  'trashNote',
  'restoreNote',
  'createTask',
  'updateTask',
  'trashTask',
  'restoreTask',
  'completeTask',
  'reopenTask',
  'createRoutine',
  'updateRoutine',
  'pauseRoutine',
  'resumeRoutine',
  'archiveRoutine',
  'unarchiveRoutine',
  'trashRoutine',
  'restoreRoutine',
  'completeOccurrence',
  'skipOccurrence',
  'reopenOccurrence',
  'completeRoutineOccurrence',
  'skipRoutineOccurrence',
  'reopenRoutineOccurrence',
  'createJournalEntry',
  'updateJournalEntry',
  'trashJournalEntry',
  'restoreJournalEntry',
  'archiveJournalEntry',
  'unarchiveJournalEntry',
  'createCalendarEvent',
  'updateCalendarEvent',
  'deleteCalendarEvent',
  'trashCalendarEvent',
  'restoreCalendarEvent',
  'createExpense',
  'updateExpense',
  'trashExpense',
  'restoreExpense',
  'createExpenseCategory',
  'updateExpenseCategory',
  'trashExpenseCategory',
  'createExpenseRecurringTemplate',
  'updateExpenseRecurringTemplate',
  'createExpenseBudget',
  'updateExpenseBudget',
  'deleteExpenseBudget',
]);

export type SyncCommandType = z.infer<typeof SyncCommandTypeSchema>;

/**
 * Strict canonical mutation command envelope
 */
export const SyncCommandSchema = z
  .object({
    operationId: z.string().guid(),
    deviceId: z.string().min(1).max(128),
    workspaceId: z.string().guid(),
    commandVersion: z.number().int().min(1).default(1),
    schemaVersion: z.number().int().min(1).default(1),
    command: SyncCommandTypeSchema,
    entityType: z.enum([
      'item',
      'folder',
      'note',
      'task',
      'routine',
      'routine_occurrence',
      'journal_entry',
      'calendar_event',
      'expense',
      'expense_category',
      'expense_recurring_template',
      'expense_budget',
    ]),
    entityId: z.string().guid(),
    baseRevision: z.number().int().nonnegative().default(0),
    dependencyOperationIds: z.array(z.string().guid()).max(50).default([]),
    clientTimestamp: z.string().datetime(),
    payload: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

export type SyncCommand = z.infer<typeof SyncCommandSchema>;

/**
 * Push request bounded to at most 50 commands
 */
export const SyncPushRequestSchema = z
  .object({
    commands: z.array(SyncCommandSchema).min(1).max(50),
  })
  .strict();

export type SyncPushRequest = z.infer<typeof SyncPushRequestSchema>;

export const MutationResultStatusSchema = z.enum(['accepted', 'conflict', 'rejected']);
export type MutationResultStatus = z.infer<typeof MutationResultStatusSchema>;

export const MutationResultErrorSchema = z.object({
  code: z.string(),
  message: z.string(),
  currentServerRevision: z.number().int().optional(),
  currentServerState: z.record(z.string(), z.unknown()).optional(),
});

export type MutationResultError = z.infer<typeof MutationResultErrorSchema>;

export const MutationResultSchema = z.object({
  operationId: z.string().guid(),
  status: MutationResultStatusSchema,
  entityId: z.string().guid(),
  revision: z.number().int().nonnegative(),
  seq: z.number().int().positive().nullable(),
  error: MutationResultErrorSchema.optional(),
});

export type MutationResult = z.infer<typeof MutationResultSchema>;

export const SyncPushResponseSchema = z.object({
  data: z.object({
    results: z.array(MutationResultSchema),
  }),
  meta: ResponseMetaSchema,
});

export type SyncPushResponse = z.infer<typeof SyncPushResponseSchema>;

/**
 * Pull query parameters with limit bounded between 1 and 500
 */
export const SyncPullQuerySchema = z.object({
  workspaceId: z.string().guid(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(500).default(50),
});

export type SyncPullQuery = z.infer<typeof SyncPullQuerySchema>;

export const ChangeRecordSchema = z.object({
  seq: z.number().int().positive(),
  entityType: z.string(),
  entityId: z.string().guid(),
  revision: z.number().int().nonnegative(),
  isTombstone: z.boolean(),
  operationId: z.string().guid(),
  data: z.record(z.string(), z.unknown()),
  createdAt: z.string().datetime(),
});

export type ChangeRecord = z.infer<typeof ChangeRecordSchema>;

export const SyncPullResponseSchema = z.object({
  data: z.object({
    changes: z.array(ChangeRecordSchema),
    nextCursor: z.string().optional(),
    hasMore: z.boolean(),
    accessEpoch: z.string(),
  }),
  meta: ResponseMetaSchema,
});

export type SyncPullResponse = z.infer<typeof SyncPullResponseSchema>;

import { FolderSchema, TagSchema, ItemTagSchema, ItemLinkSchema } from './organization.js';
import { RoutineSchema, RoutineOccurrenceSchema } from './routine.js';
import { JournalEntrySchema } from './journal.js';
import { FileItemSchema } from './files.js';
import { CalendarEventSchema } from './calendar.js';

export const SyncBootstrapQuerySchema = z.object({
  workspaceId: z.string().guid(),
});

export type SyncBootstrapQuery = z.infer<typeof SyncBootstrapQuerySchema>;

export const SyncBootstrapResponseSchema = z.object({
  data: z.object({
    items: z.array(ItemSchema),
    folders: z.array(FolderSchema).optional().default([]),
    tags: z.array(TagSchema).optional().default([]),
    itemTags: z.array(ItemTagSchema).optional().default([]),
    itemLinks: z.array(ItemLinkSchema).optional().default([]),
    routines: z.array(RoutineSchema).optional().default([]),
    routineOccurrences: z.array(RoutineOccurrenceSchema).optional().default([]),
    journalEntries: z.array(JournalEntrySchema).optional().default([]),
    files: z.array(FileItemSchema).optional().default([]),
    calendarEvents: z.array(CalendarEventSchema).optional().default([]),
    watermarkCursor: z.string(),
    accessEpoch: z.string(),
  }),
  meta: ResponseMetaSchema,
});

export type SyncBootstrapResponse = z.infer<typeof SyncBootstrapResponseSchema>;
