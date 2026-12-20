import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  parseAmountToMinor,
  todayLocalIso,
  type CategoryKind,
} from '@mm/shared';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  LinkButton,
  Notice,
  PageHeader,
  Segmented,
} from '../components/ui';
import { useAppData } from '../lib/data';
import { minorToAmountInput } from '../lib/money-input';

export default function TransactionNewPage() {
  const { t } = useTranslation('transactions');
  const { t: tc } = useTranslation();
  const navigate = useNavigate();
  const params = useParams();
  const { data, actions } = useAppData();
  const editingId = params.id;
  const existing = editingId
    ? data.transactions.find((transaction) => transaction.id === editingId)
    : undefined;
  const currency = existing?.currency ?? data.profile?.currency ?? 'HUF';

  const categories = useMemo(
    () =>
      [...data.categories]
        .filter((category) => !category.isArchived)
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data.categories],
  );

  const initialKind: CategoryKind = existing?.kind ?? 'expense';
  const [kind, setKind] = useState<CategoryKind>(initialKind);
  const [amountInput, setAmountInput] = useState(
    existing ? minorToAmountInput(existing.amountMinor, existing.currency) : '',
  );
  const [categoryKey, setCategoryKey] = useState(
    existing?.categoryKey ??
      categories.find((category) => category.kind === initialKind)?.key ??
      'other',
  );
  const [occurredOn, setOccurredOn] = useState(
    existing?.occurredOn ?? todayLocalIso(),
  );
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [errors, setErrors] = useState<{ amount?: string; date?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (editingId && !existing) {
    return (
      <div className="grid gap-4">
        <PageHeader title={t('edit.title')} subtitle={t('edit.notFound')} />
        <div>
          <LinkButton to="/transactions" variant="secondary">
            {t('edit.backToList')}
          </LinkButton>
        </div>
      </div>
    );
  }

  const kindCategories = categories.filter(
    (category) => category.kind === kind,
  );

  const changeKind = (next: CategoryKind) => {
    setKind(next);
    const options = categories.filter((category) => category.kind === next);
    if (!options.some((category) => category.key === categoryKey)) {
      setCategoryKey(options[0]?.key ?? 'other');
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);
    const nextErrors: { amount?: string; date?: string } = {};
    const amountMinor = parseAmountToMinor(amountInput, currency);
    if (amountMinor === null || amountMinor <= 0) {
      nextErrors.amount = t('errors.amount');
    }
    if (!occurredOn) {
      nextErrors.date = t('errors.date');
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    setSaving(true);
    try {
      const payload = {
        kind,
        amountMinor: Math.abs(amountMinor ?? 0),
        currency,
        categoryKey,
        occurredOn,
        merchant: merchant.trim() || null,
        note: note.trim() || null,
      };
      if (existing) {
        await actions.updateTransaction(existing.id, payload);
      } else {
        await actions.createTransaction({
          ...payload,
          source: 'manual',
          importHash: null,
        });
      }
      navigate('/transactions', { state: { notice: 'saved' } });
    } catch (error) {
      setFormError(
        error instanceof Error && error.message === 'no_account'
          ? t('errors.noAccount')
          : t('errors.save'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!existing) return;
    try {
      await actions.deleteTransaction(existing.id);
      navigate('/transactions', { state: { notice: 'deleted' } });
    } catch {
      setFormError(t('errors.save'));
    }
  };

  return (
    <div className="grid gap-4">
      <PageHeader
        title={existing ? t('edit.title') : t('new.title')}
        subtitle={existing ? t('edit.subtitle') : t('new.subtitle')}
      />

      <Card className="grid gap-4 p-4 sm:p-5">
        <form
          className="grid gap-4"
          onSubmit={(event) => void handleSubmit(event)}
          noValidate
        >
          <div className="grid gap-1">
            <span className="field-label">{t('new.kind')}</span>
            <div>
              <Segmented<CategoryKind>
                label={t('new.kind')}
                value={kind}
                onChange={changeKind}
                items={[
                  {
                    value: 'expense',
                    label: tc('kind.expense'),
                    testId: 'tx-kind-expense',
                  },
                  {
                    value: 'income',
                    label: tc('kind.income'),
                    testId: 'tx-kind-income',
                  },
                ]}
              />
            </div>
          </div>

          <Field
            label={`${t('new.amount')} (${tc(`currencies.${currency}`)})`}
            htmlFor="tx-amount"
            error={errors.amount}
          >
            <input
              id="tx-amount"
              className="input money text-2xl"
              inputMode="decimal"
              value={amountInput}
              placeholder={t('new.amountPlaceholder')}
              aria-invalid={errors.amount ? 'true' : undefined}
              data-testid="tx-amount"
              onChange={(event) => setAmountInput(event.target.value)}
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t('new.category')} htmlFor="tx-category">
              <select
                id="tx-category"
                className="input"
                value={categoryKey}
                data-testid="tx-category"
                onChange={(event) => setCategoryKey(event.target.value)}
              >
                {kindCategories.map((category) => (
                  <option key={category.id} value={category.key}>
                    {tc(`categories.${category.key}`, {
                      defaultValue: category.name,
                    })}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t('new.date')} htmlFor="tx-date" error={errors.date}>
              <input
                id="tx-date"
                className="input"
                type="date"
                value={occurredOn}
                data-testid="tx-date"
                onChange={(event) => setOccurredOn(event.target.value)}
              />
            </Field>
            <Field label={t('new.merchant')} htmlFor="tx-merchant">
              <input
                id="tx-merchant"
                className="input"
                value={merchant}
                placeholder={t('new.merchantPlaceholder')}
                data-testid="tx-merchant"
                onChange={(event) => setMerchant(event.target.value)}
              />
            </Field>
            <Field label={t('new.note')} htmlFor="tx-note">
              <input
                id="tx-note"
                className="input"
                value={note}
                placeholder={t('new.notePlaceholder')}
                data-testid="tx-note"
                onChange={(event) => setNote(event.target.value)}
              />
            </Field>
          </div>

          {formError ? <Notice tone="error">{formError}</Notice> : null}

          <div className="flex flex-wrap gap-2">
            <Button type="submit" loading={saving} data-testid="tx-submit">
              {existing ? tc('actions.save') : t('new.submit')}
            </Button>
            <LinkButton to="/transactions" variant="secondary">
              {tc('actions.cancel')}
            </LinkButton>
          </div>
        </form>

        {existing ? (
          <div className="border-t border-border pt-4">
            <Button
              variant="danger"
              onClick={() => setConfirmDelete(true)}
              data-testid="tx-delete"
            >
              {t('edit.delete')}
            </Button>
          </div>
        ) : null}
      </Card>

      <p className="text-xs text-faint">
        <Link to="/transactions" className="underline underline-offset-4">
          {t('edit.backToList')}
        </Link>
      </p>

      <ConfirmDialog
        open={confirmDelete}
        title={t('edit.deleteConfirmTitle')}
        body={t('edit.deleteConfirmBody')}
        confirmLabel={t('edit.delete')}
        cancelLabel={tc('actions.cancel')}
        onConfirm={() => void handleDelete()}
        onClose={() => setConfirmDelete(false)}
      />
    </div>
  );
}
