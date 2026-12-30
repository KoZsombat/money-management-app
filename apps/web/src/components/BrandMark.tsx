import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

export function BrandMark({
  to = '/',
  onDark = false,
  className = '',
}: {
  to?: string;
  onDark?: boolean;
  className?: string;
}) {
  const { t } = useTranslation();

  return (
    <Link
      to={to}
      className={`inline-flex min-h-11 items-center gap-3 text-[19px] font-semibold tracking-[-0.025em] ${
        onDark ? 'text-[var(--hero-text)]' : 'text-text'
      } ${className}`}
    >
      <img
        src="/brand/trellis-mark.png"
        alt=""
        width={38}
        height={38}
        className="size-[38px] shrink-0"
      />
      {t('app.name')}
    </Link>
  );
}
