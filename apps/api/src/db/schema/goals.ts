import { date, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { domainColumns } from './columns';
import { goalStatus } from './enums';

export const goals = pgTable(
  'goals',
  {
    ...domainColumns(),
    name: text('name').notNull(),
    targetAmountMinor: integer('target_amount_minor').notNull(),
    currentAmountMinor: integer('current_amount_minor').notNull().default(0),
    currency: text('currency').notNull().default('HUF'),
    targetDate: date('target_date'),
    status: goalStatus('status').notNull().default('active'),
  },
  (t) => [index('goals_user_version_idx').on(t.userId, t.serverVersion)],
);
