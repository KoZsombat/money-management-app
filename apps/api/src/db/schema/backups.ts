import {
  bigint,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { user } from './auth';

/**
 * Encrypted point-in-time snapshots of a user's domain data. The payload is
 * AES-GCM ciphertext produced with that user's DEK; the database never holds
 * the plaintext or the key. A row is hard-deleted together with its user.
 */
export const backups = pgTable(
  'backups',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    keyVersion: integer('key_version').notNull(),
    payload: text('payload').notNull(),
    byteSize: bigint('byte_size', { mode: 'number' }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('backups_user_created_idx').on(t.userId, t.createdAt)],
);
