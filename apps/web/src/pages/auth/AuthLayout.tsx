import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import { BrandMark } from '../../components/BrandMark';
import { TrellisScene } from '../../components/TrellisScene';

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation('auth');
  const { t: tc } = useTranslation();

  return (
    <div className="min-h-dvh bg-bg text-text lg:grid lg:grid-cols-[1.04fr_0.96fr]">
      <aside className="relative hidden overflow-hidden bg-[var(--hero-bg)] p-10 text-[var(--hero-text)] lg:flex lg:flex-col xl:p-12">
        <div className="relative z-10">
          <BrandMark onDark to="/" />
          <h2 className="type-aside mt-16 max-w-[11ch]">{t('aside.title')}</h2>
          <p className="mt-6 max-w-[40ch] text-[17px] leading-[1.65] text-[var(--hero-muted)]">
            {t('aside.lead')}
          </p>
          <ul className="mt-8 grid gap-3 border-t border-[var(--hero-track)] pt-6 text-sm text-[var(--hero-muted)]">
            <li className="flex gap-3">
              <Check
                size={16}
                className="mt-0.5 shrink-0 text-[var(--hero-safe)]"
                aria-hidden
              />
              {t('aside.point1')}
            </li>
            <li className="flex gap-3">
              <Check
                size={16}
                className="mt-0.5 shrink-0 text-[var(--hero-safe)]"
                aria-hidden
              />
              {t('aside.point2')}
            </li>
          </ul>
        </div>
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[310px]"
          aria-hidden
        >
          <TrellisScene kind="auth" />
        </div>
      </aside>
      <div className="flex min-h-dvh flex-col bg-bg">
        <header className="flex items-center justify-between px-5 py-4 lg:hidden">
          <BrandMark to="/" />
        </header>
        <main className="mx-auto flex w-full max-w-[460px] flex-1 flex-col justify-center px-5 py-8 lg:px-10">
          {children}
        </main>
        <p className="mx-auto w-full max-w-[460px] px-5 pb-6 text-xs text-faint lg:px-10">
          {tc('app.privacyNote')}
        </p>
      </div>
    </div>
  );
}
