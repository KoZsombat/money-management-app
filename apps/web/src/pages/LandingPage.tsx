import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Check } from 'lucide-react';
import {
  computeSafeToSpend,
  todayLocalIso,
  type EffectiveBill,
  type LocalBigCost,
} from '@mm/shared';
import { BrandMark } from '../components/BrandMark';
import { PixelIcon } from '../components/PixelIcon';
import { RegisterForm } from '../components/RegisterForm';
import { TrellisScene } from '../components/TrellisScene';
import { useFormat } from '../lib/format';

const EXAMPLE_BALANCE = 320_000;
const EXAMPLE_BIG_COST = 38_000;
const EXAMPLE_BILLS = [
  { id: 'rent', nameKey: 'rent', amountMinor: 90_000 },
  { id: 'phone', nameKey: 'phone', amountMinor: 5_000 },
  { id: 'streaming', nameKey: 'streaming', amountMinor: 3_000 },
] as const;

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
      className="lp-mock"
      data-source="Example values computed by shared calc"
    >
      <div className="lp-mock-top">
        <span>
          <i className="lp-mock-dot" aria-hidden />
          {t('example.label')}
        </span>
        <span>{t('example.period')}</span>
      </div>
      <div className="lp-mock-panel">
        <div className="lp-example-top">
          <div>
            <p className="lp-example-label">{t('example.label')}</p>
            <p
              className="lp-example-value money-hero"
              data-testid="landing-safe"
            >
              {format.money(result.safeToSpendMinor, result.currency)}
            </p>
            <p className="lp-example-period">{t('example.period')}</p>
          </div>
          <p className="lp-tag">{t('example.tag')}</p>
        </div>
        <div
          className="lp-meter"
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
            className="lp-meter-seg"
            style={{ width: `${billsWidth}%`, background: 'var(--accent)' }}
          />
          <span
            className="lp-meter-seg"
            style={{ width: `${bigWidth}%`, background: 'var(--sage)' }}
          />
          <span
            className="lp-meter-seg"
            style={{ width: `${safeWidth}%`, background: 'var(--main)' }}
          />
        </div>
        <div className="lp-legend" aria-hidden>
          <span>
            <i style={{ background: 'var(--accent)' }} />
            {t('example.legend.bills')}
          </span>
          <span>
            <i style={{ background: 'var(--sage)' }} />
            {t('example.legend.bigCosts')}
          </span>
          <span>
            <i style={{ background: 'var(--main)' }} />
            {t('example.legend.yours')}
          </span>
        </div>
        <dl className="lp-ledger">
          <div className="lp-ledger-row">
            <dt>{t('example.balance')}</dt>
            <dd>{format.money(EXAMPLE_BALANCE, 'HUF')}</dd>
          </div>
          <div className="lp-ledger-row">
            <dt>{t('example.billsDue')}</dt>
            <dd>
              {`${result.recurringMinor > 0 ? '\u2212' : ''}${format.money(
                result.recurringMinor,
                'HUF',
              )}`}
            </dd>
          </div>
          <div className="lp-ledger-row">
            <dt>{t('example.bigCostsDue')}</dt>
            <dd>
              {`${result.bigCostsMinor > 0 ? '\u2212' : ''}${format.money(
                result.bigCostsMinor,
                'HUF',
              )}`}
            </dd>
          </div>
        </dl>
        <div className="lp-checks">
          {EXAMPLE_BILLS.map((bill) => (
            <label key={bill.id} className="lp-check">
              <input
                type="checkbox"
                checked={active[bill.id] ?? false}
                onChange={(event) =>
                  setActive((current) => ({
                    ...current,
                    [bill.id]: event.target.checked,
                  }))
                }
              />
              <span className="lp-check-name">
                <span className="lp-tick" aria-hidden>
                  <Check size={13} strokeWidth={3} />
                </span>
                {t(`example.${bill.nameKey}`)}
              </span>
              <span className="lp-check-amount money">
                {format.money(bill.amountMinor, 'HUF')}
              </span>
            </label>
          ))}
          <p className="lp-check-hint">{t('example.toggleHint')}</p>
        </div>
      </div>
    </div>
  );
}

