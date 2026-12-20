import type { LocalCategory } from '@mm/shared';

type DefaultCategory = {
  key: string;
  name: string;
  kind: 'expense' | 'income';
  sortOrder: number;
};

export const DEFAULT_CATEGORY_DEFS: DefaultCategory[] = [
  { key: 'food', name: 'Food', kind: 'expense', sortOrder: 1 },
  { key: 'transport', name: 'Transport', kind: 'expense', sortOrder: 2 },
  { key: 'housing', name: 'Housing', kind: 'expense', sortOrder: 3 },
  { key: 'health', name: 'Health', kind: 'expense', sortOrder: 4 },
  { key: 'study', name: 'Study', kind: 'expense', sortOrder: 5 },
  { key: 'fun', name: 'Fun', kind: 'expense', sortOrder: 6 },
  { key: 'other', name: 'Other', kind: 'expense', sortOrder: 7 },
  { key: 'salary', name: 'Salary', kind: 'income', sortOrder: 8 },
  { key: 'gift', name: 'Gift', kind: 'income', sortOrder: 9 },
  { key: 'refund', name: 'Refund', kind: 'income', sortOrder: 10 },
];

export function buildDefaultCategories(
  now = new Date().toISOString(),
): LocalCategory[] {
  return DEFAULT_CATEGORY_DEFS.map((definition) => ({
    id: crypto.randomUUID(),
    updatedAt: now,
    deletedAt: null,
    syncState: 'pending',
    key: definition.key,
    name: definition.name,
    kind: definition.kind,
    icon: null,
    color: null,
    sortOrder: definition.sortOrder,
    isArchived: false,
  }));
}
