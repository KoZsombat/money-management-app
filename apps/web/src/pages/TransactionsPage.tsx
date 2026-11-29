import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { TransactionRow } from '../components/TransactionRow';
import {
  Field,
  PageHeader,
  Section,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/ui';
import { useFormat } from '../lib/format';
import {
  MOCK_CATEGORIES,
  MOCK_TRANSACTION_TOTALS,
  MOCK_TRANSACTIONS,
} from '../lib/mock-data';

export default function TransactionsPage() {
  const { t } = useTranslation('transactions');
  const format = useFormat();
  const totals = MOCK_TRANSACTION_TOTALS;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        action={
          <Link className={primaryButtonClass} to="/transactions/new">
            <Plus size={16} aria-hidden />
            {t('actions.addTransaction')}
          </Link>
        }
      />

      <Section
        title={t('filters')}
        aside={
          <button type="button" className={secondaryButtonClass}>
            {t('actions.clear')}
          </button>
        }
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('kind')} htmlFor="filter-kind">
            <select id="filter-kind" className={inputClass} defaultValue="all">
              <option value="all">{t('ui.all')}</option>
              <option value="expense">{t('kind.expense')}</option>
              <option value="income">{t('kind.income')}</option>
            </select>
          </Field>
          <Field label={t('category')} htmlFor="filter-category">
            <select
              id="filter-category"
              className={inputClass}
              defaultValue="all"
            >
              <option value="all">{t('ui.all')}</option>
              {MOCK_CATEGORIES.map((category) => (
                <option key={category.id} value={category.key}>
                  {t(`categories.${category.key}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('from')} htmlFor="filter-from">
            <input
              id="filter-from"
              className={inputClass}
              type="date"
              defaultValue="2026-11-01"
            />
          </Field>
          <Field label={t('to')} htmlFor="filter-to">
            <input
              id="filter-to"
              className={inputClass}
              type="date"
              defaultValue="2026-11-30"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t('search')} htmlFor="filter-search">
              <input
                id="filter-search"
                className={inputClass}
                type="search"
                placeholder={t('searchPlaceholder')}
              />
            </Field>
          </div>
        </div>
      </Section>

      <div className="grid divide-y-2 divide-black border-2 border-black sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0">
        <div className="p-3">
          <p className={labelClass}>{t('ui.total')}</p>
          <p className="mt-1 font-mono text-lg font-bold">
            {totals.count} {t('records')}
          </p>
        </div>
        <div className="p-3">
          <p className={labelClass}>{t('expenses')}</p>
          <p className="mt-1 font-mono text-lg font-bold">
            {format.money(totals.expensesMinor, totals.currency)}
          </p>
        </div>
        <div className="p-3">
          <p className={labelClass}>{t('income')}</p>
          <p className="mt-1 font-mono text-lg font-bold">
            {format.money(totals.incomeMinor, totals.currency)}
          </p>
        </div>
      </div>

      <Section title={t('title')}>
        {MOCK_TRANSACTIONS.length === 0 ? (
          <p className="text-sm">{t('empty')}</p>
        ) : (
          <ul>
            {MOCK_TRANSACTIONS.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
              />
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}
