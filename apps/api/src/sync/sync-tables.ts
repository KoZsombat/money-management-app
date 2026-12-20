import {
  localAccountSchema,
  localCategorySchema,
  localGoalSchema,
  localIncomeSourceSchema,
  localPeriodSchema,
  localRecurringItemSchema,
  localTransactionSchema,
  localUserSettingsSchema,
  type SyncTable,
} from '@mm/shared';
import type { z } from 'zod';

export type SyncField = {
  readonly local: string;
  readonly column: string;
};

export type SyncTableDef = {
  readonly dbName: string;
  readonly schema: z.ZodType<unknown>;
  readonly fields: readonly SyncField[];
  readonly accountIdField?: string;
};

const field = (local: string, column = local): SyncField => ({ local, column });

export const SYNC_TABLE_DEFS: Record<SyncTable, SyncTableDef> = {
  accounts: {
    dbName: 'accounts',
    schema: localAccountSchema,
    fields: [
      field('name'),
      field('type'),
      field('currency'),
      field('openingBalanceMinor', 'opening_balance_minor'),
      field('isArchived', 'is_archived'),
    ],
  },
  categories: {
    dbName: 'categories',
    schema: localCategorySchema,
    fields: [
      field('key'),
      field('name'),
      field('kind'),
      field('icon'),
      field('color'),
      field('sortOrder', 'sort_order'),
      field('isArchived', 'is_archived'),
    ],
  },
  transactions: {
    dbName: 'transactions',
    schema: localTransactionSchema,
    accountIdField: 'accountId',
    fields: [
      field('accountId', 'account_id'),
      field('categoryKey', 'category_key'),
      field('amountMinor', 'amount_minor'),
      field('currency'),
      field('occurredOn', 'occurred_on'),
      field('merchant'),
      field('note'),
      field('source'),
      field('importHash', 'import_hash'),
      // `kind` is client-only; the server derives it from the category.
    ],
  },
  incomeSources: {
    dbName: 'income_sources',
    schema: localIncomeSourceSchema,
    fields: [
      field('name'),
      field('amountMinor', 'amount_minor'),
      field('currency'),
      field('cadence'),
      field('isActive', 'is_active'),
    ],
  },
  recurringItems: {
    dbName: 'recurring_items',
    schema: localRecurringItemSchema,
    accountIdField: 'accountId',
    fields: [
      field('name'),
      field('kind'),
      field('accountId', 'account_id'),
      field('categoryKey', 'category_key'),
      field('amountMinor', 'amount_minor'),
      field('currency'),
      field('cadence'),
      field('startsOn', 'starts_on'),
      field('endsOn', 'ends_on'),
      field('nextDueOn', 'next_due_on'),
      field('isActive', 'is_active'),
    ],
  },
  periods: {
    dbName: 'periods',
    schema: localPeriodSchema,
    fields: [
      field('label'),
      field('startsOn', 'starts_on'),
      field('endsOn', 'ends_on'),
      field('isClosed', 'is_closed'),
    ],
  },
  goals: {
    dbName: 'goals',
    schema: localGoalSchema,
    fields: [
      field('name'),
      field('targetAmountMinor', 'target_amount_minor'),
      field('currentAmountMinor', 'current_amount_minor'),
      field('currency'),
      field('targetDate', 'target_date'),
      field('status'),
    ],
  },
  userSettings: {
    dbName: 'user_settings',
    schema: localUserSettingsSchema,
    fields: [
      field('currency'),
      field('locale'),
      field('timezone'),
      field('weekStartsOn', 'week_starts_on'),
      field('monthStartsOn', 'month_starts_on'),
    ],
  },
};

export const SYNC_TABLES = Object.keys(SYNC_TABLE_DEFS) as SyncTable[];
