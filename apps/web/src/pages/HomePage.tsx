import { Plus } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CategoryIcon } from '../components/CategoryIcon';
import { TransactionRow } from '../components/TransactionRow';
import {
  PageHeader,
  Row,
  Section,
  linkClass,
  primaryButtonClass,
} from '../components/ui';
import { useFormat } from '../lib/format';
import {
  MOCK_AUTUMN_PERIOD,
  MOCK_RECENT_TRANSACTIONS,
  MOCK_SAFE_TO_SPEND,
  MOCK_UPCOMING_ITEMS,
} from '../lib/mock-data';

export default function HomePage() {
  const { t } = useTranslation('home');
  const format = useFormat();
  const summary = MOCK_SAFE_TO_SPEND;
  const period = MOCK_AUTUMN_PERIOD;

  return (
    <div className="grid gap-4">
      <PageHeader
        title={t('title')}
        subtitle={`${t('currentPeriod')} · ${period.label} · ${format.monthRange(
          period.startsOn,
          period.endsOn,
        )}`}
        action={
          <Link className={primaryButtonClass} to="/transactions/new">
            <Plus size={16} aria-hidden />
            {t('actions.addTransaction')}
          </Link>
        }
      />

      <section className="border-2 border-black bg-white p-4">
        <p className="text-xs font-bold uppercase tracking-widest">
          {t('safeToSpend')}
        </p>
        <p className="mt-1 font-mono text-4xl font-bold tracking-tight">
          {format.money(summary.safeToSpendMinor, summary.currency)}
        </p>
        <p className="mt-2 text-xs">{t('safeToSpendHint')}</p>
        <dl className="mt-4 grid gap-1 border-t-2 border-black pt-3">
          <Row
            label={t('balance')}
            value={format.money(summary.balanceMinor, summary.currency)}
          />
          <Row
            label={t('income')}
            value={`+${format.money(summary.incomeMinor, summary.currency)}`}
          />
          <Row
            label={t('recurring')}
            value={`\u2212${format.money(
              summary.recurringMinor,
              summary.currency,
            )}`}
          />
          <Row
            label={t('bigCosts')}
            value={`\u2212${format.money(
              summary.bigCostsMinor,
              summary.currency,
            )}`}
          />
          <Row
            label={t('safeToSpend')}
            value={format.money(summary.safeToSpendMinor, summary.currency)}
            strong
          />
        </dl>
      </section>

      <Section title={t('upcoming')} hint={t('upcomingHint')}>
        <ul>
          {MOCK_UPCOMING_ITEMS.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 border-b border-black py-2 last:border-0"
            >
              <div className="flex min-w-0 items-center gap-3">
                <CategoryIcon categoryKey={item.categoryKey} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{item.name}</p>
                  <p className="text-xs">
                    {format.date(item.dueOn)} ·{' '}
                    {t(`categories.${item.categoryKey}`)}
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-mono text-sm">
                {`\u2212${format.money(item.amountMinor, item.currency)}`}
              </span>
            </li>
          ))}
        </ul>
      </Section>

      <Section
        title={t('recent')}
        aside={
          <Link className={linkClass} to="/transactions">
            {t('actions.viewAll')}
          </Link>
        }
      >
        {MOCK_RECENT_TRANSACTIONS.length === 0 ? (
          <p className="text-sm">{t('noTransactions')}</p>
        ) : (
          <ul>
            {MOCK_RECENT_TRANSACTIONS.map((transaction) => (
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
