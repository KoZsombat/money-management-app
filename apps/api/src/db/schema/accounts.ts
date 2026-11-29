import { boolean, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { domainColumns } from './columns';
import { accountType } from './enums';

export const accounts = pgTable(
  'accounts',
  {
    ...domainColumns(),
    name: text('name').notNull(),
    type: accountType('type').notNull().default('bank'),
    currency: text('currency').notNull().default('HUF'),
    openingBalanceMinor: integer('opening_balance_minor').notNull().default(0),
    isArchived: boolean('is_archived').notNull().default(false),
  },
  (t) => [index('accounts_user_version_idx').on(t.userId, t.serverVersion)],
);
