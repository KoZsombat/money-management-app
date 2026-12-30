import { z } from 'zod';

export const currencySchema = z.enum(['HUF', 'EUR', 'USD']);
export const languageSchema = z.preprocess(
  (value) => (value === 'hu' ? 'en' : value),
  z.enum(['en']),
);

export const accountTypeSchema = z.enum([
  'cash',
  'bank',
  'card',
  'credit',
  'savings',
  'investment',
  'other',
]);

export const categoryKindSchema = z.enum(['expense', 'income']);

export const txSourceSchema = z.enum(['manual', 'csv', 'bank', 'parsed']);

export const cadenceSchema = z.enum([
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'semiannual',
  'yearly',
  'irregular',
]);

export const recurringKindSchema = z.enum(['expense', 'income']);

export const goalStatusSchema = z.enum(['active', 'achieved', 'archived']);

export const syncStateSchema = z.enum(['pending', 'synced']);

export type Currency = z.infer<typeof currencySchema>;
export type Language = z.infer<typeof languageSchema>;
export type AccountType = z.infer<typeof accountTypeSchema>;
export type CategoryKind = z.infer<typeof categoryKindSchema>;
export type TxSource = z.infer<typeof txSourceSchema>;
export type Cadence = z.infer<typeof cadenceSchema>;
export type RecurringKind = z.infer<typeof recurringKindSchema>;
export type GoalStatus = z.infer<typeof goalStatusSchema>;
export type SyncState = z.infer<typeof syncStateSchema>;
