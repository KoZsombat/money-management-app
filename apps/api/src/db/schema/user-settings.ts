import {
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { domainColumns } from './columns';

export const userSettings = pgTable(
  'user_settings',
  {
    ...domainColumns(),
    currency: text('currency').notNull().default('HUF'),
    locale: text('locale').notNull().default('en'),
    timezone: text('timezone').notNull().default('Europe/Budapest'),
    weekStartsOn: integer('week_starts_on').notNull().default(1),
    monthStartsOn: integer('month_starts_on').notNull().default(1),
  },
  (t) => [
    uniqueIndex('user_settings_user_uq').on(t.userId),
    index('user_settings_user_version_idx').on(t.userId, t.serverVersion),
  ],
);
