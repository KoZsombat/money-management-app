import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Upload } from 'lucide-react';
import { parseAmountToMinor, type Currency } from '@mm/shared';
import { LanguageSwitch } from '../components/LanguageSwitch';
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
        <div className="mx-auto flex w-full max-w-[560px] items-center justify-between gap-3 px-4 py-2.5">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2 text-base font-semibold"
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
                <circle
                  cx="17"
                  cy="14.5"
                  r="1"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>
            </span>
            {tc('app.name')}
          </Link>
          <LanguageSwitch />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-[560px] gap-5 px-4 py-6 sm:py-10">
        <div>
          <p className="text-[13px] font-semibold text-main">{t('title')}</p>
          <p className="mt-1 text-xs text-muted" data-testid="onboarding-step">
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

        <div className="card grid gap-4 p-5 sm:p-6">
          {step === 1 ? (
            <>
              <div>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="text-2xl font-semibold tracking-tight outline-none"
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
                  className="text-2xl font-semibold tracking-tight outline-none"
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
                  className="text-2xl font-semibold tracking-tight outline-none"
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
      </main>
    </div>
  );
}
