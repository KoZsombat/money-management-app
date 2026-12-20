import { boolean, index, integer, pgTable, text } from 'drizzle-orm/pg-core';
import { domainColumns } from './columns';
import { cadence } from './enums';

export const incomeSources = pgTable(
  'income_sources',
  {
    ...domainColumns(),
    name: text('name').notNull(),
    amountMinor: integer('amount_minor').notNull().default(0),
    currency: text('currency').notNull().default('HUF'),
    cadence: cadence('cadence').notNull().default('monthly'),
    isActive: boolean('is_active').notNull().default(true),
  },
  (t) => [
    index('income_sources_user_version_idx').on(t.userId, t.serverVersion),
  ],
);
