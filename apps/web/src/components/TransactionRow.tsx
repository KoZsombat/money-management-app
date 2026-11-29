import type { LocalTransaction } from '@mm/shared';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../lib/format';
import { CategoryIcon } from './CategoryIcon';

export function TransactionRow({
  transaction,
}: {
  transaction: LocalTransaction;
}) {
  const { t } = useTranslation();
  const format = useFormat();

  return (
    <li className="flex items-center justify-between gap-3 border-b border-black py-2 last:border-0">
      <div className="flex min-w-0 items-center gap-3">
        <CategoryIcon categoryKey={transaction.categoryKey} />
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">
            {transaction.merchant ?? t('ui.optional')}
          </p>
          <p className="text-xs">
            {format.date(transaction.occurredOn)} ·{' '}
            {t(`categories.${transaction.categoryKey}`)}
          </p>
        </div>
      </div>
      <span className="shrink-0 font-mono text-sm">
        {format.signedMoney(
          transaction.amountMinor,
          transaction.kind,
          transaction.currency,
        )}
      </span>
    </li>
  );
}
