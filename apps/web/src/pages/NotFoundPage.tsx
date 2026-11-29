import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { labelClass, primaryButtonClass } from '../components/ui';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="grid gap-3 border-2 border-black bg-white p-6">
      <p className={labelClass}>404</p>
      <h1 className="text-2xl font-bold uppercase tracking-wide">
        {t('errors.notFoundTitle')}
      </h1>
      <p className="text-sm">{t('errors.notFoundDescription')}</p>
      <Link className={`${primaryButtonClass} w-fit`} to="/">
        {t('errors.goHome')}
      </Link>
    </div>
  );
}
