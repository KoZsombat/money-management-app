import { useTranslation } from 'react-i18next';
import { RegisterForm } from '../../components/RegisterForm';
import AuthLayout from './AuthLayout';

export default function SignUpPage() {
  const { t } = useTranslation('auth');

  return (
    <AuthLayout>
      <section className="card p-5 sm:p-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t('signUp.title')}
        </h1>
        <p className="mt-1 text-sm text-muted">{t('signUp.subtitle')}</p>
        <div className="mt-5">
          <RegisterForm />
        </div>
      </section>
    </AuthLayout>
  );
}
