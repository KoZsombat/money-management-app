import { z } from 'zod';
import { syncStateSchema } from './enums.js';

export const uuidSchema = z.uuid();
export const isoDateSchema = z.iso.date();
export const isoDateTimeSchema = z.iso.datetime({ offset: true });
export const moneyMinorSchema = z.number().int();

/**
 * Columns every local Dexie row carries. Client ids are UUIDs, soft deletes
 * keep tombstones until the sync client acknowledges them.
 */
export const localRecordFields = {
  id: uuidSchema,
  updatedAt: isoDateTimeSchema,
  deletedAt: isoDateTimeSchema.nullable(),
  syncState: syncStateSchema,
};

/** Columns every server domain row carries, including the sync cursor. */
export const serverRecordFields = {
  id: uuidSchema,
  userId: z.string().min(1),
  createdAt: isoDateTimeSchema,
  updatedAt: isoDateTimeSchema,
  deletedAt: isoDateTimeSchema.nullable(),
  serverVersion: z.number().int().nonnegative(),
};

export const localRecordSchema = z.object(localRecordFields);
export const serverRecordSchema = z.object(serverRecordFields);

export type LocalRecord = z.infer<typeof localRecordSchema>;
export type ServerRecord = z.infer<typeof serverRecordSchema>;
