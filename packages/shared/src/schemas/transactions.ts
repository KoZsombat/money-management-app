import { z } from 'zod';
import { categoryKindSchema, currencySchema, txSourceSchema } from './enums.js';
import {
  isoDateSchema,
  localRecordSchema,
  moneyMinorSchema,
  serverRecordSchema,
  uuidSchema,
} from './records.js';

const transactionFields = {
  accountId: uuidSchema,
  categoryKey: z.string().trim().min(1),
  amountMinor: moneyMinorSchema,
  currency: currencySchema.default('HUF'),
  occurredOn: isoDateSchema,
  merchant: z.string().trim().min(1).nullable(),
  note: z.string().trim().max(500).nullable(),
  source: txSourceSchema.default('manual'),
  importHash: z.string().nullable(),
};

/**
 * Local rows denormalise `kind` so lists render offline without joining
 * categories. The server derives it from `category_key`.
 */
export const localTransactionSchema = localRecordSchema.extend({
  ...transactionFields,
  kind: categoryKindSchema,
});
export const transactionSchema = serverRecordSchema.extend(transactionFields);

export const transactionInputSchema = z.object({
  accountId: uuidSchema,
  categoryKey: z.string().trim().min(1),
  kind: categoryKindSchema,
  amountMinor: moneyMinorSchema.positive(),
  currency: currencySchema,
  occurredOn: isoDateSchema,
  merchant: z.string().trim().min(1).nullable(),
  note: z.string().trim().max(500).nullable(),
});

export const transactionFilterSchema = z.object({
  kind: categoryKindSchema.optional(),
  categoryKey: z.string().trim().min(1).optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
  query: z.string().trim().default(''),
});

export type LocalTransaction = z.infer<typeof localTransactionSchema>;
export type Transaction = z.infer<typeof transactionSchema>;
export type TransactionInput = z.infer<typeof transactionInputSchema>;
export type TransactionFilter = z.infer<typeof transactionFilterSchema>;
