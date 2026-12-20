import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  FileText,
  Landmark,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
} from 'lucide-react';
import {
  computeSafeToSpend,
  todayLocalIso,
  type EffectiveBill,
  type LocalBigCost,
} from '@mm/shared';
import { RegisterForm } from '../components/RegisterForm';
import { Button, LinkButton } from '../components/ui';
import { useFormat } from '../lib/format';

const EXAMPLE_BALANCE = 320_000;
const EXAMPLE_BIG_COST = 38_000;
const EXAMPLE_BILLS = [
  { id: 'rent', nameKey: 'rent', amountMinor: 90_000 },
  { id: 'phone', nameKey: 'phone', amountMinor: 5_000 },
  { id: 'streaming', nameKey: 'streaming', amountMinor: 3_000 },
] as const;

function Logo() {
  const { t } = useTranslation();
  return (
    <Link
      to="/"
      className="flex min-h-11 items-center gap-2 text-base font-semibold text-text"
    >
      <span
        className="inline-flex size-8 items-center justify-center rounded-control bg-main text-on-main"
        aria-hidden
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <rect x="3" y="6" width="18" height="13" rx="2" />
          <path d="M3 10h18" />
          <circle cx="17" cy="14.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      </span>
      {t('app.name')}
    </Link>
  );
}

