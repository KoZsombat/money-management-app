import { z } from 'zod';
import { accountTypeSchema, currencySchema } from './enums.js';
import {
  localRecordSchema,
  moneyMinorSchema,
  serverRecordSchema,
} from './records.js';

const accountFields = {
  name: z.string().trim().min(1),
  type: accountTypeSchema.default('bank'),
  currency: currencySchema.default('HUF'),
  openingBalanceMinor: moneyMinorSchema.default(0),
  isArchived: z.boolean().default(false),
};

export const localAccountSchema = localRecordSchema.extend(accountFields);
export const accountSchema = serverRecordSchema.extend(accountFields);
export const accountInputSchema = z.object(accountFields);

export type LocalAccount = z.infer<typeof localAccountSchema>;
export type Account = z.infer<typeof accountSchema>;
export type AccountInput = z.infer<typeof accountInputSchema>;
