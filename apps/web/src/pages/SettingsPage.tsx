import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '../components/LanguageSwitch';
import {
  Field,
  PageHeader,
  Section,
  inputClass,
  linkClass,
  secondaryButtonClass,
} from '../components/ui';

export default function SettingsPage() {
  const { t } = useTranslation('settings');

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <Section title={t('language')} hint={t('languageHint')}>
        <LanguageSwitch />
      </Section>

      <Section title={t('currency')} hint={t('currencyHint')}>
        <Field label={t('currency')} htmlFor="settings-currency">
          <select
            id="settings-currency"
            className={inputClass}
            defaultValue="HUF"
          >
            <option value="HUF">HUF (Ft)</option>
            <option value="EUR">EUR (€)</option>
            <option value="USD">USD ($)</option>
          </select>
        </Field>
      </Section>

      <Section title={t('account')} hint={t('accountHint')}>
        <div className="grid gap-3">
          <p className="border-2 border-black p-3 text-sm font-bold">
            {t('signedOut')}
          </p>
          <div className="flex flex-wrap gap-4">
            <Link className={linkClass} to="/login">
              {t('signIn')}
            </Link>
            <Link className={linkClass} to="/register">
              {t('signUp')}
            </Link>
          </div>
          <p className="text-xs">{t('syncOff')}</p>
        </div>
      </Section>

      <Section title={t('data')} hint={t('exportHint')}>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButtonClass}>
            {t('export')}
          </button>
        </div>
        <div className="mt-4 grid gap-2 border-t border-black pt-4">
          <p className="text-sm font-bold">{t('delete')}</p>
          <p className="text-xs">{t('deleteHint')}</p>
          <p className="border-2 border-dashed border-black p-2 text-xs">
            {t('deleteConfirm')}
          </p>
          <button
            type="button"
            className={`${secondaryButtonClass} w-fit`}
          >
            {t('delete')}
          </button>
        </div>
      </Section>

      <Section title={t('install')} hint={t('installHint')}>
        <p className="text-sm">{t('common:app.tagline')}</p>
      </Section>
    </div>
  );
}
