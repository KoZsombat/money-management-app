import {
  ArrowLeftRight,
  ClipboardList,
  House,
  LogOut,
  Settings,
  Target,
  Upload,
} from 'lucide-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react';
import { signOut, useSession } from '../lib/auth-client';
import { Button } from './ui';
import { Icon } from './Icon';

const NAV_ITEMS: {
  to: string;
  labelKey: string;
  icon: LucideIcon;
  end?: boolean;
}[] = [
  { to: '/home', labelKey: 'nav.home', icon: House, end: true },
  { to: '/transactions', labelKey: 'nav.transactions', icon: ArrowLeftRight },
  { to: '/plan', labelKey: 'nav.plan', icon: ClipboardList },
  { to: '/goals', labelKey: 'nav.goals', icon: Target },
  { to: '/settings', labelKey: 'nav.settings', icon: Settings },
];

function Brand() {
  const { t } = useTranslation();
  return (
    <Link
      to="/home"
      className="flex min-h-11 items-center gap-2.5 text-base font-semibold text-text"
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
          <circle cx="17" cy="14.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      </span>
      {t('app.name')}
    </Link>
  );
}

export function AppShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const user = session.data?.user;

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      navigate('/settings');
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-text lg:grid lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-surface px-4 py-6 lg:flex">
        <Brand />
        <Link to="/import" className="btn btn-primary mt-5 w-full">
          <Icon icon={Upload} size={16} />
          {t('nav.import')}
        </Link>
        <nav aria-label={t('nav.primary')} className="mt-6 flex-1">
          <ul className="grid gap-1">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-row px-3 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-main-subtle text-main'
                        : 'text-muted hover:bg-surface-hover hover:text-text'
                    }`
                  }
                >
                  <Icon icon={item.icon} size={19} />
                  {t(item.labelKey)}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        {user ? (
          <div className="grid gap-2 border-t border-border pt-4">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-text">
                {user.name}
              </p>
            </div>
            <Button
              variant="ghost"
              className="justify-start px-2"
              icon={<Icon icon={LogOut} size={16} />}
              onClick={() => void handleSignOut()}
            >
              {t('actions.signOut')}
            </Button>
          </div>
        ) : null}
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-surface px-4 py-2.5 lg:hidden">
          <Brand />
          <Link to="/import" className="btn btn-primary px-3">
            <Icon icon={Upload} size={16} />
            {t('nav.import')}
          </Link>
        </header>
        <main className="mx-auto w-full max-w-[1040px] flex-1 px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>
        <nav
          aria-label={t('nav.primary')}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-white/10 bg-[var(--hero-bg)] pb-[env(safe-area-inset-bottom)] lg:hidden"
        >
          <ul className="grid grid-cols-5 gap-1 px-2 py-1.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-[52px] flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[11px] font-semibold leading-none tracking-[-0.02em] transition-colors ${
                      isActive
                        ? 'bg-[var(--hero-safe)] text-[#042015]'
                        : 'text-white/70 hover:bg-white/10 hover:text-white'
                    }`
                  }
                >
                  <Icon icon={item.icon} size={19} />
                  <span className="whitespace-nowrap">{t(item.labelKey)}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
