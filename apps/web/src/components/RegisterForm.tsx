import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';
import { registerSchema } from '@mm/shared';
import { signUp } from '../lib/auth-client';
import { Button, Field, Notice } from './ui';

type FieldErrors = { name?: string; email?: string; password?: string };

export function RegisterForm() {
  const { t } = useTranslation('auth');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [checkEmail, setCheckEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({ name, email, password });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === 'name') next.name = t('errors.name');
        if (field === 'email') next.email = t('errors.email');
        if (field === 'password') next.password = t('errors.password');
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const { data, error } = await signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
        callbackURL: '/verify-email?verified=1',
      });
      if (error) {
        const message = (error.message ?? '').toLowerCase();
        if (error.status === 422 || message.includes('already')) {
          setFormError(t('errors.emailTaken'));
        } else if (message.includes('password')) {
          setFormError(t('errors.password'));
        } else {
          setFormError(t('errors.generic'));
        }
        return;
      }
      if ((data as { token?: string | null } | null)?.token === null) {
        setCheckEmail(parsed.data.email);
        return;
      }
      window.location.assign('/');
    } catch {
      setFormError(t('errors.generic'));
    } finally {
      setSubmitting(false);
    }
  };

  if (checkEmail) {
    return (
      <div className="grid gap-3">
        <h2 className="text-base font-semibold text-text">
          {t('signUp.checkEmailTitle')}
        </h2>
        <Notice tone="success">
          {t('signUp.checkEmail', { email: checkEmail })}
        </Notice>
        <p className="text-[13px] text-muted">
          <Link
            className="font-medium text-main underline underline-offset-4"
            to="/verify-email"
          >
            {t('signUp.resendLink')}
          </Link>
        </p>
        <p className="text-[13px] text-muted">
          {t('signUp.haveAccount')}{' '}
          <Link
            className="font-medium text-main underline underline-offset-4"
            to="/login"
          >
            {t('signIn.submit')}
          </Link>
        </p>
      </div>
    );
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => void handleSubmit(event)}
      noValidate
    >
      <h2 className="text-base font-semibold text-text">{t('signUp.title')}</h2>
      <Field
        label={t('fields.name')}
        htmlFor="register-name"
        error={errors.name}
      >
        <input
          id="register-name"
          className="input"
          type="text"
          autoComplete="name"
          value={name}
          placeholder={t('namePlaceholder')}
          aria-invalid={errors.name ? 'true' : undefined}
          data-testid="register-name"
          onChange={(event) => setName(event.target.value)}
        />
      </Field>
      <Field
        label={t('fields.email')}
        htmlFor="register-email"
        error={errors.email}
      >
        <input
          id="register-email"
          className="input"
          type="email"
          autoComplete="email"
          value={email}
          placeholder={t('emailPlaceholder')}
          aria-invalid={errors.email ? 'true' : undefined}
          data-testid="register-email"
          onChange={(event) => setEmail(event.target.value)}
        />
      </Field>
      <Field
        label={t('fields.password')}
        htmlFor="register-password"
        error={errors.password}
      >
        <div className="relative">
          <input
            id="register-password"
            className="input pr-12"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            value={password}
            placeholder={t('passwordPlaceholder')}
            aria-invalid={errors.password ? 'true' : undefined}
            data-testid="register-password"
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="btn btn-ghost btn-icon absolute right-0 top-0"
            aria-label={
              showPassword ? t('fields.hidePassword') : t('fields.showPassword')
            }
            onClick={() => setShowPassword((current) => !current)}
          >
            {showPassword ? (
              <EyeOff size={18} aria-hidden />
            ) : (
              <Eye size={18} aria-hidden />
            )}
          </button>
        </div>
      </Field>
      {formError ? <Notice tone="error">{formError}</Notice> : null}
      <Button
        type="submit"
        className="mt-1 w-full"
        loading={submitting}
        data-testid="register-submit"
      >
        {t('signUp.submit')}
      </Button>
      <p className="text-[13px] text-muted">
        {t('signUp.haveAccount')}{' '}
        <Link
          className="font-medium text-main underline underline-offset-4"
          to="/login"
        >
          {t('signIn.submit')}
        </Link>
      </p>
      <p className="text-xs text-faint">{t('secureNote')}</p>
    </form>
  );
}
