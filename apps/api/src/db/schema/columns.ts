import { sql } from 'drizzle-orm';
import { bigint, pgSequence, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';

/**
 * One global sequence for every sync table. A single monotonically increasing
 * cursor only works if `serverVersion` values are comparable across tables, so
 * all domain tables draw from this sequence instead of per-table bigserial
 * sequences.
 */
export const syncVersionSeq = pgSequence('sync_version_seq');

/**
 * Columns every domain table carries. `serverVersion` is a global sync cursor;
 * a database trigger bumps it from `sync_version_seq` on every update.
 */
export function domainColumns() {
  return {
    id: uuid('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    serverVersion: bigint('server_version', { mode: 'number' })
      .notNull()
      .default(sql`nextval('sync_version_seq')`),
  };
}
