import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { liveQuery } from 'dexie';
import {
  nextDueAfterPaid,
  todayLocalIso,
  type BankAccount,
  type Cadence,
  type CategoryKind,
  type Currency,
  type EffectiveBill,
  type LocalAccount,
  type LocalBigCost,
  type LocalCategory,
  type LocalGoal,
  type LocalIncomeSource,
  type LocalPeriod,
  type LocalRecurringItem,
  type LocalTransaction,
  type Profile,
} from '@mm/shared';
import {
  DEFAULT_PREFS,
  ensureSeeded,
  getDb,
  type AppDatabase,
  type Prefs,
} from './db';
import { buildDefaultCategories } from './defaults';

export type AppSnapshot = {
  accounts: LocalAccount[];
  categories: LocalCategory[];
  transactions: LocalTransaction[];
  recurringItems: LocalRecurringItem[];
  incomeSources: LocalIncomeSource[];
  periods: LocalPeriod[];
  bigCosts: LocalBigCost[];
  goals: LocalGoal[];
  profile: Profile | null;
  prefs: Prefs;
};

export type ImportRow = {
  occurredOn: string;
  amountMinor: number;
  currency: Currency;
  kind: CategoryKind;
  merchant: string | null;
  note: string | null;
  categoryKey: string;
  importHash: string;
  source: 'manual' | 'csv' | 'bank' | 'parsed';
};

export type NewTransactionInput = {
  kind: CategoryKind;
  amountMinor: number;
  currency: Currency;
  categoryKey: string;
  occurredOn: string;
  merchant: string | null;
  note: string | null;
  source?: 'manual' | 'csv' | 'bank' | 'parsed';
  importHash?: string | null;
};

export type TransactionPatch = Partial<
  Pick<
    LocalTransaction,
    | 'kind'
    | 'amountMinor'
    | 'currency'
    | 'categoryKey'
    | 'occurredOn'
    | 'merchant'
    | 'note'
  >
>;

export type RecurringInput = {
  name: string;
  amountMinor: number;
  currency: Currency;
  cadence: Cadence;
  nextDueOn: string;
  categoryKey: string;
};

export type IncomeSourceInput = {
  name: string;
  amountMinor: number;
  currency: Currency;
  cadence: Cadence;
};

export type BigCostInput = {
  periodId: string;
  name: string;
  amountMinor: number;
  currency: Currency;
  dueOn: string;
  categoryKey: string;
};

export type GoalInput = {
  name: string;
  targetAmountMinor: number;
  currentAmountMinor?: number;
  currency: Currency;
  targetDate: string | null;
};

export type OnboardingInput = {
  balanceMinor: number;
  currency: Currency;
  monthlyIncomeMinor: number;
};

export type ExportBundle = {
  exportedAt: string;
  accounts: LocalAccount[];
  categories: LocalCategory[];
  transactions: LocalTransaction[];
  recurringItems: LocalRecurringItem[];
  incomeSources: LocalIncomeSource[];
  periods: LocalPeriod[];
  bigCosts: LocalBigCost[];
  goals: LocalGoal[];
  profile: Profile | null;
  prefs: Prefs;
};

