import type { Currency } from '../schemas/enums.js';
import type { LocalBigCost } from '../schemas/big-costs.js';
import type { LocalIncomeSource } from '../schemas/income-sources.js';
import type { LocalPeriod } from '../schemas/periods.js';
import { normalizeMonthly } from './cadence.js';
import { diffDays } from './dates.js';

export type PeriodSummaryResult = {
  totalBigCostsMinor: number;
  unpaidBigCostsMinor: number;
  monthsInPeriod: number;
  monthsRemaining: number;
  monthlySetAsideMinor: number;
  incomeMinor: number;
  remainingMinor: number;
  currency: Currency;
};

export type PeriodPlanResult = {
  period: LocalPeriod;
  status: 'current' | 'upcoming' | 'past';
  summary: PeriodSummaryResult;
  bigCosts: LocalBigCost[];
};

const DAYS_PER_MONTH = 30.4375;

/**
 * Per-semester plan: total and unpaid big costs, months left, monthly
 * set-aside (spread unpaid big costs across remaining months), period income
 * from active income sources and what is left after big costs.
 */
export function computePeriodPlans(
  periods: LocalPeriod[],
  bigCosts: LocalBigCost[],
  incomeSources: LocalIncomeSource[],
  today: string,
  currency: Currency = 'HUF',
): PeriodPlanResult[] {
  let monthlyIncome = 0;
  for (const source of incomeSources) {
    if (source.deletedAt || !source.isActive) continue;
    monthlyIncome += normalizeMonthly(source.amountMinor, source.cadence);
  }

  const plans: PeriodPlanResult[] = [];
  for (const period of periods) {
    if (period.deletedAt) continue;
    const costs = bigCosts
      .filter((cost) => !cost.deletedAt && cost.periodId === period.id)
      .sort((a, b) => (a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0));

    let totalBigCostsMinor = 0;
    let unpaidBigCostsMinor = 0;
    for (const cost of costs) {
      totalBigCostsMinor += cost.amountMinor;
      if (!cost.isPaid) unpaidBigCostsMinor += cost.amountMinor;
    }

    const monthsInPeriod = Math.max(
      1,
      Math.round(diffDays(period.startsOn, period.endsOn) / DAYS_PER_MONTH),
    );

    let status: PeriodPlanResult['status'];
    if (period.endsOn < today) status = 'past';
    else if (period.startsOn > today) status = 'upcoming';
    else status = 'current';

    let monthsRemaining = 0;
    if (status === 'current') {
      monthsRemaining = Math.max(
        1,
        Math.ceil(diffDays(today, period.endsOn) / DAYS_PER_MONTH),
      );
    } else if (status === 'upcoming') {
      monthsRemaining = monthsInPeriod;
    }

    const monthlySetAsideMinor =
      status === 'past'
        ? 0
        : Math.ceil(unpaidBigCostsMinor / Math.max(1, monthsRemaining));
    const incomeMinor = monthlyIncome * monthsInPeriod;

    plans.push({
      period,
      status,
      summary: {
        totalBigCostsMinor,
        unpaidBigCostsMinor,
        monthsInPeriod,
        monthsRemaining,
        monthlySetAsideMinor,
        incomeMinor,
        remainingMinor: incomeMinor - totalBigCostsMinor,
        currency,
      },
      bigCosts: costs,
    });
  }
  return plans;
}
