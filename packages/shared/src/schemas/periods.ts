import { z } from 'zod';
import {
  isoDateSchema,
  localRecordSchema,
  serverRecordSchema,
} from './records.js';

const periodFields = {
  label: z.string().trim().min(1),
  startsOn: isoDateSchema,
  endsOn: isoDateSchema,
  isClosed: z.boolean().default(false),
};

export const localPeriodSchema = localRecordSchema.extend(periodFields);
export const periodSchema = serverRecordSchema.extend(periodFields);
export const periodInputSchema = z.object(periodFields);

export type LocalPeriod = z.infer<typeof localPeriodSchema>;
export type Period = z.infer<typeof periodSchema>;
export type PeriodInput = z.infer<typeof periodInputSchema>;
