import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus, Upload } from 'lucide-react';
import {
  filterTransactions,
  transactionTotals,
  type CategoryKind,
} from '@mm/shared';
import { TransactionRow } from '../components/TransactionRow';
import {
  Button,
  Card,
  EmptyState,
  Field,
  LinkButton,
  Notice,
  PageHeader,
  SectionTitle,
} from '../components/ui';
import { useAppData } from '../lib/data';
import { useFormat } from '../lib/format';

type NoticeCode = 'saved' | 'deleted';

export default function TransactionsPage() {
  const { t } = useTranslation('transactions');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const location = useLocation();
  const { data } = useAppData();
  const noticeCode = (location.state as { notice?: NoticeCode } | null)
    ?.notice;

  const [kind, setKind] = useState<'all' | CategoryKind>('all');
  const [categoryKey, setCategoryKey] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [query, setQuery] = useState('');

  const categories = useMemo(
    () => [...data.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    [data.categories],
  );

  const hasFilters =
    kind !== 'all' || categoryKey !== 'all' || from !== '' || to !== '' || query !== '';

  const filtered = filterTransactions(data.transactions, {
    kind,
    categoryKey,
    from: from || undefined,
    to: to || undefined,
    query,
  });
  const totals = transactionTotals(
    filtered,
    data.profile?.currency ?? 'HUF',
  );
  const currency = data.profile?.currency ?? 'HUF';
  const hasAny = data.transactions.length > 0;

  const clearFilters = () => {
    setKind('all');
    setCategoryKey('all');
    setFrom('');
    setTo('');
    setQuery('');
  };

  return (
    <div className="grid gap-4">
      <PageHeader
        title={t('title')}
        subtitle={t('subtitle')}
        action={
          <LinkButton to="/import" icon={<Upload size={16} aria-hidden />}>
            {tc('actions.import')}
          </LinkButton>
        }
      />

      {noticeCode ? (
        <Notice tone="success">{t(`notice.${noticeCode}`)}</Notice>
      ) : null}

      <Card className="p-4">
        <SectionTitle
          title={t('filters')}
          aside={
            <Button
              variant="ghost"
              onClick={clearFilters}
              disabled={!hasFilters}
              data-testid="filter-clear"
            >
              {tc('actions.clear')}
            </Button>
          }
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Field label={t('kind')} htmlFor="filter-kind">
            <select
              id="filter-kind"
              className="input"
              value={kind}
              data-testid="filter-kind"
              onChange={(event) =>
                setKind(event.target.value as 'all' | CategoryKind)
              }
            >
              <option value="all">{tc('ui.all')}</option>
              <option value="expense">{tc('kind.expense')}</option>
              <option value="income">{tc('kind.income')}</option>
            </select>
          </Field>
          <Field label={t('category')} htmlFor="filter-category">
            <select
              id="filter-category"
              className="input"
              value={categoryKey}
              data-testid="filter-category"
              onChange={(event) => setCategoryKey(event.target.value)}
            >
              <option value="all">{tc('ui.all')}</option>
              {categories.map((category) => (
                <option key={category.id} value={category.key}>
                  {tc(`categories.${category.key}`, {
                    defaultValue: category.name,
                  })}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('from')} htmlFor="filter-from">
            <input
              id="filter-from"
              className="input"
              type="date"
              value={from}
              data-testid="filter-from"
              onChange={(event) => setFrom(event.target.value)}
            />
          </Field>
          <Field label={t('to')} htmlFor="filter-to">
            <input
              id="filter-to"
              className="input"
              type="date"
              value={to}
              data-testid="filter-to"
              onChange={(event) => setTo(event.target.value)}
            />
          </Field>
          <Field label={t('search')} htmlFor="filter-search">
            <input
              id="filter-search"
              className="input"
              type="search"
              value={query}
              placeholder={t('searchPlaceholder')}
              data-testid="filter-search"
              onChange={(event) => setQuery(event.target.value)}
            />
          </Field>
        </div>
      </Card>

      <Card className="p-4">
        <dl className="grid divide-y divide-border-subtle sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          <div className="pb-3 sm:pb-0 sm:pr-4">
            <dt className="text-xs text-muted">{tc('ui.total')}</dt>
            <dd className="money mt-1 text-xl font-semibold" data-testid="totals-count">
              {t('records', { count: totals.count })}
            </dd>
          </div>
          <div className="py-3 sm:px-4 sm:py-0">
            <dt className="text-xs text-muted">{t('expenses')}</dt>
            <dd className="money mt-1 text-xl font-semibold" data-testid="totals-expenses">
              {format.money(totals.expensesMinor, currency)}
            </dd>
          </div>
          <div className="pt-3 sm:pl-4 sm:pt-0">
            <dt className="text-xs text-muted">{t('income')}</dt>
            <dd className="money mt-1 text-xl font-semibold text-main" data-testid="totals-income">
              {format.money(totals.incomeMinor, currency)}
            </dd>
          </div>
        </dl>
      </Card>

      <Card className="p-4">
        <SectionTitle
          title={t('listTitle')}
          aside={
            <Link
              to="/transactions/new"
              className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-main underline underline-offset-4"
            >
              <Plus size={14} aria-hidden />
              {t('addManual')}
            </Link>
          }
        />
        {!hasAny ? (
          <EmptyState
            title={t('emptyTitle')}
            body={t('empty')}
            action={
              <LinkButton to="/import" icon={<Upload size={16} aria-hidden />}>
                {tc('actions.import')}
              </LinkButton>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t('noMatchTitle')}
            body={t('noMatch')}
            action={
              <Button variant="secondary" onClick={clearFilters}>
                {tc('actions.clear')}
              </Button>
            }
          />
        ) : (
          <ul data-testid="transactions-list">
            {filtered.map((transaction) => (
              <TransactionRow
                key={transaction.id}
                transaction={transaction}
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