export type AppActions = {
  completeOnboarding(input: OnboardingInput): Promise<void>;
  createTransaction(
    input: NewTransactionInput,
  ): Promise<{ duplicate: boolean }>;
  updateTransaction(id: string, patch: TransactionPatch): Promise<void>;
  deleteTransaction(id: string): Promise<void>;
  importTransactions(
    rows: ImportRow[],
  ): Promise<{ imported: number; duplicates: number }>;
  applyBankSync(
    accounts: BankAccount[],
    rows: ImportRow[],
  ): Promise<{ imported: number; duplicates: number }>;
  addRecurringItem(input: RecurringInput): Promise<void>;
  updateRecurringItem(
    id: string,
    patch: Partial<
      Pick<
        LocalRecurringItem,
        | 'name'
        | 'amountMinor'
        | 'currency'
        | 'cadence'
        | 'nextDueOn'
        | 'categoryKey'
        | 'isActive'
      >
    >,
  ): Promise<void>;
  deleteRecurringItem(id: string): Promise<void>;
  markBillPaid(bill: EffectiveBill, today: string): Promise<void>;
  addIncomeSource(input: IncomeSourceInput): Promise<void>;
  updateIncomeSource(
    id: string,
    patch: Partial<
      Pick<
        LocalIncomeSource,
        'name' | 'amountMinor' | 'currency' | 'cadence' | 'isActive'
      >
    >,
  ): Promise<void>;
  deleteIncomeSource(id: string): Promise<void>;
  addPeriod(input: {
    label: string;
    startsOn: string;
    endsOn: string;
  }): Promise<void>;
  deletePeriod(id: string): Promise<void>;
  addBigCost(input: BigCostInput): Promise<void>;
  updateBigCost(
    id: string,
    patch: Partial<
      Pick<LocalBigCost, 'name' | 'amountMinor' | 'dueOn' | 'categoryKey'>
    >,
  ): Promise<void>;
  markBigCostPaid(id: string, today: string): Promise<void>;
  deleteBigCost(id: string): Promise<void>;
  addGoal(input: GoalInput): Promise<void>;
  updateGoal(
    id: string,
    patch: Partial<
      Pick<
        LocalGoal,
        | 'name'
        | 'targetAmountMinor'
        | 'currentAmountMinor'
        | 'currency'
        | 'targetDate'
        | 'status'
      >
    >,
  ): Promise<void>;
  contributeToGoal(id: string, amountMinor: number): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  setStartingBalance(amountMinor: number): Promise<void>;
  updatePrefs(
    patch: Partial<Pick<Prefs, 'hiddenAmounts' | 'dismissedDetected'>>,
  ): Promise<void>;
  dismissDetected(key: string): Promise<void>;
  restoreDetected(key: string): Promise<void>;
  exportData(): Promise<ExportBundle>;
  deleteAllData(): Promise<void>;
};

function meta(now = new Date().toISOString()) {
  return { updatedAt: now, deletedAt: null, syncState: 'pending' as const };
}

async function firstAccount(db: AppDatabase): Promise<LocalAccount> {
  const account = await db.accounts.toCollection().first();
  if (!account) throw new Error('no_account');
  return account;
}

async function importRows(
  db: AppDatabase,
  rows: ImportRow[],
): Promise<{ imported: number; duplicates: number }> {
  const account = await firstAccount(db);
  const existing = await db.transactions.toArray();
  const seen = new Set<string>();
  for (const transaction of existing) {
    if (transaction.importHash) seen.add(transaction.importHash);
  }
  const toAdd: LocalTransaction[] = [];
  let duplicates = 0;
  for (const row of rows) {
    if (seen.has(row.importHash)) {
      duplicates += 1;
      continue;
    }
    seen.add(row.importHash);
    toAdd.push({
      ...meta(),
      id: crypto.randomUUID(),
      accountId: account.id,
      categoryKey: row.categoryKey,
      kind: row.kind,
      amountMinor: row.amountMinor,
      currency: row.currency,
      occurredOn: row.occurredOn,
      merchant: row.merchant,
      note: row.note,
      source: row.source,
      importHash: row.importHash,
    });
  }
  if (toAdd.length > 0) await db.transactions.bulkAdd(toAdd);
  return { imported: toAdd.length, duplicates };
}

