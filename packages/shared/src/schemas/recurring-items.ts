import { z } from 'zod';
import {
  cadenceSchema,
  currencySchema,
  recurringKindSchema,
} from './enums.js';
import {
  isoDateSchema,
  localRecordSchema,
  moneyMinorSchema,
  serverRecordSchema,
  uuidSchema,
} from './records.js';

const recurringItemFields = {
  name: z.string().trim().min(1),
  kind: recurringKindSchema.default('expense'),
  accountId: uuidSchema,
  categoryKey: z.string().trim().min(1),
  amountMinor: moneyMinorSchema,
  currency: currencySchema.default('HUF'),
  cadence: cadenceSchema.default('monthly'),
  startsOn: isoDateSchema,
  endsOn: isoDateSchema.nullable(),
  nextDueOn: isoDateSchema,
  isActive: z.boolean().default(true),
};

export const localRecurringItemSchema =
  localRecordSchema.extend(recurringItemFields);
export const recurringItemSchema =
  serverRecordSchema.extend(recurringItemFields);
export const recurringItemInputSchema = z.object(recurringItemFields);

export type LocalRecurringItem = z.infer<typeof localRecurringItemSchema>;
export type RecurringItem = z.infer<typeof recurringItemSchema>;
export type RecurringItemInput = z.infer<typeof recurringItemInputSchema>;
