import {
  boolean,
  date,
  index,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { domainColumns } from './columns';

export const periods = pgTable(
  'periods',
  {
    ...domainColumns(),
    label: text('label').notNull(),
    startsOn: date('starts_on').notNull(),
    endsOn: date('ends_on').notNull(),
    isClosed: boolean('is_closed').notNull().default(false),
  },
  (t) => [
    uniqueIndex('periods_user_start_uq').on(t.userId, t.startsOn),
    index('periods_user_version_idx').on(t.userId, t.serverVersion),
  ],
);
