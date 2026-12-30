import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../components/BrandMark';

export default function NotFoundPage() {
  const { t } = useTranslation();

  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-5 py-10 text-text">
      <div className="grid w-full max-w-md justify-items-center gap-4 text-center">
        <BrandMark to="/" />
        <div className="card grid w-full gap-3 p-7">
          <h1 className="type-section">{t('errors.notFoundTitle')}</h1>
          <p className="text-sm text-muted">
            {t('errors.notFoundDescription')}
          </p>
          <div className="mt-2 flex justify-center">
            <Link to="/home" className="btn btn-primary">
              {t('errors.goHome')}
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
