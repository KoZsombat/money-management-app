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
import { BrandMark } from './BrandMark';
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

export function AppShell() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const session = useSession();
  const user = session.data?.user;
  const initials =
    (user?.name ?? '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'T';

  const handleSignOut = async () => {
    try {
      await signOut();
      navigate('/login', { replace: true });
    } catch {
      navigate('/settings');
    }
  };

  return (
    <div className="min-h-dvh bg-bg text-text lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      <aside className="app-side sticky top-0 hidden h-dvh flex-col px-4 py-6 lg:flex">
        <div className="px-2">
          <BrandMark onDark to="/home" />
        </div>
        <p className="mt-1 px-2 text-xs text-[var(--hero-muted)]">
          {t('app.tagline')}
        </p>
        <Link to="/import" className="btn btn-hero mt-6 w-full">
          <Icon icon={Upload} size={17} />
          {t('nav.import')}
        </Link>
        <nav aria-label={t('nav.primary')} className="mt-7 flex-1">
          <ul className="grid gap-1.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-11 items-center gap-3 rounded-control px-3.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'bg-[var(--hero-safe)] font-semibold text-[var(--hero-on-safe)]'
                        : 'text-[var(--hero-muted)] hover:bg-[var(--hero-track)] hover:text-[var(--hero-text)]'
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
          <div className="grid gap-3 border-t border-[var(--hero-track)] pt-4">
            <div className="flex min-w-0 items-center gap-3 px-1">
              <span
                aria-hidden
                className="flex size-10 shrink-0 items-center justify-center rounded-control bg-[var(--hero-track)] text-[13px] font-semibold text-[var(--hero-text)]"
              >
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[var(--hero-text)]">
                  {user.name}
                </p>
                <p className="truncate text-xs text-[var(--hero-muted)]">
                  {user.email}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="flex min-h-11 items-center gap-2 rounded-control px-3 text-sm font-medium text-[var(--hero-muted)] transition-colors hover:bg-[var(--hero-track)] hover:text-[var(--hero-text)]"
              onClick={() => void handleSignOut()}
            >
              <Icon icon={LogOut} size={16} />
              {t('actions.signOut')}
            </button>
          </div>
        ) : null}
      </aside>

      <div className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border-subtle bg-bg px-4 py-2.5 lg:hidden">
          <BrandMark to="/home" />
          <Link to="/import" className="btn btn-primary min-h-11 px-3.5">
            <Icon icon={Upload} size={16} />
            {t('nav.import')}
          </Link>
        </header>
        <main className="mx-auto w-full max-w-[1120px] flex-1 px-4 pb-28 pt-5 lg:px-8 lg:pb-12 lg:pt-8">
          <Outlet />
        </main>
        <nav aria-label={t('nav.primary')} className="app-bottom-nav lg:hidden">
          <ul className="grid grid-cols-5 gap-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to} className="min-w-0">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-[52px] w-full min-w-0 flex-col items-center justify-center gap-1 rounded-control px-1 text-xs font-semibold leading-none tracking-[-0.01em] transition-colors ${
                      isActive
                        ? 'bg-[var(--hero-safe)] text-[var(--hero-on-safe)]'
                        : 'text-[var(--hero-muted)] hover:bg-[var(--hero-track)] hover:text-[var(--hero-text)]'
                    }`
                  }
                >
                  <Icon icon={item.icon} size={19} />
                  <span className="app-nav-label whitespace-nowrap">
                    {t(item.labelKey)}
                  </span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}
