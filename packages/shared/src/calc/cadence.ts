import type { Cadence } from '../schemas/enums.js';
import { addDays, addMonths } from './dates.js';

const AVG_WEEKS_PER_MONTH = 52 / 12;

/** Normalises one charge to a monthly minor-unit equivalent. Irregular = 0. */
export function normalizeMonthly(
  amountMinor: number,
  cadence: Cadence,
): number {
  switch (cadence) {
    case 'weekly':
      return Math.round(amountMinor * AVG_WEEKS_PER_MONTH);
    case 'biweekly':
      return Math.round(amountMinor * (AVG_WEEKS_PER_MONTH / 2));
    case 'monthly':
      return amountMinor;
    case 'quarterly':
      return Math.round(amountMinor / 3);
    case 'semiannual':
      return Math.round(amountMinor / 6);
    case 'yearly':
      return Math.round(amountMinor / 12);
    case 'irregular':
      return 0;
  }
}

export function advanceByCadence(iso: string, cadence: Cadence): string {
  switch (cadence) {
    case 'weekly':
      return addDays(iso, 7);
    case 'biweekly':
      return addDays(iso, 14);
    case 'monthly':
      return addMonths(iso, 1);
    case 'quarterly':
      return addMonths(iso, 3);
    case 'semiannual':
      return addMonths(iso, 6);
    case 'yearly':
      return addMonths(iso, 12);
    case 'irregular':
      return addMonths(iso, 1);
  }
}

/**
 * Occurrence dates inside `[today, today + windowDays]` plus one overdue date
 * when the stored due date is already in the past. Irregular bills reserve
 * their single due date only.
 */
export function occurrencesWithin(
  dueOn: string,
  cadence: Cadence,
  today: string,
  windowDays = 30,
): string[] {
  const end = addDays(today, windowDays);
  if (dueOn > end) return [];
  if (cadence === 'irregular') return [dueOn];

  const result: string[] = [];
  if (dueOn < today) result.push(dueOn);

  let current = dueOn;
  for (let guard = 0; guard < 500; guard += 1) {
    if (current > end) break;
    if (current >= today) result.push(current);
    const next = advanceByCadence(current, cadence);
    if (next === current) break;
    current = next;
  }
  return result;
}

/** The next due date strictly after `today` once the current cycle is paid. */
export function nextDueAfterPaid(
  dueOn: string,
  cadence: Cadence,
  today: string,
): string {
  let current = advanceByCadence(dueOn, cadence);
  for (let guard = 0; guard < 500 && current <= today; guard += 1) {
    const next = advanceByCadence(current, cadence);
    if (next === current) break;
    current = next;
  }
  return current;
}
