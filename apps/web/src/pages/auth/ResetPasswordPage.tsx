import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { resetPasswordSchema } from '@mm/shared';
import { resetPassword } from '../../lib/auth-client';
import { Button, Field, LinkButton, Notice } from '../../components/ui';
import AuthLayout from './AuthLayout';

export default function ResetPasswordPage() {
  const { t } = useTranslation('auth');
  const [params] = useSearchParams();
  const token = params.get('token');
  const linkError = params.get('error');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const parsed = resetPasswordSchema.safeParse({ password });
    if (!parsed.success) {
      setPasswordError(t('errors.password'));
      return;
    }
    setPasswordError(undefined);
    if (password !== confirmPassword) {
      setConfirmError(t('reset.mismatch'));
      return;
    }
    setConfirmError(undefined);
    setSubmitting(true);
    try {
      const { error } = await resetPassword({
        newPassword: parsed.data.password,
        token: token ?? '',
      });
      if (error) {
        setFormError(
          error.status === 400 || error.status === 401
            ? t('reset.invalid')
            : t('errors.generic'),
        );
        return;
      }
      setDone(true);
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
          {t('reset.title')}
        </h1>
        <p className="mt-1 text-sm text-muted">{t('reset.subtitle')}</p>
        {!token || linkError ? (
          <div className="mt-4">
            <Notice tone="error">{t('reset.invalid')}</Notice>
          </div>
        ) : done ? (
          <div className="mt-4">
            <Notice tone="success">{t('reset.success')}</Notice>
          </div>
        ) : (
          <form
            className="mt-5 grid gap-3"
            onSubmit={(event) => void handleSubmit(event)}
            noValidate
          >
            <Field
              label={t('reset.password')}
              htmlFor="reset-password"
              error={passwordError}
            >
              <input
                id="reset-password"
                className="input"
                type="password"
                autoComplete="new-password"
                value={password}
                placeholder={t('passwordPlaceholder')}
                aria-invalid={passwordError ? 'true' : undefined}
                data-testid="reset-password"
                onChange={(event) => setPassword(event.target.value)}
              />
            </Field>
            <Field
              label={t('reset.confirmPassword')}
              htmlFor="reset-confirm"
              error={confirmError}
            >
              <input
                id="reset-confirm"
                className="input"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                placeholder={t('reset.confirmPlaceholder')}
                aria-invalid={confirmError ? 'true' : undefined}
                data-testid="reset-confirm"
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </Field>
            {formError ? <Notice tone="error">{formError}</Notice> : null}
            <Button
              type="submit"
              className="mt-1 w-full"
              loading={submitting}
              data-testid="reset-submit"
            >
              {t('reset.submit')}
            </Button>
          </form>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton to="/login" variant="secondary">
            {t('reset.backToLogin')}
          </LinkButton>
          <LinkButton to="/forgot-password" variant="ghost">
            {t('reset.requestNew')}
          </LinkButton>
        </div>
      </section>
    </AuthLayout>
  );
}
