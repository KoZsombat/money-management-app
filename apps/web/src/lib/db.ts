import Dexie, { type EntityTable } from 'dexie';
import type {
  LocalAccount,
  LocalBigCost,
  LocalCategory,
  LocalGoal,
  LocalIncomeSource,
  LocalPeriod,
  LocalRecurringItem,
  LocalTransaction,
  Profile,
} from '@mm/shared';
import { buildDefaultCategories } from './defaults';

export type ProfileRow = Profile & { id: 'profile' };

export type Prefs = {
  id: 'prefs';
  hiddenAmounts: boolean;
  dismissedDetected: string[];
  updatedAt: string;
};

export const DEFAULT_PREFS: Prefs = {
  id: 'prefs',
  hiddenAmounts: false,
  dismissedDetected: [],
  updatedAt: '',
};

export class AppDatabase extends Dexie {
  accounts!: EntityTable<LocalAccount, 'id'>;
  categories!: EntityTable<LocalCategory, 'id'>;
  transactions!: EntityTable<LocalTransaction, 'id'>;
  recurringItems!: EntityTable<LocalRecurringItem, 'id'>;
  incomeSources!: EntityTable<LocalIncomeSource, 'id'>;
  periods!: EntityTable<LocalPeriod, 'id'>;
  bigCosts!: EntityTable<LocalBigCost, 'id'>;
  goals!: EntityTable<LocalGoal, 'id'>;
  profile!: EntityTable<ProfileRow, 'id'>;
  prefs!: EntityTable<Prefs, 'id'>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({
      accounts: 'id',
      categories: 'id, key, kind',
      transactions: 'id, occurredOn, categoryKey, kind, importHash',
      recurringItems: 'id, nextDueOn',
      incomeSources: 'id',
      periods: 'id, startsOn, endsOn',
      bigCosts: 'id, periodId, dueOn',
      goals: 'id, status',
      profile: 'id',
      prefs: 'id',
    });
  }
}

const databases = new Map<string, AppDatabase>();

/** One local database per authenticated user id; finance data never leaves the device. */
export function getDb(userId: string): AppDatabase {
  let database = databases.get(userId);
  if (!database) {
    database = new AppDatabase(`money_${userId}`);
    databases.set(userId, database);
  }
  return database;
}

export async function ensureSeeded(db: AppDatabase): Promise<void> {
  await db.transaction('rw', db.categories, async () => {
    const count = await db.categories.count();
    if (count === 0) {
      await db.categories.bulkAdd(buildDefaultCategories());
    }
  });
}

export function deleteCachedDb(userId: string): void {
  databases.delete(userId);
}
