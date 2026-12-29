import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { emailRequestSchema } from '@mm/shared';
import { requestPasswordReset } from '../../lib/auth-client';
import { Button, Field, LinkButton, Notice } from '../../components/ui';
import AuthLayout from './AuthLayout';

export default function ForgotPasswordPage() {
  const { t } = useTranslation('auth');
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const parsed = emailRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(t('errors.email'));
      return;
    }
    setEmailError(undefined);
    setSubmitting(true);
    try {
      const { error } = await requestPasswordReset({
        email: parsed.data.email.trim(),
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) {
        setFormError(
          error.status === 400
            ? t('errors.mailUnavailable')
            : t('errors.generic'),
        );
        return;
      }
      setSent(true);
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
          {t('forgot.title')}
        </h1>
        <p className="mt-1 text-sm text-muted">{t('forgot.subtitle')}</p>
        {sent ? (
          <div className="mt-4">
            <Notice tone="success">{t('forgot.sent')}</Notice>
          </div>
        ) : (
          <form
            className="mt-5 grid gap-3"
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
          >
            <Field
              label={t('fields.email')}
              htmlFor="forgot-email"
              error={emailError}
            >
              <input
                id="forgot-email"
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                placeholder={t('emailPlaceholder')}
                aria-invalid={emailError ? 'true' : undefined}
                data-testid="forgot-email"
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <Button
              type="submit"
              className="mt-1 w-full"
              loading={submitting}
              data-testid="forgot-submit"
            >
              {t('forgot.submit')}
            </Button>
          </form>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton to="/login" variant="secondary">
            {t('forgot.backToLogin')}
          </LinkButton>
        </div>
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
