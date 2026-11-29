import type { Language } from '@mm/shared';
import { useTranslation } from 'react-i18next';
import { changeLanguage } from '../i18n';
import { inputClass } from './ui';

export function LanguageSwitch() {
  const { i18n, t } = useTranslation();
  const current: Language = i18n.language.startsWith('hu') ? 'hu' : 'en';

  return (
    <select
      className={`${inputClass} w-auto py-1 text-xs font-bold uppercase tracking-wider`}
      value={current}
      aria-label={t('language.label')}
      onChange={(event) => {
        void changeLanguage(event.target.value === 'hu' ? 'hu' : 'en');
      }}
    >
      <option value="en">{t('language.en')}</option>
      <option value="hu">{t('language.hu')}</option>
    </select>
  );
}
