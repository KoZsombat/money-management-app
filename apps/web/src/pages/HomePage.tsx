import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  Eye,
  EyeOff,
  Plus,
  Target,
  TrendingUp,
  Upload,
} from 'lucide-react';
import {
  checkAffordability,
  computeBalance,
  computeMonthlyBaseline,
  computePeriodPlans,
  computeSafeToSpend,
  detectRecurring,
  filterTransactions,
  findAlerts,
  forecastMonthEnd,
  mergeEffectiveBills,
  parseAmountToMinor,
  todayLocalIso,
  type Currency,
} from '@mm/shared';
import {
  SafeSpendGauge,
  type SafeSpendStatus,
} from '../components/SafeSpendGauge';
import { TransactionRow } from '../components/TransactionRow';
import {
  Button,
  Card,
  EmptyState,
  LinkButton,
  PageHeader,
  SectionTitle,
} from '../components/ui';
import { useAppData } from '../lib/data';
import { useFormat } from '../lib/format';

const WINDOW_DAYS = 30;

export default function HomePage() {
  const { t } = useTranslation('home');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const { data, actions } = useAppData();
  const [affordInput, setAffordInput] = useState('');
  const [affordError, setAffordError] = useState<string | null>(null);
  const [affordAmount, setAffordAmount] = useState<number | null>(null);

  const today = todayLocalIso();
  const currency: Currency =
    data.profile?.currency ?? data.accounts[0]?.currency ?? 'HUF';
  const hidden = data.prefs.hiddenAmounts;

  const balanceMinor = computeBalance(data.accounts, data.transactions);
  const detected = detectRecurring(data.transactions, { today });
  const effectiveBills = mergeEffectiveBills(
    data.recurringItems,
    detected,
    data.prefs.dismissedDetected,
  );
  const safe = computeSafeToSpend({
    balanceMinor,
    bills: effectiveBills,
    bigCosts: data.bigCosts,
    today,
    currency,
    windowDays: WINDOW_DAYS,
  });
  const periodPlans = computePeriodPlans(
    data.periods,
    data.bigCosts,
    data.incomeSources,
    today,
    currency,
  );
  const setAsideMinor =
    periodPlans.find((plan) => plan.status === 'current')?.summary
      .monthlySetAsideMinor ?? 0;
  const baseline = computeMonthlyBaseline({
    incomeSources: data.incomeSources,
    bills: effectiveBills,
    setAsideMinor,
    currency,
  });
  const forecast = forecastMonthEnd({
    balanceMinor,
    transactions: data.transactions,
    bills: effectiveBills,
    bigCosts: data.bigCosts,
    today,
  });
  const alerts = findAlerts(data.transactions, detected);
  const activeBills = effectiveBills.filter((bill) => bill.isActive);
  const recent = filterTransactions(data.transactions).slice(0, 5);
  const negative = safe.safeToSpendMinor < 0;

  const money = (valueMinor: number) => {
    const text = format.money(valueMinor, currency);
    return hidden ? '••••' : text;
  };
  const safePct =
    balanceMinor > 0
      ? Math.max(0, Math.min(100, (safe.safeToSpendMinor / balanceMinor) * 100))
      : 0;
  const safeStatus: SafeSpendStatus =
    negative || safePct < 15
      ? 'short'
      : safePct < 35
        ? 'tight'
        : safePct < 55
          ? 'good'
          : safePct < 75
            ? 'great'
            : 'superb';
  const gaugeLabels: Record<SafeSpendStatus, string> = {
    short: t('gauge.zones.short'),
    tight: t('gauge.zones.tight'),
    good: t('gauge.zones.good'),
    great: t('gauge.zones.great'),
    superb: t('gauge.zones.superb'),
  };
  const statusLabel = gaugeLabels[safeStatus];

  const handleAfford = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseAmountToMinor(affordInput, currency);
    if (parsed === null || parsed <= 0) {
      setAffordError(t('afford.invalid'));
      setAffordAmount(null);
      return;
    }
    setAffordError(null);
    setAffordAmount(parsed);
  };

  const affordResult =
    affordAmount !== null
      ? checkAffordability(safe.safeToSpendMinor, affordAmount, WINDOW_DAYS)
      : null;

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} />

      <section
        className="hero-card grid gap-3"
        data-testid="safe-card"
        data-source="Computed from local accounts, transactions and reserves"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[13px] hero-subtle">{t('safeToSpend')}</p>
            <p
              className={`money-hero mt-0.5 text-[32px] sm:text-[38px] ${
                negative ? 'hero-negative' : ''
              }`}
              data-testid="safe-amount"
            >
              {money(safe.safeToSpendMinor)}
            </p>
            <p className="mt-0.5 text-xs hero-subtle">
              {t('safeToSpendPeriod', { days: WINDOW_DAYS })}
            </p>
          </div>
          <button
            type="button"
            className="hero-icon-btn"
            aria-label={hidden ? t('showAmounts') : t('hideAmounts')}
            aria-pressed={hidden}
            data-testid="toggle-hide-amounts"
            onClick={() => void actions.updatePrefs({ hiddenAmounts: !hidden })}
          >
            {hidden ? (
              <EyeOff size={18} aria-hidden />
            ) : (
              <Eye size={18} aria-hidden />
            )}
          </button>
        </div>

        <div className="grid grid-cols-[120px_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[156px_minmax(0,1fr)] sm:gap-6">
          <SafeSpendGauge
            percent={safePct}
            status={safeStatus}
            ariaLabel={t('gauge.label', {
              percent: Math.round(safePct),
              status: statusLabel,
            })}
          >
            <span className="gauge-percent" data-testid="safe-percent">
              {`${Math.round(safePct)}%`}
            </span>
            <span className="gauge-status" data-testid="safe-status">
              {statusLabel}
            </span>
          </SafeSpendGauge>

          <dl className="grid gap-1 sm:border-l sm:border-[var(--hero-track)] sm:pl-6">
            <div className="flex items-baseline justify-between gap-2 text-[12px] sm:gap-4 sm:text-sm">
              <dt className="hero-subtle">{t('breakdown.balance')}</dt>
              <dd className="money whitespace-nowrap font-medium">
                {money(safe.balanceMinor)}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2 text-[12px] sm:gap-4 sm:text-sm">
              <dt className="hero-subtle">{t('breakdown.bills')}</dt>
              <dd className="money whitespace-nowrap font-medium">
                {hidden
                  ? '••••'
                  : `${safe.recurringMinor > 0 ? '\u2212' : ''}${format.money(safe.recurringMinor, currency)}`}
              </dd>
            </div>
            <div className="flex items-baseline justify-between gap-2 text-[12px] sm:gap-4 sm:text-sm">
              <dt className="hero-subtle">{t('breakdown.bigCosts')}</dt>
              <dd className="money whitespace-nowrap font-medium">
                {hidden
                  ? '••••'
                  : `${safe.bigCostsMinor > 0 ? '\u2212' : ''}${format.money(safe.bigCostsMinor, currency)}`}
              </dd>
            </div>
            <div className="mt-0.5 flex items-baseline justify-between gap-2 border-t border-[var(--hero-track)] pt-1.5 text-[12px] font-semibold sm:gap-4 sm:text-sm">
              <dt className="whitespace-nowrap">{t('breakdown.safe')}</dt>
              <dd className="money whitespace-nowrap">
                {money(safe.safeToSpendMinor)}
              </dd>
            </div>
          </dl>
        </div>

        <p className="text-xs hero-subtle" data-testid="safe-hint">
          {negative
            ? t('shortBy', {
                amount: money(Math.abs(safe.safeToSpendMinor)),
                days: WINDOW_DAYS,
              })
            : t('dailyAllowance', {
                amount: money(safe.dailyAllowanceMinor),
                days: WINDOW_DAYS,
              })}
        </p>
        <p className="text-[11px] hero-subtle">{t('heroHint')}</p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <div className="grid gap-4">
          <Card className="p-4">
            <SectionTitle title={t('quick.title')} />
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/transactions/new"
                className="quick-tile quick-tile-main"
              >
                <span className="quick-tile-icon">
                  <Plus size={18} aria-hidden />
                </span>
                <span>{t('quick.add')}</span>
              </Link>
              <Link to="/goals" className="quick-tile">
                <span className="quick-tile-icon quick-tile-icon-accent">
                  <Target size={18} aria-hidden />
                </span>
                <span>{t('quick.goal')}</span>
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <SectionTitle title={t('afford.title')} hint={t('afford.hint')} />
            <form className="flex flex-wrap gap-2" onSubmit={handleAfford}>
              <label className="sr-only" htmlFor="afford-amount">
                {t('afford.label')}
              </label>
              <input
                id="afford-amount"
                className="input money min-w-0 flex-1"
                inputMode="decimal"
                value={affordInput}
                placeholder={t('afford.placeholder')}
                aria-invalid={affordError ? 'true' : undefined}
                data-testid="afford-input"
                onChange={(event) => {
                  setAffordInput(event.target.value);
                  setAffordError(null);
                }}
              />
              <Button
                type="submit"
                variant="secondary"
                data-testid="afford-submit"
              >
                {t('afford.check')}
              </Button>
            </form>
            {affordError ? (
              <p className="mt-2 text-[13px] text-danger" role="alert">
                {affordError}
              </p>
            ) : null}
            {affordResult ? (
              <p
                className={`mt-3 text-sm ${
                  affordResult.verdict === 'no'
                    ? 'text-danger'
                    : affordResult.verdict === 'careful'
                      ? 'text-warning'
                      : 'text-main'
                }`}
                role="status"
                data-testid="afford-result"
              >
                {t(`afford.${affordResult.verdict}`, {
                  amount: money(Math.abs(affordResult.remainingMinor)),
                  short: money(affordResult.shortByMinor),
                  daily: money(affordResult.dailyRemainingMinor),
                })}
              </p>
            ) : null}
          </Card>

          <Card className="p-4">
            <SectionTitle
              title={t('alerts.title')}
              aside={
                alerts.length > 0 ? (
                  <span className="chip chip-accent">{alerts.length}</span>
                ) : null
              }
            />
            {alerts.length === 0 ? (
              <p className="text-sm text-muted">{t('alerts.empty')}</p>
            ) : (
              <ul className="grid gap-2" data-testid="alerts-list">
                {alerts.slice(0, 4).map((alert) =>
                  alert.type === 'price-rise' ? (
                    <li
                      key={alert.id}
                      className="flex items-start gap-3 rounded-row bg-accent-subtle px-3 py-2.5 text-[13px]"
                    >
                      <TrendingUp
                        size={18}
                        className="mt-0.5 shrink-0 text-accent"
                        aria-hidden
                      />
                      <span>
                        <span className="block font-semibold text-text">
                          {t('alerts.priceRise', {
                            merchant: alert.merchant,
                            percent: alert.percentIncrease,
                          })}
                        </span>
                        <span className="block text-muted">
                          {t('alerts.priceRiseBody', {
                            current: money(alert.newAmountMinor),
                            previous: money(alert.oldAmountMinor),
                          })}
                        </span>
                      </span>
                    </li>
                  ) : (
                    <li
                      key={alert.id}
                      className="flex items-start gap-3 rounded-row bg-accent-subtle px-3 py-2.5 text-[13px]"
                    >
                      <AlertTriangle
                        size={18}
                        className="mt-0.5 shrink-0 text-accent"
                        aria-hidden
                      />
                      <span>
                        <span className="block font-semibold text-text">
                          {t('alerts.duplicate', { merchant: alert.merchant })}
                        </span>
                        <span className="block text-muted">
                          {t('alerts.duplicateBody', {
                            amount: money(alert.amountMinor),
                            date: format.date(alert.dates[0] ?? today),
                            date2: format.date(alert.dates[1] ?? today),
                          })}
                        </span>
                      </span>
                    </li>
                  ),
                )}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <SectionTitle
              title={t('recent.title')}
              aside={
                <Link
                  to="/transactions"
                  className="inline-flex min-h-11 items-center text-[13px] font-medium text-main underline underline-offset-4"
                >
                  {tc('actions.viewAll')}
                </Link>
              }
            />
            {recent.length === 0 ? (
              <EmptyState
                title={t('recent.emptyTitle')}
                body={t('recent.empty')}
                action={
                  <LinkButton
                    to="/import"
                    variant="secondary"
                    icon={<Upload size={16} aria-hidden />}
                  >
                    {tc('actions.import')}
                  </LinkButton>
                }
              />
            ) : (
              <ul data-testid="recent-transactions">
                {recent.map((transaction) => (
                  <TransactionRow
                    key={transaction.id}
                    transaction={transaction}
                    masked={hidden}
                  />
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="grid gap-4">
          <Card className="p-4">
            <SectionTitle
              title={t('forecast.title')}
              hint={t('forecast.hint', {
                date: format.date(forecast.endOfMonth),
              })}
            />
            <dl className="grid">
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('forecast.average')}</dt>
                <dd className="money font-medium">
                  {money(forecast.averageDailySpendMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('forecast.daysLeft')}</dt>
                <dd className="money font-medium">{forecast.daysLeft}</dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('forecast.bills')}</dt>
                <dd className="money font-medium">
                  {money(forecast.billsRemainingMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('forecast.bigCosts')}</dt>
                <dd className="money font-medium">
                  {money(forecast.bigCostsRemainingMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm font-semibold">
                <dt>{t('forecast.projected')}</dt>
                <dd
                  className={`money ${forecast.shortfallMinor > 0 ? 'text-danger' : ''}`}
                  data-testid="forecast-projected"
                >
                  {money(forecast.projectedBalanceMinor)}
                </dd>
              </div>
            </dl>
            <p
              className={`mt-3 text-[13px] ${
                forecast.shortfallMinor > 0 || forecast.runsOutOn
                  ? 'text-danger'
                  : 'text-main'
              }`}
              data-testid="forecast-verdict"
            >
              {forecast.runsOutOn
                ? t('forecast.runsOut', {
                    date: format.date(forecast.runsOutOn),
                  })
                : forecast.shortfallMinor > 0
                  ? t('forecast.shortfall', {
                      amount: money(forecast.shortfallMinor),
                    })
                  : t('forecast.ok')}
            </p>
          </Card>

          <Card className="p-4">
            <SectionTitle
              title={t('bills.title')}
              hint={t('bills.monthlyTotal', {
                amount: money(baseline.fixedBillsMinor),
              })}
              aside={
                <Link
                  to="/plan?tab=bills"
                  className="inline-flex min-h-11 items-center text-[13px] font-medium text-main underline underline-offset-4"
                >
                  {t('bills.manage')}
                </Link>
              }
            />
            {activeBills.length === 0 ? (
              <p className="text-sm text-muted">{t('bills.empty')}</p>
            ) : (
              <ul data-testid="bills-list">
                {activeBills.slice(0, 5).map((bill) => (
                  <li
                    key={bill.id}
                    className="flex min-h-11 items-center justify-between gap-3 border-b border-border-subtle py-2 text-sm last:border-0"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-medium text-text">
                        {bill.name}
                      </span>
                      <span
                        className={`chip ${
                          bill.source === 'detected'
                            ? 'chip-main'
                            : 'chip-neutral'
                        }`}
                      >
                        {bill.source === 'detected'
                          ? t('bills.detected')
                          : t('bills.scheduled')}
                      </span>
                    </span>
                    <span className="money shrink-0 text-muted">
                      {money(bill.amountMinor)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {activeBills.length > 5 ? (
              <p className="mt-2 text-xs text-faint">
                {t('bills.more', { count: activeBills.length - 5 })}
              </p>
            ) : null}
          </Card>

          <Card className="p-4">
            <SectionTitle title={t('upcoming.title')} />
            {safe.upcoming.length === 0 ? (
              <p className="text-sm text-muted">{t('upcoming.empty')}</p>
            ) : (
              <ul data-testid="upcoming-list">
                {safe.upcoming.slice(0, 6).map((item) => (
                  <li
                    key={item.id}
                    className="flex min-h-11 items-center justify-between gap-3 border-b border-border-subtle py-2 text-sm last:border-0"
                  >
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-text">
                          {item.name}
                        </span>
                        {item.overdue ? (
                          <span className="chip chip-accent">
                            {t('upcoming.overdue')}
                          </span>
                        ) : null}
                      </span>
                      <span className="block text-xs text-muted">
                        {item.kind === 'big-cost'
                          ? t('upcoming.bigCost')
                          : tc(`kind.expense`)}{' '}
                        · {t('upcoming.due', { date: format.date(item.dueOn) })}
                      </span>
                    </span>
                    <span className="money shrink-0 text-muted">
                      {hidden
                        ? '••••'
                        : `\u2212${format.money(item.amountMinor, item.currency)}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-4">
            <SectionTitle
              title={t('baseline.title')}
              hint={t('baseline.hint')}
            />
            <dl className="grid">
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('baseline.income')}</dt>
                <dd className="money font-medium">
                  {money(baseline.monthlyIncomeMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('baseline.bills')}</dt>
                <dd className="money font-medium">
                  {money(baseline.fixedBillsMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('baseline.setAside')}</dt>
                <dd className="money font-medium">
                  {money(baseline.setAsideMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm font-semibold">
                <dt>{t('baseline.left')}</dt>
                <dd
                  className={`money ${baseline.leftPerMonthMinor < 0 ? 'text-danger' : ''}`}
                >
                  {money(baseline.leftPerMonthMinor)}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
