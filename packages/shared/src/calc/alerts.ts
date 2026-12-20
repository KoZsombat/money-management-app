import type { Currency } from '../schemas/enums.js';
import type { LocalTransaction } from '../schemas/transactions.js';
import { diffDays } from './dates.js';
import { normalizeMerchant } from './money.js';
import type { DetectedBill } from './recurring.js';

export type PriceRiseAlert = {
  id: string;
  type: 'price-rise';
  merchant: string;
  oldAmountMinor: number;
  newAmountMinor: number;
  percentIncrease: number;
  occurredOn: string;
};

export type DuplicateChargeAlert = {
  id: string;
  type: 'duplicate-charge';
  merchant: string;
  amountMinor: number;
  currency: Currency;
  dates: string[];
};

export type Alert = PriceRiseAlert | DuplicateChargeAlert;

/**
 * Price-rise alerts come from detected recurring bills whose latest charge is
 * at least 5% above the previous one. Duplicate-charge alerts flag two expense
 * charges with the same merchant + amount within 2 days.
 */
export function findAlerts(
  transactions: LocalTransaction[],
  detectedBills: DetectedBill[],
): Alert[] {
  const alerts: Alert[] = [];

  for (const bill of detectedBills) {
    if (
      !bill.priceIncrease ||
      bill.previousAmountMinor === null ||
      bill.previousAmountMinor <= 0
    ) {
      continue;
    }
    alerts.push({
      id: `price:${bill.key}`,
      type: 'price-rise',
      merchant: bill.name,
      oldAmountMinor: bill.previousAmountMinor,
      newAmountMinor: bill.amountMinor,
      percentIncrease:
        bill.priceIncreasePercent ??
        Math.round(
          ((bill.amountMinor - bill.previousAmountMinor) /
            bill.previousAmountMinor) *
            100,
        ),
      occurredOn: bill.lastChargedOn,
    });
  }

  const groups = new Map<string, LocalTransaction[]>();
  for (const transaction of transactions) {
    if (
      transaction.deletedAt ||
      transaction.kind !== 'expense' ||
      transaction.amountMinor <= 0
    ) {
      continue;
    }
    const merchantKey = normalizeMerchant(
      transaction.merchant ?? transaction.note ?? '',
    );
    if (!merchantKey) continue;
    const key = `${merchantKey}|${transaction.amountMinor}|${transaction.currency}`;
    const list = groups.get(key);
    if (list) list.push(transaction);
    else groups.set(key, [transaction]);
  }

  for (const [key, group] of groups) {
    if (group.length < 2) continue;
    const sorted = [...group].sort((a, b) =>
      a.occurredOn === b.occurredOn ? 0 : a.occurredOn < b.occurredOn ? -1 : 1,
    );
    for (let i = 1; i < sorted.length; i += 1) {
      const first = sorted[i - 1]!;
      const second = sorted[i]!;
      if (diffDays(first.occurredOn, second.occurredOn) <= 2) {
        alerts.push({
          id: `duplicate:${key}:${first.occurredOn}:${second.occurredOn}`,
          type: 'duplicate-charge',
          merchant: second.merchant ?? second.note ?? 'Unknown',
          amountMinor: second.amountMinor,
          currency: second.currency,
          dates: [first.occurredOn, second.occurredOn],
        });
        break;
      }
    }
  }

  return alerts;
}
