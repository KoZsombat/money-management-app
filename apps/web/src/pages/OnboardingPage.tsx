import { Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '../components/LanguageSwitch';
import {
  Field,
  inputClass,
  labelClass,
  primaryButtonClass,
} from '../components/ui';
import { MOCK_PROFILE } from '../lib/mock-data';

export default function OnboardingPage() {
  const { t } = useTranslation('onboarding');

  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-xl content-start gap-6 border-x-2 border-black bg-white p-6">
      <header className="flex items-center justify-between gap-3 border-b-2 border-black pb-3">
        <span className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest">
          <Wallet size={20} strokeWidth={1.75} aria-hidden />
          {t('common:app.name')}
        </span>
        <LanguageSwitch />
      </header>

      <div>
        <h1 className="text-2xl font-bold uppercase tracking-wide">
          {t('title')}
        </h1>
        <p className="mt-1 text-sm">{t('description')}</p>
      </div>

      <div className="grid gap-4 border-2 border-black p-4">
        <Field
          label={t('balance')}
          hint={t('balanceHint')}
          htmlFor="onboarding-balance"
        >
          <input
            id="onboarding-balance"
            className={inputClass}
            inputMode="numeric"
            defaultValue={MOCK_PROFILE.balanceMinor}
          />
        </Field>
        <Field
          label={t('income')}
          hint={t('incomeHint')}
          htmlFor="onboarding-income"
        >
          <input
            id="onboarding-income"
            className={inputClass}
            inputMode="numeric"
            defaultValue={MOCK_PROFILE.monthlyIncomeMinor}
          />
        </Field>
        <Field
          label={t('recurring')}
          hint={t('recurringHint')}
          htmlFor="onboarding-recurring"
        >
          <input
            id="onboarding-recurring"
            className={inputClass}
            inputMode="numeric"
            defaultValue={MOCK_PROFILE.monthlyRecurringMinor}
          />
        </Field>
        <div className="grid gap-1">
          <span className={labelClass}>{t('currency')}</span>
          <select className={inputClass} defaultValue="HUF">
            <option value="HUF">HUF (Ft)</option>
            <option value="EUR">EUR (€)</option>
            <option value="USD">USD ($)</option>
          </select>
        </div>
        <p className="border-2 border-dashed border-black p-3 text-xs">
          {t('localNotice')}
        </p>
        <Link className={primaryButtonClass} to="/">
          {t('submit')}
        </Link>
      </div>
    </main>
  );
}
