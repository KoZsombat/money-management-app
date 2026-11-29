import {
  ArrowLeftRight,
  ClipboardList,
  House,
  Settings,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Icon } from './Icon';

const TABS: {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
}[] = [
  { to: '/', label: 'nav.home', icon: House, end: true },
  { to: '/transactions', label: 'nav.transactions', icon: ArrowLeftRight },
  { to: '/plan', label: 'nav.plan', icon: ClipboardList },
  { to: '/goals', label: 'nav.goals', icon: Target },
  { to: '/settings', label: 'nav.settings', icon: Settings },
];

export function BottomNav() {
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('nav.primary')}
      className="fixed bottom-0 left-1/2 z-40 w-full max-w-3xl -translate-x-1/2 border-t-2 border-black bg-white"
    >
      <ul className="grid grid-cols-5 divide-x-2 divide-black">
        {TABS.map((tab) => (
          <li key={tab.to}>
            <NavLink
              to={tab.to}
              end={tab.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 px-0.5 py-2 text-[9px] leading-tight font-bold uppercase tracking-tight ${
                  isActive ? 'bg-black text-white' : 'bg-white text-black'
                }`
              }
            >
              <Icon icon={tab.icon} size={20} />
              <span>{t(tab.label)}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
