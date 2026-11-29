import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Field,
  inputClass,
  linkClass,
  primaryButtonClass,
} from '../../components/ui';

export default function SignInPage() {
  const { t } = useTranslation('auth');

  return (
    <section className="w-full border-2 border-black bg-white p-5">
      <h1 className="text-2xl font-bold uppercase tracking-wide">
        {t('signIn.title')}
      </h1>
      <p className="mt-1 text-sm">{t('signIn.subtitle')}</p>

      <div className="mt-5 grid gap-4">
        <Field label={t('fields.email')} htmlFor="sign-in-email">
          <input
            id="sign-in-email"
            className={inputClass}
            type="email"
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
          />
        </Field>
        <Field label={t('fields.password')} htmlFor="sign-in-password">
          <input
            id="sign-in-password"
            className={inputClass}
            type="password"
            autoComplete="current-password"
          />
        </Field>
        <button type="button" className={`${primaryButtonClass} w-full`}>
          {t('signIn.submit')}
        </button>
      </div>

      <p className="mt-4 border-2 border-dashed border-black p-3 text-xs">
        {t('demoNote')}
      </p>

      <div className="mt-4 flex flex-wrap justify-between gap-3">
        <Link className={linkClass} to="/register">
          {t('signIn.noAccount')}
        </Link>
        <Link className={linkClass} to="/">
          {t('signIn.continueLocal')}
        </Link>
      </div>
    </section>
  );
}
