import { pgEnum } from 'drizzle-orm/pg-core';

export const accountType = pgEnum('account_type', [
  'cash',
  'bank',
  'card',
  'credit',
  'savings',
  'investment',
  'other',
]);

export const categoryKind = pgEnum('category_kind', ['expense', 'income']);

export const txSource = pgEnum('tx_source', ['manual', 'csv', 'bank']);

export const cadence = pgEnum('cadence', [
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'semiannual',
  'yearly',
  'irregular',
]);

export const recurringKind = pgEnum('recurring_kind', ['expense', 'income']);

export const goalStatus = pgEnum('goal_status', [
  'active',
  'achieved',
  'archived',
]);
