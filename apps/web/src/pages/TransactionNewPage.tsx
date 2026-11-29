import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Field,
  PageHeader,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
} from '../components/ui';
import { MOCK_CATEGORIES } from '../lib/mock-data';

export default function TransactionNewPage() {
  const { t } = useTranslation('transactions');

  return (
    <div className="grid gap-4">
      <PageHeader title={t('new.title')} subtitle={t('new.subtitle')} />

      <div className="grid gap-4 border-2 border-black bg-white p-4">
        <fieldset className="grid gap-1">
          <legend className={labelClass}>{t('new.kind')}</legend>
          <div className="flex gap-4 pt-1">
            <label className="flex items-center gap-2 text-sm font-bold uppercase">
              <input
                className="size-4 accent-black"
                type="radio"
                name="kind"
                value="expense"
                defaultChecked
              />
              {t('kind.expense')}
            </label>
            <label className="flex items-center gap-2 text-sm font-bold uppercase">
              <input
                className="size-4 accent-black"
                type="radio"
                name="kind"
                value="income"
              />
              {t('kind.income')}
            </label>
          </div>
        </fieldset>

        <Field label={t('new.amount')} htmlFor="new-amount">
          <input
            id="new-amount"
            className={`${inputClass} font-mono text-2xl`}
            inputMode="decimal"
            placeholder={t('new.amountPlaceholder')}
            autoFocus
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('new.category')} htmlFor="new-category">
            <select id="new-category" className={inputClass} defaultValue="food">
              {MOCK_CATEGORIES.map((category) => (
                <option key={category.id} value={category.key}>
                  {t(`categories.${category.key}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('new.date')} htmlFor="new-date">
            <input
              id="new-date"
              className={inputClass}
              type="date"
              defaultValue="2026-11-29"
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t('new.merchant')} htmlFor="new-merchant">
              <input
                id="new-merchant"
                className={inputClass}
                placeholder={t('new.merchantPlaceholder')}
              />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field label={t('new.note')} htmlFor="new-note">
              <textarea
                id="new-note"
                className={`${inputClass} min-h-24`}
                placeholder={t('new.notePlaceholder')}
              />
            </Field>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link className={primaryButtonClass} to="/transactions">
            {t('new.submit')}
          </Link>
          <Link className={secondaryButtonClass} to="/transactions">
            {t('actions.cancel')}
          </Link>
        </div>
      </div>
    </div>
  );
}
