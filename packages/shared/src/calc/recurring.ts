import type { Cadence, Currency } from '../schemas/enums.js';
import type { LocalRecurringItem } from '../schemas/recurring-items.js';
import type { LocalTransaction } from '../schemas/transactions.js';
import { advanceByCadence } from './cadence.js';
import { diffDays, todayLocalIso } from './dates.js';
import { normalizeMerchant } from './money.js';

export type DetectedBill = {
  id: string;
  key: string;
  name: string;
  categoryKey: string;
  currency: Currency;
  cadence: Cadence;
  amountMinor: number;
  previousAmountMinor: number | null;
  lastChargedOn: string;
  nextDueOn: string;
  occurrences: number;
  priceIncreasePercent: number | null;
  priceIncrease: boolean;
};

export type EffectiveBill = {
  id: string;
  key: string;
  name: string;
  amountMinor: number;
  currency: Currency;
  cadence: Cadence;
  nextDueOn: string;
  categoryKey: string;
  source: 'scheduled' | 'detected';
  isActive: boolean;
  scheduledId?: string;
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
  }
  return sorted[middle] ?? 0;
}

function cadenceForInterval(days: number): Cadence | null {
  if (days >= 5 && days <= 9) return 'weekly';
  if (days >= 11 && days <= 17) return 'biweekly';
  if (days >= 26 && days <= 35) return 'monthly';
  if (days >= 80 && days <= 100) return 'quarterly';
  if (days >= 165 && days <= 200) return 'semiannual';
  if (days >= 345 && days <= 385) return 'yearly';
  return null;
}

/**
 * Majority cadence by interval bucket. A single off-cadence charge (for
 * example an early "mark paid" entry) must not drop a detected subscription;
 * ties go to the bucket with the longer average interval (monthly over weekly).
 */
function cadenceFromIntervals(intervals: number[]): Cadence | null {
  const buckets = new Map<Cadence, { count: number; totalDays: number }>();
  for (const days of intervals) {
    const cadence = cadenceForInterval(days);
    if (!cadence) continue;
    const bucket = buckets.get(cadence) ?? { count: 0, totalDays: 0 };
    bucket.count += 1;
    bucket.totalDays += days;
    buckets.set(cadence, bucket);
  }
  let best: { cadence: Cadence; count: number; average: number } | null = null;
  for (const [cadence, bucket] of buckets) {
    const average = bucket.totalDays / bucket.count;
    if (
      !best ||
      bucket.count > best.count ||
      (bucket.count === best.count && average > best.average)
    ) {
      best = { cadence, count: bucket.count, average };
    }
  }
  if (!best) return null;
  const required = Math.ceil(intervals.length / 2);
  return best.count >= required ? best.cadence : null;
}

/**
 * Finds recurring expense merchants from imported history: stable amount
 * (within tolerance of the median), consistent interval cadence and at least
 * `minOccurrences` charges. Income and deleted rows are ignored. Latest charge
 * drives the amount and projected next due date; a ≥5% rise from the previous
 * charge is flagged.
 */