function FaqItem({
  question,
  answer,
  defaultOpen = false,
}: {
  question: string;
  answer: string;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const answerId = useId();

  return (
    <div className="lp-faq-item" data-open={open ? 'true' : 'false'}>
      <button
        type="button"
        className="lp-faq-summary"
        aria-expanded={open}
        aria-controls={answerId}
        onClick={() => setOpen((current) => !current)}
      >
        <span>{question}</span>
        <span className="lp-faq-plus" aria-hidden>
          +
        </span>
      </button>
      <div className="lp-faq-answer" id={answerId} aria-hidden={!open}>
        <div className="lp-faq-answer-inner">
          <p>{answer}</p>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { t } = useTranslation('landing');
  const format = useFormat();
  const [stuck, setStuck] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = Math.max(0, window.scrollY);
      setStuck(y > 24);
      if (y < 120) setHidden(false);
      else if (y > last + 6) setHidden(true);
      else if (y < last - 6) setHidden(false);
      last = y;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const focusRegister = () => {
    const input = document.getElementById('register-name');
    input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    input?.focus({ preventScroll: true });
  };

  const today = todayLocalIso();
  const fullBills: EffectiveBill[] = EXAMPLE_BILLS.map((bill) => ({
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
    isActive: true,
  }));
  const fullBigCost: LocalBigCost = {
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
  const exampleSafeMinor = computeSafeToSpend({
    balanceMinor: EXAMPLE_BALANCE,
    bills: fullBills,
    bigCosts: [fullBigCost],
    today,
    currency: 'HUF',
  }).safeToSpendMinor;

  const steps = [
    { key: 'arrive', icon: 'arrow' as const },
    { key: 'reserve', icon: 'calendar' as const },
    { key: 'yours', icon: 'leaf' as const },
  ];
  const features = [
    { key: 'import', icon: 'arrow' as const },
    { key: 'reserve', icon: 'calendar' as const },
    { key: 'afford', icon: 'coin' as const },
    { key: 'goals', icon: 'plant' as const },
    { key: 'local', icon: 'vault' as const },
    { key: 'currency', icon: 'leaf' as const },
  ];
  const audience = [
    { key: 'income', scene: 'audience-0' as const },
    { key: 'costs', scene: 'audience-1' as const },
    { key: 'phone', scene: 'audience-2' as const },
  ];
  const privacyPoints = [
    { key: 'signIn', icon: 'vault' as const },
    { key: 'export', icon: 'leaf' as const },
    { key: 'bank', icon: 'arrow' as const },
  ];
  const faqKeys = ['1', '2', '3', '4', '5'] as const;

  return (
    <div className="landing-page min-h-dvh" id="landing-top">
      <header
        className="lp-header"
        data-stuck={stuck ? 'true' : 'false'}
        data-hidden={hidden ? 'true' : 'false'}
      >
        <div className="lp-island">
          <BrandMark onDark to="/" className="lp-brand" />
          <nav className="lp-nav" aria-label="Primary">
            <a className="lp-nav-link" href="#how">
              {t('nav.how')}
            </a>
            <a className="lp-nav-link" href="#example">
              {t('nav.example')}
            </a>
            <a className="lp-nav-link" href="#features">
              {t('nav.features')}
            </a>
            <a className="lp-nav-link" href="#privacy">
              {t('nav.privacy')}
            </a>
            <a className="lp-nav-link" href="#faq">
              {t('nav.faq')}
            </a>
          </nav>
          <div className="lp-header-actions">
            <Link to="/login" className="lp-head-link">
              {t('nav.signIn')}
            </Link>
            <a
              href="#start"
              className="lp-btn lp-head-cta"
              onClick={(event) => {
                event.preventDefault();
                focusRegister();
              }}
            >
              {t('nav.create')}
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="lp-hero" aria-labelledby="landing-title">
          <div className="lp-hero-art" aria-hidden>
            <TrellisScene kind="hero" />
          </div>
          <div className="lp-wrap">
            <div className="lp-hero-copy">
              <h1 id="landing-title" className="lp-hero-title">
                {t('hero.titlePrefix')}{' '}
                <span className="word-pill">{t('hero.titleEmphasis')}</span>.
              </h1>
              <p className="lp-hero-lead">{t('hero.lead')}</p>
              <div className="lp-hero-ctas">
                <button
                  type="button"
                  className="lp-btn lp-btn-ink"
                  onClick={focusRegister}
                >
                  {t('hero.cta')}
                  <ArrowRight size={16} aria-hidden />
                </button>
                <a className="lp-btn lp-btn-cream" href="#example">
                  {t('hero.secondary')}
                </a>
              </div>
              <p className="lp-hero-note">
                <span>{t('hero.note1')}</span>
                <span>{t('hero.note2')}</span>
              </p>
            </div>
          </div>
        </section>

        <section className="lp-stats" aria-label="Trellis in numbers">
          <div className="lp-wrap lp-stats-grid">
            {(
              [
                ['days', '30'],
                ['expected', '0'],
                ['ways', '3'],
                ['browser', '1'],
              ] as const
            ).map(([key, value]) => (
              <div key={key} className="lp-stat">
                <p className="lp-stat-value">
                  {value} <small>{t(`stats.${key}Unit`)}</small>
                </p>
                <p className="lp-stat-label">{t(`stats.${key}Label`)}</p>
              </div>
            ))}
          </div>
        </section>

        <section
          className="lp-statement"
          id="problem"
          aria-labelledby="problem-title"
        >
          <div className="lp-wrap">
            <h2 id="problem-title" className="lp-title lp-statement-title">
              {t('statement.title')}
            </h2>
            <div className="lp-statement-grid">
              <div>
                <p className="lp-section-sub">{t('statement.body')}</p>
                <p className="lp-formula">
                  <span>{t('statement.formula.balance')}</span>
                  <span aria-hidden>−</span>
                  <span>{t('statement.formula.bills')}</span>
                  <span aria-hidden>−</span>
                  <span>{t('statement.formula.bigCosts')}</span>
                  <span aria-hidden>=</span>
                  <strong>{t('statement.formula.result')}</strong>
                </p>
              </div>
              <div className="lp-scene lp-statement-scene" aria-hidden>
                <TrellisScene kind="problem" animated={false} />
              </div>
            </div>
          </div>
        </section>

        <section className="lp-steps" id="how" aria-labelledby="how-title">
          <div className="lp-wrap">
            <div className="lp-steps-head">
              <h2 id="how-title" className="lp-title">
                {t('steps.title')}
              </h2>
              <p className="lp-section-sub">{t('steps.subtitle')}</p>
            </div>
            <div className="lp-scene lp-steps-scene" aria-hidden>
              <TrellisScene kind="steps" />
            </div>
            <div className="lp-step-grid">
              {steps.map((step) => (
                <article key={step.key} className="lp-step">
                  <PixelIcon name={step.icon} />
                  <p className="lp-step-label">
                    {t(`steps.items.${step.key}.label`)}
                  </p>
                  <h3>{t(`steps.items.${step.key}.title`)}</h3>
                  <p>{t(`steps.items.${step.key}.body`)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className="lp-example"
          id="example"
          aria-labelledby="example-title"
        >
          <div className="lp-example-hero">
            <TrellisScene kind="example" />
            <div className="lp-wrap">
              <div className="lp-example-head">
                <h2 id="example-title" className="lp-title">
                  {t('example.title')}
                </h2>
                <p className="lp-section-sub">{t('example.subtitle')}</p>
              </div>
            </div>
          </div>
          <div className="lp-wrap lp-example-body">
            <div className="lp-example-grid">
              <ExampleCard />
              <div className="lp-example-copy">
                <PixelIcon name="coin" />
                <h3>{t('example.copyTitle')}</h3>
                <p>{t('example.copyBody')}</p>
                <ul className="lp-bullets">
                  {(['one', 'two', 'three'] as const).map((key) => (
                    <li key={key} className="lp-bullet">
                      <Check size={16} strokeWidth={2.5} aria-hidden />
                      <span>{t(`example.bullets.${key}`)}</span>
                    </li>
                  ))}
                </ul>
                <a
                  href="#start"
                  className="lp-btn lp-btn-primary"
                  onClick={(event) => {
                    event.preventDefault();
                    focusRegister();
                  }}
                >
                  {t('example.cta')}
                  <ArrowRight size={16} aria-hidden />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section
          className="lp-features"
          id="features"
          aria-labelledby="features-title"
        >
          <div className="lp-wrap lp-features-grid">
            <div className="lp-features-intro">
              <h2 id="features-title" className="lp-title">
                {t('features.title')}
              </h2>
              <p className="lp-section-sub">{t('features.subtitle')}</p>
              <div className="lp-scene lp-features-scene" aria-hidden>
                <TrellisScene kind="features" animated={false} />
              </div>
            </div>
            <div className="lp-caps">
              {features.map((feature) => (
                <article key={feature.key} className="lp-cap">
                  <PixelIcon name={feature.icon} />
                  <div>
                    <h3>{t(`features.items.${feature.key}.title`)}</h3>
                    <p>{t(`features.items.${feature.key}.body`)}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section
          className="lp-contrast"
          id="cash-only"
          aria-labelledby="cash-title"
        >
          <div className="lp-wrap">
            <div className="lp-contrast-head">
              <h2 id="cash-title" className="lp-title">
                {t('contrast.title')}
              </h2>
              <p className="lp-section-sub">{t('contrast.subtitle')}</p>
            </div>
            <div className="lp-contrast-grid">
              <div className="lp-contrast-block">
                <p className="lp-contrast-label">{t('contrast.beforeLabel')}</p>
                <p
                  className="lp-contrast-value money-hero"
                  data-source="Example recorded balance from LandingPage constants"
                >
                  {format.money(EXAMPLE_BALANCE, 'HUF')}
                </p>
                <p>{t('contrast.beforeNote')}</p>
              </div>
              <div className="lp-contrast-block">
                <p className="lp-contrast-label">{t('contrast.afterLabel')}</p>
                <p
                  className="lp-contrast-value money-hero"
                  data-source="Example computed by shared safe-to-spend calculation"
                >
                  {format.money(exampleSafeMinor, 'HUF')}
                </p>
                <p>{t('contrast.afterNote')}</p>
              </div>
            </div>
            <div
              className="lp-contrast-map"
              role="img"
              aria-label={t('contrast.mapLabel')}
            >
              <span className="lp-map-bills">
                <small>{t('contrast.map.bills')}</small>
                <strong>{format.money(98_000, 'HUF')}</strong>
              </span>
              <span className="lp-map-costs">
                <small>{t('contrast.map.bigCosts')}</small>
                <strong>{format.money(38_000, 'HUF')}</strong>
              </span>
              <span className="lp-map-safe">
                <small>{t('contrast.map.yours')}</small>
                <strong>{format.money(exampleSafeMinor, 'HUF')}</strong>
              </span>
            </div>
            <p className="lp-contrast-note">{t('contrast.note')}</p>
            <a
              href="#start"
              className="lp-btn lp-btn-forest"
              onClick={(event) => {
                event.preventDefault();
                focusRegister();
              }}
            >
              {t('contrast.cta')}
              <ArrowRight size={16} aria-hidden />
            </a>
          </div>
        </section>

        <section
          className="lp-audience"
          id="audience"
          aria-labelledby="audience-title"
        >
          <div className="lp-wrap">
            <div className="lp-audience-head">
              <h2 id="audience-title" className="lp-title">
                {t('audience.title')}
              </h2>
              <p className="lp-section-sub">{t('audience.subtitle')}</p>
            </div>
            <div className="lp-audience-grid">
              {audience.map((item) => (
                <div key={item.key} className="lp-audience-item">
                  <div className="lp-scene lp-audience-art" aria-hidden>
                    <TrellisScene kind={item.scene} animated={false} />
                  </div>
                  <h3>{t(`audience.items.${item.key}.title`)}</h3>
                  <p>{t(`audience.items.${item.key}.body`)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section
          className="lp-privacy"
          id="privacy"
          aria-labelledby="privacy-title"
        >
          <div className="lp-wrap lp-privacy-grid">
            <div className="lp-privacy-copy">
              <h2 id="privacy-title" className="lp-title">
                {t('privacy.title')}
              </h2>
              <p>{t('privacy.body')}</p>
            </div>
            <div className="lp-scene lp-privacy-art" aria-hidden>
              <TrellisScene kind="privacy" animated={false} />
            </div>
            <div className="lp-privacy-points">
              {privacyPoints.map((point) => (
                <div key={point.key} className="lp-privacy-point">
                  <PixelIcon name={point.icon} />
                  <div>
                    <h3>{t(`privacy.points.${point.key}.title`)}</h3>
                    <p>{t(`privacy.points.${point.key}.body`)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-faq" id="faq" aria-labelledby="faq-title">
          <div className="lp-wrap">
            <h2 id="faq-title" className="lp-title lp-faq-title">
              {t('faq.title')}
            </h2>
            <div className="lp-faq-grid">
              <div className="lp-faq-intro">
                <p className="lp-section-sub">{t('faq.subtitle')}</p>
                <div className="lp-scene lp-faq-art" aria-hidden>
                  <TrellisScene kind="faq" animated={false} />
                </div>
              </div>
              <div className="lp-faq-list">
                {faqKeys.map((key, index) => (
                  <FaqItem
                    key={key}
                    question={t(`faq.questions.q${key}`)}
                    answer={t(`faq.questions.a${key}`)}
                    defaultOpen={index === 0}
                  />
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="lp-final" id="start" aria-labelledby="start-title">
          <div className="lp-wrap">
            <h2 id="start-title" className="lp-title lp-final-title">
              {t('start.title')}
            </h2>
            <div className="lp-final-grid">
              <div className="lp-final-copy">
                <p>{t('start.body')}</p>
                <p className="lp-final-meta">{t('start.meta')}</p>
              </div>
              <div className="lp-form-panel">
                <RegisterForm />
              </div>
            </div>
          </div>
          <div className="lp-final-art" aria-hidden>
            <TrellisScene kind="final" />
          </div>
          <footer className="lp-footer">
            <div className="lp-wrap lp-foot-grid">
              <div className="lp-foot-brand">
                <BrandMark onDark to="/" className="lp-brand" />
                <p>{t('footer')}</p>
              </div>
              <nav className="lp-foot-links" aria-label={t('nav.footer')}>
                <a href="#how">{t('nav.how')}</a>
                <a href="#example">{t('nav.example')}</a>
                <a href="#privacy">{t('nav.privacy')}</a>
                <a href="#faq">{t('nav.faq')}</a>
              </nav>
              <a
                href="#start"
                className="lp-btn lp-btn-moss"
                onClick={(event) => {
                  event.preventDefault();
                  focusRegister();
                }}
              >
                {t('nav.create')}
              </a>
            </div>
            <div className="lp-foot-mark" aria-hidden>
              Trellis
            </div>
            <div className="lp-wrap lp-foot-base">
              <span>{t('footerMeta')}</span>
              <a href="#landing-top">{t('footerTop')} ↑</a>
            </div>
          </footer>
        </section>
      </main>
    </div>
  );
}
