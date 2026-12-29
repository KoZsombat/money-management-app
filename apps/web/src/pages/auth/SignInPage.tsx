import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { loginSchema } from '@mm/shared';
import { signIn } from '../../lib/auth-client';
import { Button, Field, Notice } from '../../components/ui';
import AuthLayout from './AuthLayout';

type FieldErrors = { email?: string; password?: string };

export default function SignInPage() {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'email') next.email = t('errors.email');
        if (field === 'password') next.password = t('errors.password');
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const { error } = await signIn.email({
        email: parsed.data.email,
        password: parsed.data.password,
      });
      if (error) {
        setNeedsVerification(error.status === 403);
        setFormError(
          error.status === 403
            ? t('errors.emailNotVerified')
            : error.status === 401 || error.status === 400
              ? t('errors.invalidCredentials')
              : t('errors.generic'),
        );
        return;
      }
      window.location.assign('/');
    } catch {
      setFormError(t('errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <section className="card p-5 sm:p-6">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t('signIn.title')}
        </h1>
        <p className="mt-1 text-sm text-muted">{t('signIn.subtitle')}</p>
        <form
          className="mt-5 grid gap-3"
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
        >
          <Field
            label={t('fields.email')}
            htmlFor="sign-in-email"
            error={errors.email}
          >
            <input
              id="sign-in-email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              placeholder={t('emailPlaceholder')}
              aria-invalid={errors.email ? 'true' : undefined}
              data-testid="signin-email"
              onChange={(event) => setEmail(event.target.value)}
            />
          </Field>
          <Field
            label={t('fields.password')}
            htmlFor="sign-in-password"
            error={errors.password}
          >
            <input
              id="sign-in-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              placeholder={t('passwordPlaceholder')}
              aria-invalid={errors.password ? 'true' : undefined}
              data-testid="signin-password"
              onChange={(event) => setPassword(event.target.value)}
            />
          </Field>
          <p className="text-right text-[13px]">
            <Link
              className="font-medium text-main underline underline-offset-4"
              to="/forgot-password"
            >
              {t('signIn.forgotPassword')}
            </Link>
          </p>
          {formError ? <Notice tone="error">{formError}</Notice> : null}
          {needsVerification ? (
            <p className="text-[13px]">
              <Link
                className="font-medium text-main underline underline-offset-4"
                to="/verify-email"
              >
                {t('signIn.resendVerification')}
              </Link>
            </p>
          ) : null}
          <Button
            type="submit"
            className="mt-1 w-full"
            loading={submitting}
            data-testid="signin-submit"
          >
            {t('signIn.submit')}
          </Button>
        </form>
        <p className="mt-4 text-[13px] text-muted">
          {t('signIn.noAccount')}{' '}
          <Link
            className="font-medium text-main underline underline-offset-4"
            to="/register"
          >
            {t('signUp.submit')}
          </Link>
        </p>
      </section>
    </AuthLayout>
  );
}
