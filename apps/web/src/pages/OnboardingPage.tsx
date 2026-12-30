import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Upload } from 'lucide-react';
import { parseAmountToMinor, type Currency } from '@mm/shared';
import { BrandMark } from '../components/BrandMark';
import { TrellisScene } from '../components/TrellisScene';
import { Button, Field, Notice } from '../components/ui';
import { useAppData } from '../lib/data';

type Step = 1 | 2 | 3;

export default function OnboardingPage() {
  const { t } = useTranslation('onboarding');
  const { t: tc } = useTranslation();
  const { actions } = useAppData();
  const [step, setStep] = useState<Step>(1);
  const [currency, setCurrency] = useState<Currency>('HUF');
  const [balanceInput, setBalanceInput] = useState('');
  const [incomeInput, setIncomeInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const goTo = (next: Step) => {
    setError(null);
    setStep(next);
  };

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const finish = async (destination: '/home' | '/import') => {
    const balanceMinor = parseAmountToMinor(balanceInput, currency) ?? 0;
    const incomeMinor =
      incomeInput.trim() === ''
        ? 0
        : (parseAmountToMinor(incomeInput, currency) ?? 0);
    setSaving(true);
    try {
      await actions.completeOnboarding({
        balanceMinor,
        currency,
        monthlyIncomeMinor: incomeMinor,
      });
      const shared = window.sessionStorage.getItem('mm-shared-text');
      if (shared && shared.trim()) {
        window.sessionStorage.removeItem('mm-shared-text');
        window.location.assign(
          `/import?tab=message&text=${encodeURIComponent(shared)}`,
        );
        return;
      }
      window.location.assign(destination);
    } catch {
      setError(t('errors.submitFailed'));
    } finally {
      setSaving(false);
    }
  };

  const handleNext = () => {
    if (step === 1) {
      const balance = parseAmountToMinor(balanceInput, currency);
      if (balance === null || balance < 0) {
        setError(t('errors.amountInvalid'));
        return;
      }
      goTo(2);
      return;
    }
    if (step === 2) {
      if (incomeInput.trim() !== '') {
        const income = parseAmountToMinor(incomeInput, currency);
        if (income === null || income < 0) {
          setError(t('errors.amountInvalid'));
          return;
        }
      }
      goTo(3);
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex w-full max-w-[1040px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <BrandMark to="/" />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[1040px] gap-6 px-4 py-4 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-start lg:gap-10 lg:py-8">
        <aside className="relative hidden min-h-[520px] flex-col overflow-hidden rounded-tile bg-[var(--hero-bg)] p-8 text-[var(--hero-text)] lg:flex">
          <p className="text-[13px] text-[var(--hero-muted)]">
            {tc('app.tagline')}
          </p>
          <h2 className="type-aside mt-4 max-w-[11ch]">{t('aside.title')}</h2>
          <p className="mt-4 max-w-[38ch] text-[15px] leading-[1.65] text-[var(--hero-muted)]">
            {t('aside.lead')}
          </p>
          <div
            className="relative mt-auto h-[220px] w-full overflow-hidden rounded-tile"
            aria-hidden
          >
            <TrellisScene kind="steps" />
          </div>
        </aside>
        <div className="grid gap-5">
          <div>
            <p className="text-[13px] font-semibold text-main">{t('title')}</p>
            <p
              className="mt-1 text-xs text-muted"
              data-testid="onboarding-step"
            >
              {t('step', { current: step, total: 3 })}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden>
              {[1, 2, 3].map((index) => (
                <span
                  key={index}
                  className={`h-1.5 rounded-pill ${index <= step ? 'bg-main' : 'bg-surface-active'}`}
                />
              ))}
            </div>
          </div>

          <div className="card grid gap-5 p-6 sm:p-8">
            {step === 1 ? (
              <>
                <div>
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="type-section outline-none"
                  >
                    {t('steps.balance.title')}
                  </h1>
                  <p className="mt-1 text-sm text-muted">
                    {t('steps.balance.hint')}
                  </p>
                </div>
                <Field
                  label={t('steps.balance.currency')}
                  htmlFor="onboarding-currency"
                >
                  <select
                    id="onboarding-currency"
                    className="input"
                    value={currency}
                    data-testid="onboarding-currency"
                    onChange={(event) =>
                      setCurrency(event.target.value as Currency)
                    }
                  >
                    <option value="HUF">{tc('currencies.HUF')}</option>
                    <option value="EUR">{tc('currencies.EUR')}</option>
                    <option value="USD">{tc('currencies.USD')}</option>
                  </select>
                </Field>
                <Field
                  label={t('steps.balance.label')}
                  htmlFor="onboarding-balance"
                  error={error}
                >
                  <input
                    id="onboarding-balance"
                    className="input money text-lg"
                    inputMode="decimal"
                    value={balanceInput}
                    placeholder={t('steps.balance.placeholder')}
                    aria-invalid={error ? 'true' : undefined}
                    data-testid="onboarding-balance"
                    onChange={(event) => setBalanceInput(event.target.value)}
                  />
                </Field>
                <Button
                  className="mt-1 w-full"
                  onClick={handleNext}
                  data-testid="onboarding-next"
                >
                  {t('buttons.next')}
                </Button>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <div>
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="type-section outline-none"
                  >
                    {t('steps.income.title')}
                  </h1>
                  <p className="mt-1 text-sm text-muted">
                    {t('steps.income.hint')}
                  </p>
                </div>
                <Field
                  label={`${t('steps.income.label')} (${tc(`currencies.${currency}`)})`}
                  htmlFor="onboarding-income"
                  error={error}
                >
                  <input
                    id="onboarding-income"
                    className="input money text-lg"
                    inputMode="decimal"
                    value={incomeInput}
                    placeholder={t('steps.income.placeholder')}
                    aria-invalid={error ? 'true' : undefined}
                    data-testid="onboarding-income"
                    onChange={(event) => setIncomeInput(event.target.value)}
                  />
                </Field>
                <div className="mt-1 flex gap-2">
                  <Button
                    variant="secondary"
                    icon={<ArrowLeft size={16} aria-hidden />}
                    onClick={() => goTo(1)}
                    data-testid="onboarding-back"
                  >
                    {t('buttons.back')}
                  </Button>
                  <Button
                    className="flex-1"
                    onClick={handleNext}
                    data-testid="onboarding-next"
                  >
                    {t('buttons.next')}
                  </Button>
                </div>
              </>
            ) : null}

            {step === 3 ? (
              <>
                <div>
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    className="type-section outline-none"
                  >
                    {t('steps.bring.title')}
                  </h1>
                  <p className="mt-1 text-sm text-muted">
                    {t('steps.bring.hint')}
                  </p>
                </div>
                {error ? <Notice tone="error">{error}</Notice> : null}
                <Button
                  className="w-full"
                  icon={<Upload size={16} aria-hidden />}
                  loading={saving}
                  onClick={() => void finish('/import')}
                  data-testid="onboarding-import"
                >
                  {t('buttons.import')}
                </Button>
                <Button
                  variant="secondary"
                  className="w-full"
                  disabled={saving}
                  onClick={() => void finish('/home')}
                  data-testid="onboarding-skip"
                >
                  {t('buttons.skip')}
                </Button>
                <Button
                  variant="ghost"
                  icon={<ArrowLeft size={16} aria-hidden />}
                  onClick={() => goTo(2)}
                  className="justify-start px-2"
                  data-testid="onboarding-back"
                >
                  {t('buttons.back')}
                </Button>
              </>
            ) : null}
          </div>
          <p className="text-xs text-faint">{tc('app.privacyNote')}</p>
        </div>
      </main>
    </div>
  );
}
