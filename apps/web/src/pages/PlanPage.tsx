import { useTranslation } from 'react-i18next';
import { CategoryIcon } from '../components/CategoryIcon';
import {
  PageHeader,
  Section,
  labelClass,
} from '../components/ui';
import { useFormat } from '../lib/format';
import { MOCK_PERIOD_PLANS } from '../lib/mock-data';

export default function PlanPage() {
  const { t } = useTranslation('plan');
  const format = useFormat();

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      {MOCK_PERIOD_PLANS.map((plan, index) => {
        const { period, summary, bigCosts } = plan;

        return (
          <Section
            key={period.id}
            title={period.label}
            hint={format.monthRange(period.startsOn, period.endsOn)}
            aside={
              <span className="border-2 border-black px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
                {index === 0 ? t('current') : t('upcoming')}
              </span>
            }
          >
            <dl className="grid gap-3 border-b-2 border-black pb-4 sm:grid-cols-2">
              <div>
                <dt className={labelClass}>{t('totalBigCosts')}</dt>
                <dd className="font-mono text-lg font-bold">
                  {format.money(summary.bigCostsMinor, summary.currency)}
                </dd>
              </div>
              <div>
                <dt className={labelClass}>{t('monthlySetAside')}</dt>
                <dd className="font-mono text-lg font-bold">
                  {format.money(
                    summary.monthlySetAsideMinor,
                    summary.currency,
                  )}
                </dd>
                <p className="text-[11px]">
                  {t('months', { count: summary.months })}
                </p>
              </div>
              <div>
                <dt className={labelClass}>{t('periodIncome')}</dt>
                <dd className="font-mono text-lg font-bold">
                  {format.money(summary.incomeMinor, summary.currency)}
                </dd>
              </div>
              <div>
                <dt className={labelClass}>{t('remaining')}</dt>
                <dd className="font-mono text-lg font-bold">
                  {format.money(summary.remainingMinor, summary.currency)}
                </dd>
              </div>
            </dl>

            <h3 className="mt-4 text-xs font-bold uppercase tracking-widest">
              {t('bigCosts')}
            </h3>
            {bigCosts.length === 0 ? (
              <p className="mt-2 text-sm">{t('noBigCosts')}</p>
            ) : (
              <ul className="mt-1">
                {bigCosts.map((cost) => (
                  <li
                    key={cost.id}
                    className="flex items-center justify-between gap-3 border-b border-black py-2 last:border-0"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <CategoryIcon categoryKey={cost.categoryKey} />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">
                          {cost.name}
                        </p>
                        <p className="text-xs">
                          {t('due', { date: format.date(cost.dueOn) })} ·{' '}
                          {cost.isPaid ? t('paid') : t('unpaid')}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-sm">
                      {format.money(cost.amountMinor, cost.currency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        );
      })}
    </div>
  );
}
