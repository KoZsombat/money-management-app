import type { Currency } from '../schemas/enums.js';
import type { LocalGoal } from '../schemas/goals.js';
import { addMonths, diffDays } from './dates.js';

export type GoalMilestone = {
  percent: 25 | 50 | 75 | 100;
  amountMinor: number;
  reached: boolean;
  remainingToMinor: number;
};

export type GoalProgressResult = {
  goalId: string;
  percent: number;
  savedMinor: number;
  targetMinor: number;
  remainingMinor: number;
  achieved: boolean;
  nextMilestone: GoalMilestone | null;
};

export type GoalScenarioKey =
  'current' | 'raiseTen' | 'headStart' | 'delayThree';

export type GoalScenarioResult = {
  key: GoalScenarioKey;
  monthlyMinor: number;
  weeklyMinor: number;
  finishOn: string;
};

export type GoalPlanResult = {
  goalId: string | null;
  targetMinor: number;
  savedMinor: number;
  targetDate: string;
  monthsLeft: number;
  requiredMonthlyMinor: number;
  requiredWeeklyMinor: number;
  achieved: boolean;
  currency: Currency;
  scenarios: GoalScenarioResult[];
};

const MILESTONE_PERCENTS = [25, 50, 75, 100] as const;
const DAYS_PER_MONTH = 30.4375;

function weeklyFromMonthly(monthlyMinor: number): number {
  return Math.ceil((monthlyMinor * 12) / 52);
}

/** 25/50/75/100% milestones with their real amounts and what is still needed. */
export function milestonesFor(
  goal: Pick<LocalGoal, 'targetAmountMinor' | 'currentAmountMinor'>,
): GoalMilestone[] {
  return MILESTONE_PERCENTS.map((percent) => {
    const amountMinor = Math.ceil((goal.targetAmountMinor * percent) / 100);
    return {
      percent,
      amountMinor,
      reached: goal.currentAmountMinor >= amountMinor,
      remainingToMinor: Math.max(0, amountMinor - goal.currentAmountMinor),
    };
  });
}

export function computeGoalProgress(
  goal: Pick<LocalGoal, 'id' | 'targetAmountMinor' | 'currentAmountMinor'>,
): GoalProgressResult {
  const target = goal.targetAmountMinor;
  const saved = goal.currentAmountMinor;
  const achieved = target > 0 ? saved >= target : true;
  const percent =
    target > 0
      ? Math.min(100, Math.max(0, Math.round((saved / target) * 100)))
      : 100;
  const milestones = milestonesFor(goal);
  return {
    goalId: goal.id,
    percent,
    savedMinor: saved,
    targetMinor: target,
    remainingMinor: Math.max(0, target - saved),
    achieved,
    nextMilestone: milestones.find((milestone) => !milestone.reached) ?? null,
  };
}

/**
 * Reverse goal calculator: required monthly/weekly saving for the target date
 * plus four scenarios (current, +10% monthly, 10% head start now, start 3
 * months later). Months are calendar windows (30.4375 days each, rounded up).
 */
export function computeGoalPlan(input: {
  id?: string;
  targetMinor: number;
  savedMinor: number;
  targetDate: string;
  today: string;
  currency?: Currency;
}): GoalPlanResult {
  const targetMinor = Math.max(0, input.targetMinor);
  const savedMinor = Math.max(0, input.savedMinor);
  const remainingMinor = Math.max(0, targetMinor - savedMinor);
  const achieved = remainingMinor === 0;
  const daysLeft = Math.max(0, diffDays(input.today, input.targetDate));
  const monthsLeft =
    daysLeft === 0 ? 0 : Math.max(1, Math.ceil(daysLeft / DAYS_PER_MONTH));
  const effectiveMonths = Math.max(1, monthsLeft);
  const currency = input.currency ?? 'HUF';

  if (achieved) {
    return {
      goalId: input.id ?? null,
      targetMinor,
      savedMinor,
      targetDate: input.targetDate,
      monthsLeft,
      requiredMonthlyMinor: 0,
      requiredWeeklyMinor: 0,
      achieved: true,
      currency,
      scenarios: (
        ['current', 'raiseTen', 'headStart', 'delayThree'] as const
      ).map((key) => ({
        key,
        monthlyMinor: 0,
        weeklyMinor: 0,
        finishOn: input.today,
      })),
    };
  }

  const requiredMonthlyMinor = Math.ceil(remainingMinor / effectiveMonths);
  const requiredWeeklyMinor = weeklyFromMonthly(requiredMonthlyMinor);

  const raisedMonthly = Math.ceil((requiredMonthlyMinor * 11) / 10);
  const monthsAtRaised = Math.max(1, Math.ceil(remainingMinor / raisedMonthly));
  const raisedFinish = addMonths(input.today, monthsAtRaised);
  const raiseFinishOn =
    raisedFinish < input.targetDate ? raisedFinish : input.targetDate;

  const headStartExtra = Math.floor((targetMinor * 10) / 100);
  const savedWithHeadStart = Math.min(targetMinor, savedMinor + headStartExtra);
  const headStartRemaining = Math.max(0, targetMinor - savedWithHeadStart);
  const headStartMonthly = Math.ceil(headStartRemaining / effectiveMonths);

  const delayedMonths = Math.max(1, effectiveMonths - 3);
  const delayedMonthly = Math.ceil(remainingMinor / delayedMonths);

  return {
    goalId: input.id ?? null,
    targetMinor,
    savedMinor,
    targetDate: input.targetDate,
    monthsLeft,
    requiredMonthlyMinor,
    requiredWeeklyMinor,
    achieved: false,
    currency,
    scenarios: [
      {
        key: 'current',
        monthlyMinor: requiredMonthlyMinor,
        weeklyMinor: requiredWeeklyMinor,
        finishOn: input.targetDate,
      },
      {
        key: 'raiseTen',
        monthlyMinor: raisedMonthly,
        weeklyMinor: weeklyFromMonthly(raisedMonthly),
        finishOn: raiseFinishOn,
      },
      {
        key: 'headStart',
        monthlyMinor: headStartMonthly,
        weeklyMinor: weeklyFromMonthly(headStartMonthly),
        finishOn: input.targetDate,
      },
      {
        key: 'delayThree',
        monthlyMinor: delayedMonthly,
        weeklyMinor: weeklyFromMonthly(delayedMonthly),
        finishOn: input.targetDate,
      },
    ],
  };
}
