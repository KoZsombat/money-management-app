import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '../../components/LanguageSwitch';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();

  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <Link
            to="/"
            className="flex min-h-11 items-center gap-2 text-base font-semibold"
          >
            <span
              className="inline-flex size-8 items-center justify-center rounded-control bg-main text-on-main"
              aria-hidden
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <rect x="3" y="6" width="18" height="13" rx="2" />
                <path d="M3 10h18" />
                <circle
                  cx="17"
                  cy="14.5"
                  r="1"
                  fill="currentColor"
                  stroke="none"
                />
              </svg>
            </span>
            {t('app.name')}
          </Link>
          <LanguageSwitch />
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-[440px] content-start gap-4 px-4 py-8 sm:py-12">
        {children}
      </main>
    </div>
  );
}
