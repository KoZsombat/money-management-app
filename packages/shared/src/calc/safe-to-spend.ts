import type { Currency } from '../schemas/enums.js';
import type { LocalAccount } from '../schemas/accounts.js';
import type { LocalBigCost } from '../schemas/big-costs.js';
import type { LocalIncomeSource } from '../schemas/income-sources.js';
import type { LocalTransaction } from '../schemas/transactions.js';
import { occurrencesWithin, normalizeMonthly } from './cadence.js';
import { addDays } from './dates.js';
import type { EffectiveBill } from './recurring.js';

export type UpcomingOccurrence = {
  id: string;
  kind: 'recurring' | 'big-cost';
  billId: string;
  name: string;
  amountMinor: number;
  currency: Currency;
  dueOn: string;
  categoryKey: string;
  source: 'scheduled' | 'detected' | 'big-cost';
  overdue: boolean;
};

export type SafeToSpendResult = {
  balanceMinor: number;
  recurringMinor: number;
  bigCostsMinor: number;
  safeToSpendMinor: number;
  currency: Currency;
  windowDays: number;
  dailyAllowanceMinor: number;
  upcoming: UpcomingOccurrence[];
  recurringOccurrences: number;
};

export type MonthlyBaselineResult = {
  monthlyIncomeMinor: number;
  fixedBillsMinor: number;
  setAsideMinor: number;
  leftPerMonthMinor: number;
  currency: Currency;
};

/** Recorded cash only: opening balances + income − expenses (deleted rows out). */
export function computeBalance(
  accounts: LocalAccount[],
  transactions: LocalTransaction[],
): number {
  let balance = 0;
  for (const account of accounts) {
    if (account.deletedAt || account.isArchived) continue;
    balance += account.openingBalanceMinor;
  }
  for (const transaction of transactions) {
    if (transaction.deletedAt) continue;
    balance +=
      transaction.kind === 'income'
        ? transaction.amountMinor
        : -transaction.amountMinor;
  }
  return balance;
}

/**
 * Safe to spend = recorded balance − recurring due in `windowDays` (including
 * overdue unpaid bills) − unpaid big costs due by the window end (including
 * overdue). Expected income is never counted.
 */
export function computeSafeToSpend(input: {
  balanceMinor: number;
  bills: EffectiveBill[];
  bigCosts: LocalBigCost[];
  today: string;
  currency?: Currency;
  windowDays?: number;
}): SafeToSpendResult {
  const windowDays = input.windowDays ?? 30;
  const end = addDays(input.today, windowDays);
  const upcoming: UpcomingOccurrence[] = [];
  let recurringMinor = 0;
  let recurringOccurrences = 0;

  for (const bill of input.bills) {
    if (!bill.isActive) continue;
    for (const dueOn of occurrencesWithin(
      bill.nextDueOn,
      bill.cadence,
      input.today,
      windowDays,
    )) {
      recurringMinor += bill.amountMinor;
      recurringOccurrences += 1;
      upcoming.push({
        id: `${bill.id}@${dueOn}`,
        kind: 'recurring',
        billId: bill.id,
        name: bill.name,
        amountMinor: bill.amountMinor,
        currency: bill.currency,
        dueOn,
        categoryKey: bill.categoryKey,
        source: bill.source,
        overdue: dueOn < input.today,
      });
    }
  }

  let bigCostsMinor = 0;
  for (const cost of input.bigCosts) {
    if (cost.deletedAt || cost.isPaid) continue;
    if (cost.dueOn > end) continue;
    bigCostsMinor += cost.amountMinor;
    upcoming.push({
      id: cost.id,
      kind: 'big-cost',
      billId: cost.id,
      name: cost.name,
      amountMinor: cost.amountMinor,
      currency: cost.currency,
      dueOn: cost.dueOn,
      categoryKey: cost.categoryKey,
      source: 'big-cost',
      overdue: cost.dueOn < input.today,
    });
  }

  upcoming.sort((a, b) => {
    if (a.dueOn !== b.dueOn) return a.dueOn < b.dueOn ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const currency =
    input.currency ??
    upcoming[0]?.currency ??
    input.bills[0]?.currency ??
    input.bigCosts[0]?.currency ??
    'HUF';
  const safeToSpendMinor = input.balanceMinor - recurringMinor - bigCostsMinor;
  const dailyAllowanceMinor =
    safeToSpendMinor > 0 ? Math.floor(safeToSpendMinor / windowDays) : 0;

  return {
    balanceMinor: input.balanceMinor,
    recurringMinor,
    bigCostsMinor,
    safeToSpendMinor,
    currency,
    windowDays,
    dailyAllowanceMinor,
    upcoming,
    recurringOccurrences,
  };
}

/** This month's run-rate: active income − active fixed bills − set-aside. */
export function computeMonthlyBaseline(input: {
  incomeSources: LocalIncomeSource[];
  bills: EffectiveBill[];
  setAsideMinor: number;
  currency?: Currency;
}): MonthlyBaselineResult {
  let monthlyIncomeMinor = 0;
  for (const source of input.incomeSources) {
    if (source.deletedAt || !source.isActive) continue;
    monthlyIncomeMinor += normalizeMonthly(source.amountMinor, source.cadence);
  }
  let fixedBillsMinor = 0;
  for (const bill of input.bills) {
    if (!bill.isActive) continue;
    fixedBillsMinor += normalizeMonthly(bill.amountMinor, bill.cadence);
  }
  return {
    monthlyIncomeMinor,
    fixedBillsMinor,
    setAsideMinor: input.setAsideMinor,
    leftPerMonthMinor:
      monthlyIncomeMinor - fixedBillsMinor - input.setAsideMinor,
    currency:
      input.currency ??
      input.incomeSources[0]?.currency ??
      input.bills[0]?.currency ??
      'HUF',
  };
}
