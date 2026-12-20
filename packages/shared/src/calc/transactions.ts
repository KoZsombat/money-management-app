import type { CategoryKind, Currency } from '../schemas/enums.js';
import type { LocalTransaction } from '../schemas/transactions.js';
import { normalizeText } from './money.js';

export type TransactionFilterInput = {
  kind?: CategoryKind | 'all';
  categoryKey?: string | 'all';
  from?: string;
  to?: string;
  query?: string;
};

export type TransactionTotalsResult = {
  count: number;
  expensesMinor: number;
  incomeMinor: number;
  currency: Currency;
};

export function filterTransactions(
  transactions: LocalTransaction[],
  filter: TransactionFilterInput = {},
): LocalTransaction[] {
  const query = normalizeText(filter.query ?? '');
  return transactions
    .filter((transaction) => {
      if (transaction.deletedAt) return false;
      if (
        filter.kind &&
        filter.kind !== 'all' &&
        transaction.kind !== filter.kind
      ) {
        return false;
      }
      if (
        filter.categoryKey &&
        filter.categoryKey !== 'all' &&
        transaction.categoryKey !== filter.categoryKey
      ) {
        return false;
      }
      if (filter.from && transaction.occurredOn < filter.from) return false;
      if (filter.to && transaction.occurredOn > filter.to) return false;
      if (query) {
        const haystack = normalizeText(
          `${transaction.merchant ?? ''} ${transaction.note ?? ''} ${transaction.categoryKey}`,
        );
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.occurredOn !== b.occurredOn) {
        return a.occurredOn < b.occurredOn ? 1 : -1;
      }
      return a.id < b.id ? 1 : -1;
    });
}

export function transactionTotals(
  transactions: LocalTransaction[],
  currency?: Currency,
): TransactionTotalsResult {
  let count = 0;
  let expensesMinor = 0;
  let incomeMinor = 0;
  let firstCurrency: Currency | undefined;
  for (const transaction of transactions) {
    if (transaction.deletedAt) continue;
    count += 1;
    firstCurrency ??= transaction.currency;
    if (transaction.kind === 'income') incomeMinor += transaction.amountMinor;
    else expensesMinor += transaction.amountMinor;
  }
  return {
    count,
    expensesMinor,
    incomeMinor,
    currency: currency ?? firstCurrency ?? 'HUF',
  };
}
