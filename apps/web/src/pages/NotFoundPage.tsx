import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <div className="card mx-auto grid max-w-md gap-3 p-6 text-center">
      <h1 className="text-xl font-semibold">
        {t('errors.notFoundTitle')}
      </h1>
      <p className="text-sm text-muted">{t('errors.notFoundDescription')}</p>
      <div className="flex justify-center">
        <Link to="/home" className="btn btn-primary">
          {t('errors.goHome')}
        </Link>
      </div>
    </div>
  );
}
