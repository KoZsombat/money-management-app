import { bigserial, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { user } from './auth';

/**
 * Columns every domain table carries. `serverVersion` is a per-table sync
 * cursor; a database trigger bumps it on every update.
 */
export function domainColumns() {
  return {
    id: uuid('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    serverVersion: bigserial('server_version', { mode: 'number' }).notNull(),
  };
}
