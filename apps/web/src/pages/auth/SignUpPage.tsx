import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Field,
  inputClass,
  linkClass,
  primaryButtonClass,
} from '../../components/ui';

export default function SignUpPage() {
  const { t } = useTranslation('auth');

  return (
    <section className="w-full border-2 border-black bg-white p-5">
      <h1 className="text-2xl font-bold uppercase tracking-wide">
        {t('signUp.title')}
      </h1>
      <p className="mt-1 text-sm">{t('signUp.subtitle')}</p>

      <div className="mt-5 grid gap-4">
        <Field label={t('fields.username')} htmlFor="sign-up-username">
          <input
            id="sign-up-username"
            className={inputClass}
            type="text"
            autoComplete="username"
            placeholder={t('usernamePlaceholder')}
          />
        </Field>
        <Field label={t('fields.email')} htmlFor="sign-up-email">
          <input
            id="sign-up-email"
            className={inputClass}
            type="email"
            autoComplete="email"
            placeholder={t('emailPlaceholder')}
          />
        </Field>
        <Field label={t('fields.password')} htmlFor="sign-up-password">
          <input
            id="sign-up-password"
            className={inputClass}
            type="password"
            autoComplete="new-password"
          />
        </Field>
        <button type="button" className={`${primaryButtonClass} w-full`}>
          {t('signUp.submit')}
        </button>
      </div>

      <p className="mt-4 border-2 border-dashed border-black p-3 text-xs">
        {t('demoNote')}
      </p>

      <div className="mt-4 flex flex-wrap justify-between gap-3">
        <Link className={linkClass} to="/login">
          {t('signUp.haveAccount')}
        </Link>
        <Link className={linkClass} to="/">
          {t('signIn.continueLocal')}
        </Link>
      </div>
    </section>
  );
}
