import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { emailRequestSchema } from '@mm/shared';
import { sendVerificationEmail } from '../../lib/auth-client';
import { Button, Field, LinkButton, Notice } from '../../components/ui';
import AuthLayout from './AuthLayout';

export default function VerifyEmailPage() {
  const { t } = useTranslation('auth');
  const [params] = useSearchParams();
  const verified = params.get('verified') === '1';
  const hasError = Boolean(params.get('error'));
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    setSent(false);
    const parsed = emailRequestSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(t('errors.email'));
      return;
    }
    setEmailError(undefined);
    setSubmitting(true);
    try {
      const { error } = await sendVerificationEmail({
        email: parsed.data.email.trim(),
        callbackURL: '/verify-email?verified=1',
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
          {t('verify.title')}
        </h1>
        <p className="mt-1 text-sm text-muted">{t('verify.subtitle')}</p>
        {verified && !hasError ? (
          <div className="mt-4">
            <Notice tone="success">{t('verify.success')}</Notice>
          </div>
        ) : null}
        {hasError ? (
          <div className="mt-4">
            <Notice tone="error">{t('verify.invalid')}</Notice>
          </div>
        ) : null}
        {!verified || hasError ? (
          <form
            className="mt-5 grid gap-3"
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
          >
            <Field
              label={t('fields.email')}
              htmlFor="verify-email"
              error={emailError}
            >
              <input
                id="verify-email"
                className="input"
                type="email"
                autoComplete="email"
                value={email}
                placeholder={t('emailPlaceholder')}
                aria-invalid={emailError ? 'true' : undefined}
                data-testid="verify-email"
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>
            {sent ? <Notice tone="success">{t('verify.resent')}</Notice> : null}
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <Button
              type="submit"
              className="mt-1 w-full"
              loading={submitting}
              data-testid="verify-submit"
            >
              {t('verify.submit')}
            </Button>
          </form>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          {verified && !hasError ? (
            <LinkButton to="/">{t('verify.continue')}</LinkButton>
          ) : null}
          <LinkButton to="/login" variant="secondary">
            {t('verify.backToLogin')}
          </LinkButton>
        </div>
        <p className="mt-4 text-[13px] text-muted">
          <Link
            className="font-medium text-main underline underline-offset-4"
            to="/forgot-password"
          >
            {t('signIn.forgotPassword')}
          </Link>
        </p>
      </section>
    </AuthLayout>
  );
}
