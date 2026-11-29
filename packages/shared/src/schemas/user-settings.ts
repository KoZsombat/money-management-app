import { z } from 'zod';
import { currencySchema, languageSchema } from './enums.js';
import { localRecordSchema, serverRecordSchema } from './records.js';

const userSettingsFields = {
  currency: currencySchema.default('HUF'),
  locale: languageSchema.default('en'),
  timezone: z.string().trim().min(1).default('Europe/Budapest'),
  weekStartsOn: z.number().int().min(0).max(6).default(1),
  monthStartsOn: z.number().int().min(1).max(31).default(1),
};

export const localUserSettingsSchema =
  localRecordSchema.extend(userSettingsFields);
export const userSettingsSchema =
  serverRecordSchema.extend(userSettingsFields);
export const userSettingsInputSchema = z.object(userSettingsFields);

export type LocalUserSettings = z.infer<typeof localUserSettingsSchema>;
export type UserSettings = z.infer<typeof userSettingsSchema>;
export type UserSettingsInput = z.infer<typeof userSettingsInputSchema>;
