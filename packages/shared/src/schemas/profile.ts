import { z } from 'zod';
import { currencySchema } from './enums.js';
import { isoDateTimeSchema, moneyMinorSchema } from './records.js';

/** Local onboarding profile; guards the app shell. */
export const profileSchema = z.object({
  balanceMinor: moneyMinorSchema.nonnegative(),
  monthlyIncomeMinor: moneyMinorSchema.nonnegative(),
  monthlyRecurringMinor: moneyMinorSchema.nonnegative(),
  currency: currencySchema,
  updatedAt: isoDateTimeSchema,
});

export const onboardingInputSchema = profileSchema.omit({ updatedAt: true });

export type Profile = z.infer<typeof profileSchema>;
export type OnboardingInput = z.infer<typeof onboardingInputSchema>;
