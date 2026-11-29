import {
  date,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { accounts } from './accounts';
import { domainColumns } from './columns';
import { txSource } from './enums';

export const transactions = pgTable(
  'transactions',
  {
    ...domainColumns(),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'restrict' }),
    categoryKey: text('category_key').notNull(),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull().default('HUF'),
    occurredOn: date('occurred_on').notNull(),
    merchant: text('merchant'),
    note: text('note'),
    source: txSource('source').notNull().default('manual'),
    importHash: text('import_hash'),
  },
  (t) => [
    index('tx_user_version_idx').on(t.userId, t.serverVersion),
    index('tx_user_date_idx').on(t.userId, t.occurredOn),
    index('tx_user_account_idx').on(t.userId, t.accountId, t.occurredOn),
    uniqueIndex('tx_user_import_hash_uq').on(t.userId, t.importHash),
  ],
);
