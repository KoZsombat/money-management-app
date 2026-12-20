import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './auth';

/**
 * One data-encryption key (DEK) per user. The DEK itself is never stored in
 * clear text: it is wrapped with the server master key and bound to the user
 * id with AES-GCM additional authenticated data.
 *
 * Deleting the user cascades to this row, which permanently removes the only
 * copy of the user's DEK and makes every backup encrypted with it unreadable.
 */
export const userEncryptionKeys = pgTable('user_encryption_keys', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  wrappedKey: text('wrapped_key').notNull(),
  keyVersion: integer('key_version').notNull().default(1),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
});