function ExampleCard() {
  const { t } = useTranslation('landing');
  const format = useFormat();
  const [active, setActive] = useState<Record<string, boolean>>({
    rent: true,
    phone: true,
    streaming: true,
  });

  const today = todayLocalIso();
  const bills: EffectiveBill[] = EXAMPLE_BILLS.map((bill) => ({
    id: bill.id,
    key: bill.id,
    name: t(`example.${bill.nameKey}`),
    amountMinor: bill.amountMinor,
    currency: 'HUF',
    cadence: 'monthly',
    nextDueOn: today,
    categoryKey:
      bill.id === 'rent' ? 'housing' : bill.id === 'phone' ? 'other' : 'fun',
    source: 'detected',
    isActive: active[bill.id] ?? false,
  }));
  const bigCost: LocalBigCost = {
    id: 'books',
    updatedAt: today,
    deletedAt: null,
    syncState: 'pending',
    periodId: 'example',
    name: t('example.books'),
    amountMinor: EXAMPLE_BIG_COST,
    currency: 'HUF',
    dueOn: today,
    categoryKey: 'study',
    isPaid: false,
  };
  const result = computeSafeToSpend({
    balanceMinor: EXAMPLE_BALANCE,
    bills,
    bigCosts: [bigCost],
    today,
    currency: 'HUF',
  });

  const total = Math.max(EXAMPLE_BALANCE, 1);
  const billsWidth = Math.min(100, (result.recurringMinor / total) * 100);
  const bigWidth = Math.min(
    100 - billsWidth,
    (result.bigCostsMinor / total) * 100,
  );
  const safeWidth =
    result.safeToSpendMinor > 0 ? (result.safeToSpendMinor / total) * 100 : 0;

  return (
    <div
      className="hero-card grid gap-4"
      data-source="Example values computed by shared calc"
    >
      <div>
        <p className="text-[13px] hero-subtle">{t('example.label')}</p>
        <p
          className="money-hero mt-1 text-[44px] sm:text-[40px]"
          data-testid="landing-safe"
        >
          {format.money(result.safeToSpendMinor, result.currency)}
        </p>
        <p className="mt-1 text-xs hero-subtle">{t('example.period')}</p>
      </div>
      <div
        className="bar-track"
        role="img"
        aria-label={t('example.barLabel', {
          safe: format.money(
            Math.max(0, result.safeToSpendMinor),
            result.currency,
          ),
          bills: format.money(result.recurringMinor, result.currency),
          bigCosts: format.money(result.bigCostsMinor, result.currency),
        })}
      >
        <span
          className="bar-seg bar-bills"
          style={{ width: `${billsWidth}%` }}
        />
        <span className="bar-seg bar-big" style={{ width: `${bigWidth}%` }} />
        <span className="bar-seg bar-safe" style={{ width: `${safeWidth}%` }} />
      </div>
      <div className="flex flex-wrap gap-3 text-xs hero-subtle" aria-hidden>
        <span>
          <span className="mr-1.5 inline-block size-2 rounded-[2px] bg-[var(--hero-bills)]" />
          {t('example.legend.bills')}
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2 rounded-[2px] bg-[var(--hero-big)]" />
          {t('example.legend.bigCosts')}
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2 rounded-[2px] bg-[var(--hero-safe)]" />
          {t('example.legend.yours')}
        </span>
      </div>
      <dl className="grid gap-1 border-t border-[var(--hero-track)] pt-3">
        <div className="flex justify-between gap-4 text-sm">
          <dt className="hero-subtle">{t('example.balance')}</dt>
          <dd className="money font-medium">
            {format.money(EXAMPLE_BALANCE, 'HUF')}
          </dd>
        </div>
        <div className="flex justify-between gap-4 text-sm">
          <dt className="hero-subtle">{t('example.billsDue')}</dt>
          <dd className="money font-medium">
            {`${result.recurringMinor > 0 ? '\u2212' : ''}${format.money(result.recurringMinor, 'HUF')}`}
          </dd>
        </div>
        <div className="flex justify-between gap-4 text-sm">
          <dt className="hero-subtle">{t('example.bigCostsDue')}</dt>
          <dd className="money font-medium">
            {`${result.bigCostsMinor > 0 ? '\u2212' : ''}${format.money(result.bigCostsMinor, 'HUF')}`}
          </dd>
        </div>
      </dl>
      <div className="grid gap-1 border-t border-[var(--hero-track)] pt-3">
        {EXAMPLE_BILLS.map((bill) => (
          <label
            key={bill.id}
            className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-sm"
          >
            <span className="flex items-center gap-2.5">
              <input
                type="checkbox"
                className="size-5 accent-[var(--hero-safe)]"
                checked={active[bill.id] ?? false}
                onChange={(event) =>
                  setActive((current) => ({
                    ...current,
                    [bill.id]: event.target.checked,
                  }))
                }
              />
              {t(`example.${bill.nameKey}`)}
            </span>
            <span className="money hero-subtle">
              {format.money(bill.amountMinor, 'HUF')}
            </span>
          </label>
        ))}
        <p className="text-xs hero-subtle">{t('example.toggleHint')}</p>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { t } = useTranslation('landing');

  const focusRegister = () => {
    const input = document.getElementById('register-name');
    input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    input?.focus({ preventScroll: true });
  };

  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Logo />
          <LinkButton to="/login" variant="ghost">
            {t('nav.signIn')}
          </LinkButton>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1120px] px-4 sm:px-6">
        <section className="grid gap-8 py-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:py-12">
          <div>
            <h1 className="max-w-[18ch] text-[36px] font-semibold leading-[1.08] tracking-tight sm:text-[44px]">
              {t('title')}
            </h1>
            <p className="mt-3 max-w-[52ch] text-base text-muted">
              {t('lead')}
            </p>
            <div className="card mt-6 p-5 sm:p-6">
              <RegisterForm />
            </div>
          </div>
          <ExampleCard />
        </section>

        <section
          className="border-t border-border py-10"
          aria-labelledby="how-title"
        >
          <p className="text-[13px] font-semibold text-main">
            {t('how.kicker')}
          </p>
          <h2
            id="how-title"
            className="mt-1 text-[28px] font-semibold tracking-tight"
          >
            {t('how.title')}
          </h2>
          <div className="mt-5 grid border-t border-border">
            {(['arrive', 'reserve', 'yours'] as const).map((key) => (
              <div
                key={key}
                className="grid gap-1 border-b border-border py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6"
              >
                <h3 className="text-sm font-semibold">
                  {t(`how.rows.${key}.title`)}
                </h3>
                <p className="max-w-[70ch] text-sm text-muted">
                  {t(`how.rows.${key}.body`)}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          className="grid gap-8 border-t border-border py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)]"
          aria-labelledby="import-title"
        >
          <div>
            <p className="text-[13px] font-semibold text-main">
              {t('imports.kicker')}
            </p>
            <h2
              id="import-title"
              className="mt-1 text-[28px] font-semibold tracking-tight"
            >
              {t('imports.title')}
            </h2>
            <ul className="mt-5 grid gap-3">
              <li className="flex gap-3">
                <MessageSquareText
                  size={20}
                  className="mt-0.5 shrink-0 text-main"
                  aria-hidden
                />
                <div>
                  <p className="text-sm font-semibold">
                    {t('imports.message.title')}
                  </p>
                  <p className="max-w-[58ch] text-sm text-muted">
                    {t('imports.message.body')}
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <FileText
                  size={20}
                  className="mt-0.5 shrink-0 text-main"
                  aria-hidden
                />
                <div>
                  <p className="text-sm font-semibold">
                    {t('imports.csv.title')}
                  </p>
                  <p className="max-w-[58ch] text-sm text-muted">
                    {t('imports.csv.body')}
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <Landmark
                  size={20}
                  className="mt-0.5 shrink-0 text-main"
                  aria-hidden
                />
                <div>
                  <p className="text-sm font-semibold">
                    {t('imports.bank.title')}
                  </p>
                  <p className="max-w-[58ch] text-sm text-muted">
                    {t('imports.bank.body')}
                  </p>
                </div>
              </li>
            </ul>
          </div>
          <div className="card grid content-start gap-3 p-5">
            <p className="text-xs font-medium text-muted">
              {t('imports.sampleLabel')}
            </p>
            <p className="rounded-row bg-bg-subtle px-3 py-2.5 font-mono text-[13px] text-text">
              {t('imports.sampleMessage')}
            </p>
            <div className="flex items-center gap-2 text-muted" aria-hidden>
              <ArrowRight size={16} />
            </div>
            <div className="grid gap-1">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                <span className="money">4 200 Ft</span>
                <span className="chip chip-main">
                  {t('imports.sampleCategory')}
                </span>
              </p>
              <p className="text-[13px] text-muted">
                {t('imports.sampleMerchant')}
              </p>
              <p className="text-[13px] text-muted">
                {t('imports.sampleDate')}
              </p>
            </div>
            <p className="text-xs text-faint">{t('imports.sampleNote')}</p>
          </div>
        </section>

        <section className="hero-card my-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div>
            <ShieldCheck size={22} className="hero-safe-text" aria-hidden />
            <h2 className="mt-2 text-[28px] font-semibold tracking-tight">
              {t('privacy.title')}
            </h2>
            <p className="mt-2 max-w-[60ch] text-sm hero-subtle">
              {t('privacy.body')}
            </p>
          </div>
          <div className="grid gap-2">
            <Button onClick={focusRegister} className="btn-hero">
              {t('cta.submit')}
            </Button>
            <p className="flex items-center gap-1.5 text-xs hero-subtle">
              <LockKeyhole size={14} aria-hidden />
              {t('privacy.note')}
            </p>
          </div>
        </section>
      </main>

      <footer className="mx-auto w-full max-w-[1120px] px-4 py-6 text-xs text-muted sm:px-6">
        {t('footer')}
      </footer>
    </div>
  );
}
