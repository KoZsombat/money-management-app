import { z } from 'zod';
import { currencySchema, goalStatusSchema } from './enums.js';
import {
  isoDateSchema,
  localRecordSchema,
  moneyMinorSchema,
  serverRecordSchema,
} from './records.js';

const goalFields = {
  name: z.string().trim().min(1),
  targetAmountMinor: moneyMinorSchema,
  currentAmountMinor: moneyMinorSchema.default(0),
  currency: currencySchema.default('HUF'),
  targetDate: isoDateSchema.nullable(),
  status: goalStatusSchema.default('active'),
};

export const localGoalSchema = localRecordSchema.extend(goalFields);
export const goalSchema = serverRecordSchema.extend(goalFields);
export const goalInputSchema = z.object(goalFields);

export type LocalGoal = z.infer<typeof localGoalSchema>;
export type Goal = z.infer<typeof goalSchema>;
export type GoalInput = z.infer<typeof goalInputSchema>;
