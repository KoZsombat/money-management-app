import { Wallet } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LanguageSwitch } from '../../components/LanguageSwitch';

export default function AuthLayout() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col border-x-2 border-black bg-white">
      <header className="flex items-center justify-between gap-3 border-b-2 border-black px-4 py-3">
        <Link
          to="/"
          className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest"
        >
          <Wallet size={20} strokeWidth={1.75} aria-hidden />
          {t('app.name')}
        </Link>
        <LanguageSwitch />
      </header>
      <main className="grid flex-1 content-center p-6">
        <Outlet />
      </main>
    </div>
  );
}
