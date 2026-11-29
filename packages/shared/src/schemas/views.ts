import { z } from 'zod';
import { localBigCostSchema } from './big-costs.js';
import { currencySchema } from './enums.js';
import { localGoalSchema } from './goals.js';
import { localPeriodSchema } from './periods.js';
import {
  isoDateSchema,
  moneyMinorSchema,
  uuidSchema,
} from './records.js';

/** Home safe-to-spend card. Values come from the mock fixture for now. */
export const safeToSpendSummarySchema = z.object({
  balanceMinor: moneyMinorSchema,
  incomeMinor: moneyMinorSchema,
  recurringMinor: moneyMinorSchema,
  bigCostsMinor: moneyMinorSchema,
  safeToSpendMinor: moneyMinorSchema,
  currency: currencySchema,
});

export const upcomingItemKindSchema = z.enum(['recurring', 'big-cost']);

export const upcomingItemSchema = z.object({
  id: uuidSchema,
  kind: upcomingItemKindSchema,
  name: z.string().trim().min(1),
  amountMinor: moneyMinorSchema,
  currency: currencySchema,
  dueOn: isoDateSchema,
  categoryKey: z.string().trim().min(1),
});

export const transactionTotalsSchema = z.object({
  count: z.number().int().nonnegative(),
  expensesMinor: moneyMinorSchema,
  incomeMinor: moneyMinorSchema,
  currency: currencySchema,
});

export const goalProgressSchema = z.object({
  goalId: uuidSchema,
  percent: z.number().min(0).max(100),
});

export const goalScenarioKeySchema = z.enum([
  'current',
  'raiseTen',
  'headStart',
  'delayThree',
]);

export const goalScenarioSchema = z.object({
  key: goalScenarioKeySchema,
  monthlyMinor: moneyMinorSchema,
  finishOn: isoDateSchema,
});

export const goalPlanSchema = z.object({
  goalId: uuidSchema,
  targetMinor: moneyMinorSchema,
  savedMinor: moneyMinorSchema,
  targetDate: isoDateSchema,
  monthsLeft: z.number().int().nonnegative(),
  requiredMonthlyMinor: moneyMinorSchema,
  requiredWeeklyMinor: moneyMinorSchema,
  currency: currencySchema,
  scenarios: z.array(goalScenarioSchema),
});

export const periodPlanSummarySchema = z.object({
  bigCostsMinor: moneyMinorSchema,
  monthlySetAsideMinor: moneyMinorSchema,
  months: z.number().int().nonnegative(),
  incomeMinor: moneyMinorSchema,
  remainingMinor: moneyMinorSchema,
  currency: currencySchema,
});

export const goalCardSchema = z.object({
  goal: localGoalSchema,
  progress: goalProgressSchema,
});

export const periodPlanSchema = z.object({
  period: localPeriodSchema,
  summary: periodPlanSummarySchema,
  bigCosts: z.array(localBigCostSchema),
});

export type SafeToSpendSummary = z.infer<typeof safeToSpendSummarySchema>;
export type UpcomingItemKind = z.infer<typeof upcomingItemKindSchema>;
export type UpcomingItem = z.infer<typeof upcomingItemSchema>;
export type TransactionTotals = z.infer<typeof transactionTotalsSchema>;
export type GoalProgress = z.infer<typeof goalProgressSchema>;
export type GoalScenarioKey = z.infer<typeof goalScenarioKeySchema>;
export type GoalScenario = z.infer<typeof goalScenarioSchema>;
export type GoalPlan = z.infer<typeof goalPlanSchema>;
export type PeriodPlanSummary = z.infer<typeof periodPlanSummarySchema>;
export type GoalCard = z.infer<typeof goalCardSchema>;
export type PeriodPlan = z.infer<typeof periodPlanSchema>;
