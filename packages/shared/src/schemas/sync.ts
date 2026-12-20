import { z } from 'zod';
import { localAccountSchema } from './accounts.js';
import { localCategorySchema } from './categories.js';
import { localGoalSchema } from './goals.js';
import { localIncomeSourceSchema } from './income-sources.js';
import { localPeriodSchema } from './periods.js';
import { localRecurringItemSchema } from './recurring-items.js';
import { isoDateTimeSchema, uuidSchema } from './records.js';
import { localTransactionSchema } from './transactions.js';
import { localUserSettingsSchema } from './user-settings.js';

export const syncTableSchema = z.enum([
  'accounts',
  'categories',
  'transactions',
  'incomeSources',
  'recurringItems',
  'periods',
  'goals',
  'userSettings',
]);

export const syncEntitySchema = z.discriminatedUnion('table', [
  z.object({ table: z.literal('accounts'), record: localAccountSchema }),
  z.object({ table: z.literal('categories'), record: localCategorySchema }),
  z.object({
    table: z.literal('transactions'),
    record: localTransactionSchema,
  }),
  z.object({
    table: z.literal('incomeSources'),
    record: localIncomeSourceSchema,
  }),
  z.object({
    table: z.literal('recurringItems'),
    record: localRecurringItemSchema,
  }),
  z.object({ table: z.literal('periods'), record: localPeriodSchema }),
  z.object({ table: z.literal('goals'), record: localGoalSchema }),
  z.object({
    table: z.literal('userSettings'),
    record: localUserSettingsSchema,
  }),
]);

export const syncOpSchema = z.enum(['upsert', 'delete']);

/**
 * The envelope is validated here; `record` is deliberately opaque so one bad
 * record is rejected individually instead of failing the whole batch.
 */
export const syncPushChangeSchema = z.object({
  table: syncTableSchema,
  op: syncOpSchema.default('upsert'),
  record: z.unknown(),
});

export const syncPushRequestSchema = z.object({
  deviceId: z.string().min(1).optional(),
  changes: z.array(syncPushChangeSchema).min(1).max(500),
});

export const syncPullQuerySchema = z.object({
  cursor: z.number().int().nonnegative().default(0),
  limit: z.number().int().min(1).max(500).default(200),
  tables: z.array(syncTableSchema).min(1).optional(),
});

export const syncPullResponseSchema = z.object({
  changes: z.array(syncEntitySchema),
  cursor: z.number().int().nonnegative(),
  hasMore: z.boolean(),
});

export const syncRejectionReasonSchema = z.enum([
  'invalid',
  'stale',
  'forbidden',
  'missing',
  'conflict',
]);

export const syncRejectionSchema = z.object({
  index: z.number().int().nonnegative(),
  table: z.string(),
  id: uuidSchema.nullable(),
  reason: syncRejectionReasonSchema,
  message: z.string().optional(),
});

export const syncPushResponseSchema = z.object({
  cursor: z.number().int().nonnegative(),
  applied: z.number().int().nonnegative(),
  rejected: z.array(syncRejectionSchema),
});

export const syncCursorSchema = z.object({
  table: syncTableSchema,
  cursor: z.number().int().nonnegative(),
  lastSyncedAt: isoDateTimeSchema.nullable(),
});

export const syncConflictSchema = z.object({
  table: syncTableSchema,
  id: uuidSchema,
  reason: z.enum(['stale', 'missing', 'invalid']),
});

export type SyncTable = z.infer<typeof syncTableSchema>;
export type SyncEntity = z.infer<typeof syncEntitySchema>;
export type SyncOp = z.infer<typeof syncOpSchema>;
export type SyncPushChange = z.infer<typeof syncPushChangeSchema>;
export type SyncPushRequest = z.infer<typeof syncPushRequestSchema>;
export type SyncPullQuery = z.infer<typeof syncPullQuerySchema>;
export type SyncPullResponse = z.infer<typeof syncPullResponseSchema>;
export type SyncRejectionReason = z.infer<typeof syncRejectionReasonSchema>;
export type SyncRejection = z.infer<typeof syncRejectionSchema>;
export type SyncPushResponse = z.infer<typeof syncPushResponseSchema>;
export type SyncCursor = z.infer<typeof syncCursorSchema>;
export type SyncConflict = z.infer<typeof syncConflictSchema>;
