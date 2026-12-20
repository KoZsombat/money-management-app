import type { LocalTransaction } from '@mm/shared';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../lib/format';
import { CategoryIcon } from './CategoryIcon';

export function TransactionRow({
  transaction,
  masked = false,
}: {
  transaction: LocalTransaction;
  masked?: boolean;
}) {
  const { t } = useTranslation();
  const format = useFormat();
  const categoryLabel = t(`categories.${transaction.categoryKey}`, {
    defaultValue: transaction.categoryKey,
  });

  return (
    <li className="border-b border-border-subtle last:border-0">
      <Link
        to={`/transactions/${transaction.id}/edit`}
        className="flex min-h-[60px] items-center justify-between gap-3 rounded-row py-2.5 transition-colors hover:bg-surface-hover"
      >
        <span className="flex min-w-0 items-center gap-3">
          <CategoryIcon categoryKey={transaction.categoryKey} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-medium text-text">
              {transaction.merchant ?? categoryLabel}
            </span>
            <span className="block text-xs text-muted">
              {format.date(transaction.occurredOn)} · {categoryLabel}
              {transaction.source !== 'manual'
                ? ` · ${t(`source.${transaction.source}`)}`
                : ''}
            </span>
          </span>
        </span>
        <span
          className={`money shrink-0 text-sm font-medium ${
            transaction.kind === 'income' ? 'text-main' : 'text-text'
          }`}
        >
          {masked
            ? '••••'
            : format.signedMoney(
                transaction.amountMinor,
                transaction.kind,
                transaction.currency,
              )}
        </span>
      </Link>
    </li>
  );
}
