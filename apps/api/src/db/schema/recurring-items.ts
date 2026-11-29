import {
  boolean,
  date,
  index,
  integer,
  pgTable,
  text,
  uuid,
} from 'drizzle-orm/pg-core';
import { accounts } from './accounts';
import { domainColumns } from './columns';
import { cadence, recurringKind } from './enums';

export const recurringItems = pgTable(
  'recurring_items',
  {
    ...domainColumns(),
    name: text('name').notNull(),
    kind: recurringKind('kind').notNull().default('expense'),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    categoryKey: text('category_key').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull().default('HUF'),
    cadence: cadence('cadence').notNull().default('monthly'),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on'),
    nextDueOn: date('next_due_on').notNull(),
    isActive: boolean('is_active').notNull().default(true),
  },
  (t) => [
    index('recurring_items_user_version_idx').on(t.userId, t.serverVersion),
    index('recurring_items_user_due_idx').on(t.userId, t.nextDueOn),
  ],
);