export function detectRecurring(
  transactions: LocalTransaction[],
  options?: {
    today?: string;
    minOccurrences?: number;
    amountTolerancePct?: number;
  },
): DetectedBill[] {
  const minOccurrences = options?.minOccurrences ?? 2;
  const tolerancePct = options?.amountTolerancePct ?? 25;

  const groups = new Map<string, LocalTransaction[]>();
  for (const transaction of transactions) {
    if (transaction.deletedAt || transaction.kind !== 'expense') continue;
    if (transaction.amountMinor <= 0) continue;
    const key = normalizeMerchant(
      transaction.merchant ?? transaction.note ?? '',
    );
    if (!key) continue;
    const list = groups.get(key);
    if (list) list.push(transaction);
    else groups.set(key, [transaction]);
  }

  const detected: DetectedBill[] = [];
  for (const [key, group] of groups) {
    if (group.length < minOccurrences) continue;
    const txs = [...group].sort((a, b) =>
      a.occurredOn === b.occurredOn ? 0 : a.occurredOn < b.occurredOn ? -1 : 1,
    );

    const amounts = txs.map((tx) => tx.amountMinor);
    const amountMedian = median(amounts);
    if (amountMedian <= 0) continue;
    const tolerance = (amountMedian * tolerancePct) / 100;
    const outlierIndexes = amounts
      .map((amount, index) =>
        Math.abs(amount - amountMedian) > tolerance ? index : -1,
      )
      .filter((index) => index >= 0);
    // One outlier is tolerated only when it is the latest charge (a price rise);
    // varying everyday spend keeps a merchant out of recurring detection.
    if (outlierIndexes.length > 1) continue;
    if (
      outlierIndexes.length === 1 &&
      outlierIndexes[0] !== amounts.length - 1
    ) {
      continue;
    }

    const intervals: number[] = [];
    for (let i = 1; i < txs.length; i += 1) {
      intervals.push(diffDays(txs[i - 1]!.occurredOn, txs[i]!.occurredOn));
    }
    const cadence = cadenceFromIntervals(intervals);
    if (!cadence) continue;

    const latest = txs[txs.length - 1]!;
    const previous = txs.length >= 2 ? txs[txs.length - 2]! : null;
    const previousAmountMinor = previous?.amountMinor ?? null;
    const rawIncrease =
      previousAmountMinor && previousAmountMinor > 0
        ? ((latest.amountMinor - previousAmountMinor) / previousAmountMinor) *
          100
        : null;
    const priceIncrease = rawIncrease !== null && rawIncrease >= 5;
    const priceIncreasePercent =
      rawIncrease !== null ? Math.round(rawIncrease) : null;

    const categoryCounts = new Map<string, number>();
    for (const tx of txs) {
      categoryCounts.set(
        tx.categoryKey,
        (categoryCounts.get(tx.categoryKey) ?? 0) + 1,
      );
    }
    let categoryKey = latest.categoryKey;
    let bestCount = 0;
    for (const [category, count] of categoryCounts) {
      if (count > bestCount) {
        bestCount = count;
        categoryKey = category;
      }
    }

    const name = (latest.merchant ?? latest.note ?? key).trim();
    detected.push({
      id: `detected:${key}`,
      key,
      name,
      categoryKey,
      currency: latest.currency,
      cadence,
      amountMinor: latest.amountMinor,
      previousAmountMinor,
      lastChargedOn: latest.occurredOn,
      nextDueOn: advanceByCadence(latest.occurredOn, cadence),
      occurrences: txs.length,
      priceIncreasePercent,
      priceIncrease,
    });
  }

  return detected.sort((a, b) => a.key.localeCompare(b.key));
}

/**
 * Scheduled expense bills plus detected subscriptions, deduped by merchant key
 * (a scheduled bill wins even when paused), minus dismissed detected keys.
 */
export function mergeEffectiveBills(
  scheduled: LocalRecurringItem[],
  detected: DetectedBill[],
  dismissedKeys: readonly string[],
): EffectiveBill[] {
  const result: EffectiveBill[] = [];
  const scheduledKeys = new Set<string>();
  for (const item of scheduled) {
    if (item.deletedAt || item.kind !== 'expense') continue;
    const key = normalizeMerchant(item.name);
    scheduledKeys.add(key);
    result.push({
      id: item.id,
      key,
      name: item.name,
      amountMinor: item.amountMinor,
      currency: item.currency,
      cadence: item.cadence,
      nextDueOn: item.nextDueOn,
      categoryKey: item.categoryKey,
      source: 'scheduled',
      isActive: item.isActive,
      scheduledId: item.id,
    });
  }
  const dismissed = new Set(dismissedKeys);
  for (const bill of detected) {
    if (dismissed.has(bill.key) || scheduledKeys.has(bill.key)) continue;
    result.push({
      id: bill.id,
      key: bill.key,
      name: bill.name,
      amountMinor: bill.amountMinor,
      currency: bill.currency,
      cadence: bill.cadence,
      nextDueOn: bill.nextDueOn,
      categoryKey: bill.categoryKey,
      source: 'detected',
      isActive: true,
    });
  }
  return result;
}

export function detectedReferenceToday(): string {
  return todayLocalIso();
}
