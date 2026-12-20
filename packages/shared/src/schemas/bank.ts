import { z } from 'zod';
import { categoryKindSchema, currencySchema } from './enums.js';
import { isoDateSchema, moneyMinorSchema } from './records.js';

/** Provider-neutral open-banking contracts shared by the API and web app. */
export const bankProviderSchema = z.enum(['gocardless']);

export const bankStatusSchema = z.object({
  configured: z.boolean(),
  provider: bankProviderSchema.nullable(),
});

export const bankInstitutionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  bic: z.string().nullable().default(null),
  logo: z.string().nullable().default(null),
});

export const bankRequisitionInputSchema = z.object({
  institutionId: z.string().min(1),
  redirectUrl: z.url(),
});

export const bankRequisitionSchema = z.object({
  id: z.string().min(1),
  link: z.url(),
  status: z.string().nullable().default(null),
});

export const bankAccountSchema = z.object({
  id: z.string().min(1),
  name: z.string().nullable(),
  iban: z.string().nullable(),
  currency: currencySchema,
  balanceMinor: moneyMinorSchema.nullable(),
});

export const bankImportedTransactionSchema = z.object({
  externalId: z.string().min(1),
  occurredOn: isoDateSchema,
  amountMinor: moneyMinorSchema,
  currency: currencySchema,
  kind: categoryKindSchema,
  merchant: z.string().nullable(),
  note: z.string().nullable(),
  importHash: z.string().min(1),
});

export const bankSyncResponseSchema = z.object({
  accounts: z.array(bankAccountSchema),
  transactions: z.array(bankImportedTransactionSchema),
});

export const bankSyncRequestSchema = z.object({
  requisitionId: z.string().min(1),
});

export type BankProvider = z.infer<typeof bankProviderSchema>;
export type BankStatus = z.infer<typeof bankStatusSchema>;
export type BankInstitution = z.infer<typeof bankInstitutionSchema>;
export type BankRequisitionInput = z.infer<typeof bankRequisitionInputSchema>;
export type BankRequisition = z.infer<typeof bankRequisitionSchema>;
export type BankAccount = z.infer<typeof bankAccountSchema>;
export type BankImportedTransaction = z.infer<
  typeof bankImportedTransactionSchema
>;
export type BankSyncResponse = z.infer<typeof bankSyncResponseSchema>;
export type BankSyncRequest = z.infer<typeof bankSyncRequestSchema>;