function createActions(db: AppDatabase): AppActions {
  return {
    async completeOnboarding(input: OnboardingInput): Promise<void> {
      const now = new Date().toISOString();
      await db.transaction(
        'rw',
        db.accounts,
        db.categories,
        db.incomeSources,
        db.profile,
        db.prefs,
        async () => {
          if ((await db.categories.count()) === 0) {
            await db.categories.bulkAdd(buildDefaultCategories(now));
          }
          if (await db.profile.get('profile')) return;
          await db.accounts.add({
            ...meta(now),
            id: crypto.randomUUID(),
            name: 'Main account',
            type: 'bank',
            currency: input.currency,
            openingBalanceMinor: input.balanceMinor,
            isArchived: false,
          });
          if (input.monthlyIncomeMinor > 0) {
            await db.incomeSources.add({
              ...meta(now),
              id: crypto.randomUUID(),
              name: 'Monthly income',
              amountMinor: input.monthlyIncomeMinor,
              currency: input.currency,
              cadence: 'monthly',
              isActive: true,
            });
          }
          await db.profile.put({
            id: 'profile',
            balanceMinor: input.balanceMinor,
            monthlyIncomeMinor: input.monthlyIncomeMinor,
            monthlyRecurringMinor: 0,
            currency: input.currency,
            updatedAt: now,
          });
          if (!(await db.prefs.get('prefs'))) {
            await db.prefs.put({ ...DEFAULT_PREFS, updatedAt: now });
          }
        },
      );
    },

    async createTransaction(
      input: NewTransactionInput,
    ): Promise<{ duplicate: boolean }> {
      const account = await firstAccount(db);
      if (input.importHash) {
        const existing = await db.transactions
          .filter((tx) => tx.importHash === input.importHash)
          .count();
        if (existing > 0) return { duplicate: true };
      }
      await db.transactions.add({
        ...meta(),
        id: crypto.randomUUID(),
        accountId: account.id,
        categoryKey: input.categoryKey,
        kind: input.kind,
        amountMinor: input.amountMinor,
        currency: input.currency,
        occurredOn: input.occurredOn,
        merchant: input.merchant,
        note: input.note,
        source: input.source ?? 'manual',
        importHash: input.importHash ?? null,
      });
      return { duplicate: false };
    },

    async updateTransaction(
      id: string,
      patch: TransactionPatch,
    ): Promise<void> {
      await db.transactions.update(id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    },

    async deleteTransaction(id: string): Promise<void> {
      await db.transactions.delete(id);
    },

    async importTransactions(
      rows: ImportRow[],
    ): Promise<{ imported: number; duplicates: number }> {
      return importRows(db, rows);
    },

    /**
     * Stores synced bank accounts and transactions locally. Imported bank rows
     * belong to the primary account; the first synced account re-bases that
     * account's opening balance so recorded balance matches the bank after the
     * imported rows are applied. Additional synced accounts are stored with
     * their reported balance. Single-currency only.
     */
    async applyBankSync(
      accounts: BankAccount[],
      rows: ImportRow[],
    ): Promise<{ imported: number; duplicates: number }> {
      return db.transaction('rw', db.accounts, db.transactions, async () => {
        const primary = await firstAccount(db);
        const currency = primary.currency;
        if (
          accounts.some((account) => account.currency !== currency) ||
          rows.some((row) => row.currency !== currency)
        ) {
          throw new Error('currency_mismatch');
        }
        const result = await importRows(db, rows);
        const now = new Date().toISOString();
        const allTransactions = await db.transactions.toArray();
        let bankNetMinor = 0;
        for (const transaction of allTransactions) {
          if (transaction.deletedAt || transaction.source !== 'bank') continue;
          bankNetMinor +=
            transaction.kind === 'income'
              ? transaction.amountMinor
              : -transaction.amountMinor;
        }
        for (let index = 0; index < accounts.length; index += 1) {
          const synced = accounts[index]!;
          if (synced.balanceMinor === null) continue;
          if (index === 0) {
            await db.accounts.update(primary.id, {
              openingBalanceMinor: synced.balanceMinor - bankNetMinor,
              updatedAt: now,
            });
            continue;
          }
          const displayName = (
            synced.name ??
            synced.iban ??
            `Bank account ${synced.id.slice(0, 6)}`
          ).trim();
          const existing = (await db.accounts.toArray()).find(
            (account) =>
              account.id !== primary.id && account.name === displayName,
          );
          if (existing) {
            await db.accounts.update(existing.id, {
              openingBalanceMinor: synced.balanceMinor,
              updatedAt: now,
            });
          } else {
            await db.accounts.add({
              ...meta(now),
              id: crypto.randomUUID(),
              name: displayName,
              type: 'bank',
              currency: synced.currency,
              openingBalanceMinor: synced.balanceMinor,
              isArchived: false,
            });
          }
        }
        return result;
      });
    },

    async addRecurringItem(input: RecurringInput): Promise<void> {
      const account = await firstAccount(db);
      await db.recurringItems.add({
        ...meta(),
        id: crypto.randomUUID(),
        name: input.name,
        kind: 'expense',
        accountId: account.id,
        categoryKey: input.categoryKey,
        amountMinor: input.amountMinor,
        currency: input.currency,
        cadence: input.cadence,
        startsOn: todayLocalIso(),
        endsOn: null,
        nextDueOn: input.nextDueOn,
        isActive: true,
      });
    },

    async updateRecurringItem(
      id: string,
      patch: Partial<
        Pick<
          LocalRecurringItem,
          | 'name'
          | 'amountMinor'
          | 'currency'
          | 'cadence'
          | 'nextDueOn'
          | 'categoryKey'
          | 'isActive'
        >
      >,
    ): Promise<void> {
      await db.recurringItems.update(id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    },

    async deleteRecurringItem(id: string): Promise<void> {
      await db.recurringItems.delete(id);
    },

    async markBillPaid(bill: EffectiveBill, today: string): Promise<void> {
      const now = new Date().toISOString();
      await db.transaction(
        'rw',
        db.accounts,
        db.transactions,
        db.recurringItems,
        async () => {
          const account = await firstAccount(db);
          const marker = `bill:${bill.id}:${today}`;
          const already = await db.transactions
            .filter((tx) => tx.importHash === marker)
            .count();
          if (already === 0) {
            await db.transactions.add({
              ...meta(now),
              id: crypto.randomUUID(),
              accountId: account.id,
              categoryKey: bill.categoryKey,
              kind: 'expense',
              amountMinor: bill.amountMinor,
              currency: bill.currency,
              occurredOn: today,
              merchant: bill.name,
              note: null,
              source: 'manual',
              importHash: marker,
            });
          }
          if (bill.source === 'scheduled' && bill.scheduledId) {
            const item = await db.recurringItems.get(bill.scheduledId);
            if (item) {
              await db.recurringItems.update(item.id, {
                nextDueOn: nextDueAfterPaid(
                  item.nextDueOn,
                  item.cadence,
                  today,
                ),
                updatedAt: now,
              });
            }
          }
        },
      );
    },

    async addIncomeSource(input: IncomeSourceInput): Promise<void> {
      await db.incomeSources.add({
        ...meta(),
        id: crypto.randomUUID(),
        name: input.name,
        amountMinor: input.amountMinor,
        currency: input.currency,
        cadence: input.cadence,
        isActive: true,
      });
    },

    async updateIncomeSource(
      id: string,
      patch: Partial<
        Pick<
          LocalIncomeSource,
          'name' | 'amountMinor' | 'currency' | 'cadence' | 'isActive'
        >
      >,
    ): Promise<void> {
      await db.incomeSources.update(id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    },

    async deleteIncomeSource(id: string): Promise<void> {
      await db.incomeSources.delete(id);
    },

    async addPeriod(input: {
      label: string;
      startsOn: string;
      endsOn: string;
    }): Promise<void> {
      await db.periods.add({
        ...meta(),
        id: crypto.randomUUID(),
        label: input.label,
        startsOn: input.startsOn,
        endsOn: input.endsOn,
        isClosed: false,
      });
    },

    async deletePeriod(id: string): Promise<void> {
      await db.transaction('rw', db.periods, db.bigCosts, async () => {
        await db.bigCosts.where('periodId').equals(id).delete();
        await db.periods.delete(id);
      });
    },

    async addBigCost(input: BigCostInput): Promise<void> {
      await db.bigCosts.add({
        ...meta(),
        id: crypto.randomUUID(),
        periodId: input.periodId,
        name: input.name,
        amountMinor: input.amountMinor,
        currency: input.currency,
        dueOn: input.dueOn,
        categoryKey: input.categoryKey,
        isPaid: false,
      });
    },

    async updateBigCost(
      id: string,
      patch: Partial<
        Pick<LocalBigCost, 'name' | 'amountMinor' | 'dueOn' | 'categoryKey'>
      >,
    ): Promise<void> {
      await db.bigCosts.update(id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    },

    async markBigCostPaid(id: string, today: string): Promise<void> {
      await db.transaction(
        'rw',
        db.accounts,
        db.bigCosts,
        db.transactions,
        async () => {
          const cost = await db.bigCosts.get(id);
          if (!cost || cost.isPaid) return;
          const account = await firstAccount(db);
          await db.bigCosts.update(id, {
            isPaid: true,
            updatedAt: new Date().toISOString(),
          });
          await db.transactions.add({
            ...meta(),
            id: crypto.randomUUID(),
            accountId: account.id,
            categoryKey: cost.categoryKey,
            kind: 'expense',
            amountMinor: cost.amountMinor,
            currency: cost.currency,
            occurredOn: today,
            merchant: cost.name,
            note: `Big cost: ${cost.name}`,
            source: 'manual',
            importHash: `bigcost:${cost.id}`,
          });
        },
      );
    },

    async deleteBigCost(id: string): Promise<void> {
      await db.bigCosts.delete(id);
    },

    async addGoal(input: GoalInput): Promise<void> {
      await db.goals.add({
        ...meta(),
        id: crypto.randomUUID(),
        name: input.name,
        targetAmountMinor: input.targetAmountMinor,
        currentAmountMinor: input.currentAmountMinor ?? 0,
        currency: input.currency,
        targetDate: input.targetDate,
        status: 'active',
      });
    },

    async updateGoal(
      id: string,
      patch: Partial<
        Pick<
          LocalGoal,
          | 'name'
          | 'targetAmountMinor'
          | 'currentAmountMinor'
          | 'currency'
          | 'targetDate'
          | 'status'
        >
      >,
    ): Promise<void> {
      await db.goals.update(id, {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
    },

    async contributeToGoal(id: string, amountMinor: number): Promise<void> {
      await db.transaction('rw', db.goals, async () => {
        const goal = await db.goals.get(id);
        if (!goal) return;
        await db.goals.update(id, {
          currentAmountMinor: goal.currentAmountMinor + amountMinor,
          updatedAt: new Date().toISOString(),
        });
      });
    },

    async deleteGoal(id: string): Promise<void> {
      await db.goals.delete(id);
    },

    async setStartingBalance(amountMinor: number): Promise<void> {
      const account = await db.accounts.toCollection().first();
      if (!account) return;
      await db.accounts.update(account.id, {
        openingBalanceMinor: amountMinor,
        updatedAt: new Date().toISOString(),
      });
    },

    async updatePrefs(
      patch: Partial<Pick<Prefs, 'hiddenAmounts' | 'dismissedDetected'>>,
    ): Promise<void> {
      const existing = (await db.prefs.get('prefs')) ?? DEFAULT_PREFS;
      await db.prefs.put({
        ...existing,
        ...patch,
        id: 'prefs',
        updatedAt: new Date().toISOString(),
      });
    },

    async dismissDetected(key: string): Promise<void> {
      const existing = (await db.prefs.get('prefs')) ?? DEFAULT_PREFS;
      if (existing.dismissedDetected.includes(key)) return;
      await db.prefs.put({
        ...existing,
        id: 'prefs',
        dismissedDetected: [...existing.dismissedDetected, key],
        updatedAt: new Date().toISOString(),
      });
    },

    async restoreDetected(key: string): Promise<void> {
      const existing = (await db.prefs.get('prefs')) ?? DEFAULT_PREFS;
      await db.prefs.put({
        ...existing,
        id: 'prefs',
        dismissedDetected: existing.dismissedDetected.filter(
          (item) => item !== key,
        ),
        updatedAt: new Date().toISOString(),
      });
    },

    async exportData(): Promise<ExportBundle> {
      const [
        accounts,
        categories,
        transactions,
        recurringItems,
        incomeSources,
        periods,
        bigCosts,
        goals,
        profileRow,
        prefsRow,
      ] = await Promise.all([
        db.accounts.toArray(),
        db.categories.toArray(),
        db.transactions.toArray(),
        db.recurringItems.toArray(),
        db.incomeSources.toArray(),
        db.periods.toArray(),
        db.bigCosts.toArray(),
        db.goals.toArray(),
        db.profile.get('profile'),
        db.prefs.get('prefs'),
      ]);
      return {
        exportedAt: new Date().toISOString(),
        accounts,
        categories,
        transactions,
        recurringItems,
        incomeSources,
        periods,
        bigCosts,
        goals,
        profile: profileRow ?? null,
        prefs: prefsRow ?? DEFAULT_PREFS,
      };
    },

    async deleteAllData(): Promise<void> {
      await db.transaction(
        'rw',
        [
          db.accounts,
          db.categories,
          db.transactions,
          db.recurringItems,
          db.incomeSources,
          db.periods,
          db.bigCosts,
          db.goals,
          db.profile,
          db.prefs,
        ],
        async () => {
          await Promise.all([
            db.accounts.clear(),
            db.categories.clear(),
            db.transactions.clear(),
            db.recurringItems.clear(),
            db.incomeSources.clear(),
            db.periods.clear(),
            db.bigCosts.clear(),
            db.goals.clear(),
            db.profile.clear(),
            db.prefs.clear(),
          ]);
        },
      );
    },
  };
}

type DataState =
  | { status: 'loading'; data: null; error: null }
  | { status: 'ready'; data: AppSnapshot; error: null }
  | { status: 'error'; data: null; error: string };

type DataContextValue = DataState & { actions: AppActions };

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const [state, setState] = useState<DataState>({
    status: 'loading',
    data: null,
    error: null,
  });
  const db = useMemo(() => getDb(userId), [userId]);
  const actions = useMemo(() => createActions(db), [db]);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe(): void } | undefined;

    const start = async () => {
      try {
        await ensureSeeded(db);
      } catch (error) {
        if (active) {
          setState({
            status: 'error',
            data: null,
            error: error instanceof Error ? error.message : 'seed_failed',
          });
        }
        return;
      }
      if (!active) return;
      const observable = liveQuery(async (): Promise<AppSnapshot> => {
        const [
          accounts,
          categories,
          transactions,
          recurringItems,
          incomeSources,
          periods,
          bigCosts,
          goals,
          profileRow,
          prefsRow,
        ] = await Promise.all([
          db.accounts.toArray(),
          db.categories.toArray(),
          db.transactions.toArray(),
          db.recurringItems.toArray(),
          db.incomeSources.toArray(),
          db.periods.toArray(),
          db.bigCosts.toArray(),
          db.goals.toArray(),
          db.profile.get('profile'),
          db.prefs.get('prefs'),
        ]);
        return {
          accounts,
          categories,
          transactions,
          recurringItems,
          incomeSources,
          periods,
          bigCosts,
          goals,
          profile: profileRow ?? null,
          prefs: prefsRow ?? DEFAULT_PREFS,
        };
      });
      subscription = observable.subscribe({
        next: (snapshot) => {
          if (active)
            setState({ status: 'ready', data: snapshot, error: null });
        },
        error: (error: unknown) => {
          if (active) {
            setState({
              status: 'error',
              data: null,
              error: error instanceof Error ? error.message : 'load_failed',
            });
          }
        },
      });
    };

    void start();
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [db]);

  const value = useMemo(
    () => ({ ...state, actions }) as DataContextValue,
    [state, actions],
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataContextValue {
  const value = useContext(DataContext);
  if (!value) throw new Error('useData must be used inside DataProvider');
  return value;
}

/** For screens rendered behind the profile gate, where local data is ready. */
export function useAppData(): { data: AppSnapshot; actions: AppActions } {
  const value = useData();
  if (value.status !== 'ready' || !value.data) {
    throw new Error('useAppData used before local data is ready');
  }
  return { data: value.data, actions: value.actions };
}
