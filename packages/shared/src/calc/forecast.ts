import type { LocalBigCost } from '../schemas/big-costs.js';
import type { LocalTransaction } from '../schemas/transactions.js';
import { occurrencesWithin } from './cadence.js';
import { addDays, diffDays, endOfMonth } from './dates.js';
import type { EffectiveBill } from './recurring.js';

export type ForecastResult = {
  endOfMonth: string;
  daysLeft: number;
  averageDailySpendMinor: number;
  billsRemainingMinor: number;
  bigCostsRemainingMinor: number;
  projectedBalanceMinor: number;
  shortfallMinor: number;
  runsOutOn: string | null;
};

/**
 * Projects month-end balance from trailing average daily spend (default 14
 * days), minus bills and unpaid big costs due by month end. No income is
 * added. `runsOutOn` is the projected date the balance hits zero before the
 * month ends.
 */
export function forecastMonthEnd(input: {
  balanceMinor: number;
  transactions: LocalTransaction[];
  bills: EffectiveBill[];
  bigCosts: LocalBigCost[];
  today: string;
  windowDays?: number;
}): ForecastResult {
  const windowDays = input.windowDays ?? 14;
  const end = endOfMonth(input.today);
  const daysLeft = diffDays(input.today, end);
  const start = addDays(input.today, -(windowDays - 1));

  let spent = 0;
  for (const transaction of input.transactions) {
    if (transaction.deletedAt || transaction.kind !== 'expense') continue;
    if (
      transaction.occurredOn < start ||
      transaction.occurredOn > input.today
    ) {
      continue;
    }
    spent += transaction.amountMinor;
  }
  const averageDailySpendMinor = Math.round(spent / windowDays);

  let billsRemainingMinor = 0;
  for (const bill of input.bills) {
    if (!bill.isActive) continue;
    const count = occurrencesWithin(
      bill.nextDueOn,
      bill.cadence,
      input.today,
      daysLeft,
    ).length;
    billsRemainingMinor += bill.amountMinor * count;
  }

  let bigCostsRemainingMinor = 0;
  for (const cost of input.bigCosts) {
    if (cost.deletedAt || cost.isPaid) continue;
    if (cost.dueOn <= end) bigCostsRemainingMinor += cost.amountMinor;
  }

  const projectedBalanceMinor =
    input.balanceMinor -
    averageDailySpendMinor * daysLeft -
    billsRemainingMinor -
    bigCostsRemainingMinor;
  const shortfallMinor = Math.max(0, -projectedBalanceMinor);

  let runsOutOn: string | null = null;
  if (averageDailySpendMinor > 0) {
    const availableForSpending =
      input.balanceMinor - billsRemainingMinor - bigCostsRemainingMinor;
    if (availableForSpending < 0) {
      runsOutOn = input.today;
    } else {
      const daysToEmpty = Math.floor(
        availableForSpending / averageDailySpendMinor,
      );
      if (daysToEmpty < daysLeft) runsOutOn = addDays(input.today, daysToEmpty);
    }
  }

  return {
    endOfMonth: end,
    daysLeft,
    averageDailySpendMinor,
    billsRemainingMinor,
    bigCostsRemainingMinor,
    projectedBalanceMinor,
    shortfallMinor,
    runsOutOn,
  };
}
