import { z } from 'zod';
import { currencySchema } from './enums.js';
import {
  isoDateSchema,
  localRecordSchema,
  moneyMinorSchema,
  uuidSchema,
} from './records.js';

/**
 * Period-scoped planned costs (tuition, deposit, laptop). These live only in
 * the local database today; the API has no matching table yet.
 */
const bigCostFields = {
  periodId: uuidSchema,
  name: z.string().trim().min(1),
  amountMinor: moneyMinorSchema,
  currency: currencySchema.default('HUF'),
  dueOn: isoDateSchema,
  categoryKey: z.string().trim().min(1),
  isPaid: z.boolean().default(false),
};

export const localBigCostSchema = localRecordSchema.extend(bigCostFields);
export const bigCostInputSchema = z.object(bigCostFields);

export type LocalBigCost = z.infer<typeof localBigCostSchema>;
export type BigCostInput = z.infer<typeof bigCostInputSchema>;
