import { z } from 'zod';
import { cadenceSchema, currencySchema } from './enums.js';
import {
  localRecordSchema,
  moneyMinorSchema,
  serverRecordSchema,
} from './records.js';

const incomeSourceFields = {
  name: z.string().trim().min(1),
  amountMinor: moneyMinorSchema.default(0),
  currency: currencySchema.default('HUF'),
  cadence: cadenceSchema.default('monthly'),
  isActive: z.boolean().default(true),
};

export const localIncomeSourceSchema =
  localRecordSchema.extend(incomeSourceFields);
export const incomeSourceSchema =
  serverRecordSchema.extend(incomeSourceFields);
export const incomeSourceInputSchema = z.object(incomeSourceFields);

export type LocalIncomeSource = z.infer<typeof localIncomeSourceSchema>;
export type IncomeSource = z.infer<typeof incomeSourceSchema>;
export type IncomeSourceInput = z.infer<typeof incomeSourceInputSchema>;
