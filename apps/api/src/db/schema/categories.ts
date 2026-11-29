import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { domainColumns } from './columns';
import { categoryKind } from './enums';

export const categories = pgTable(
  'categories',
  {
    ...domainColumns(),
    key: text('key').notNull(),
    name: text('name').notNull(),
    kind: categoryKind('kind').notNull().default('expense'),
    icon: text('icon'),
    color: text('color'),
    sortOrder: integer('sort_order').notNull().default(0),
    isArchived: boolean('is_archived').notNull().default(false),
  },
  (t) => [
    uniqueIndex('categories_user_key_uq').on(t.userId, t.key),
    index('categories_user_version_idx').on(t.userId, t.serverVersion),
  ],
);
