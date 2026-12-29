import { index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { user } from './auth';

/**
 * Provider requisitions are owned by the signed-in user who created them.
 * Sync only accepts ids recorded here for the caller; deleting the user
 * cascades the mapping away.
 */
export const bankRequisitions = pgTable(
  'bank_requisitions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    institutionId: text('institution_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index('bank_requisitions_user_idx').on(t.userId)],
);
