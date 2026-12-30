import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ClipboardList,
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
import { TransactionRow } from '../components/TransactionRow';
import { TrellisScene } from '../components/TrellisScene';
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
  const safeText = money(safe.safeToSpendMinor);
  const amountParts = (() => {
    if (hidden) return null;
    const match = /^([^\d]+?)\s*([\d.,]+)$/.exec(safeText);
    const currencyPart = match?.[1];
    const valuePart = match?.[2];
    return currencyPart && valuePart
      ? { currency: currencyPart.trim(), value: valuePart }
      : null;
  })();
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
    <div className="grid gap-5">
      <PageHeader
        title={t('title')}
        action={
          <span className="chip chip-neutral hidden sm:inline-flex">
            {tc('status.localOnly')}
          </span>
        }
      />

      <section
        className="hero-card"
        data-testid="safe-card"
        data-source="Computed from local accounts, transactions and reserves"
      >
        <div className="hero-card-art" aria-hidden>
          <TrellisScene kind="app" />
        </div>
        <div className="hero-card-scrim" aria-hidden />
        <div className="hero-content">
          <div className="hero-head">
            <p className="hero-label">{t('safeToSpend')}</p>
            <button
              type="button"
              className="hero-icon-btn"
              aria-label={hidden ? t('showAmounts') : t('hideAmounts')}
              aria-pressed={hidden}
              data-testid="toggle-hide-amounts"
              onClick={() =>
                void actions.updatePrefs({ hiddenAmounts: !hidden })
              }
            >
              {hidden ? (
                <EyeOff size={18} aria-hidden />
              ) : (
                <Eye size={18} aria-hidden />
              )}
            </button>
          </div>

          <div>
            <p
              className={`money-hero hero-amount ${
                negative ? 'hero-negative' : ''
              }`}
              data-testid="safe-amount"
            >
              {amountParts ? (
                <>
                  <span className="hero-currency">{amountParts.currency}</span>{' '}
                  <span className="hero-value">{amountParts.value}</span>
                </>
              ) : (
                <span className="hero-value">{safeText}</span>
              )}
            </p>
            <p className="hero-period">
              {t('safeToSpendPeriod', { days: WINDOW_DAYS })}
            </p>
          </div>

          <p className="hero-daily" data-testid="safe-hint">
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

          <nav className="hero-actions" aria-label={t('quick.title')}>
            <Link
              to="/transactions/new"
              className="hero-action hero-action-main"
              id="quick-add"
            >
              <span className="hero-action-icon">
                <Plus size={20} aria-hidden />
              </span>
              <span>{t('quick.add')}</span>
            </Link>
            <Link to="/import" className="hero-action">
              <span className="hero-action-icon">
                <Upload size={20} aria-hidden />
              </span>
              <span>{tc('nav.import')}</span>
            </Link>
            <Link to="/plan" className="hero-action">
              <span className="hero-action-icon">
                <ClipboardList size={20} aria-hidden />
              </span>
              <span>{tc('nav.plan')}</span>
            </Link>
            <Link to="/goals" className="hero-action">
              <span className="hero-action-icon">
                <Target size={20} aria-hidden />
              </span>
              <span>{t('quick.goal')}</span>
            </Link>
          </nav>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <div className="grid gap-4">
          <Card className="p-5">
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
              <Button type="submit" data-testid="afford-submit">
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

          <Card className="p-5">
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

          <Card className="p-5">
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
          <Card className="p-5">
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

          <Card className="p-5">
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

          <Card className="p-5">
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

          <Card className="p-5">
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

          <Card className="p-5">
            <SectionTitle title={t('breakdown.title')} hint={t('heroHint')} />
            <dl className="grid">
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('breakdown.balance')}</dt>
                <dd className="money font-medium">
                  {money(safe.balanceMinor)}
                </dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('breakdown.bills')}</dt>
                <dd className="money font-medium">
                  {hidden
                    ? '••••'
                    : `${safe.recurringMinor > 0 ? '\u2212' : ''}${format.money(safe.recurringMinor, currency)}`}
                </dd>
              </div>
              <div className="ledger-row text-sm">
                <dt className="text-muted">{t('breakdown.bigCosts')}</dt>
                <dd className="money font-medium">
                  {hidden
                    ? '••••'
                    : `${safe.bigCostsMinor > 0 ? '\u2212' : ''}${format.money(safe.bigCostsMinor, currency)}`}
                </dd>
              </div>
              <div className="ledger-row text-sm font-semibold">
                <dt>{t('breakdown.safe')}</dt>
                <dd
                  className={`money ${negative ? 'text-danger' : 'text-main'}`}
                >
                  {money(safe.safeToSpendMinor)}
                </dd>
              </div>
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}
