import { CloudOff, Wallet } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BottomNav } from './BottomNav';

export function AppShell() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col border-x-2 border-black bg-white">
      <header className="flex items-center justify-between gap-3 border-b-2 border-black px-4 py-3">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest"
        >
          <Wallet size={20} strokeWidth={1.75} aria-hidden />
          {t('app.name')}
        </Link>
        <span className="inline-flex items-center gap-1 border border-black px-2 py-1 text-[10px] font-bold uppercase tracking-wider">
          <CloudOff size={14} strokeWidth={1.75} aria-hidden />
          {t('status.localOnly')}
        </span>
      </header>
      <main className="flex-1 px-4 pt-4 pb-28">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
