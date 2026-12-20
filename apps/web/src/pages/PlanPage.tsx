import { useMemo, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Pause, Play, Plus, Trash2 } from 'lucide-react';
import {
  computePeriodPlans,
  detectRecurring,
  isIsoDate,
  mergeEffectiveBills,
  normalizeMonthly,
  parseAmountToMinor,
  todayLocalIso,
  type Cadence,
  type EffectiveBill,
  type LocalCategory,
  type LocalIncomeSource,
  type LocalPeriod,
} from '@mm/shared';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  SectionTitle,
  Segmented,
} from '../components/ui';
import { CategoryIcon } from '../components/CategoryIcon';
import { useAppData } from '../lib/data';
import { useFormat } from '../lib/format';
import { minorToAmountInput } from '../lib/money-input';

type Tab = 'bills' | 'income' | 'semesters';

const ALL_CADENCES: Cadence[] = [
  'weekly',
  'biweekly',
  'monthly',
  'quarterly',
  'semiannual',
  'yearly',
  'irregular',
];

type Status = {
  tone: 'success' | 'warning' | 'error';
  text: string;
} | null;

export default function PlanPage() {
  const { t } = useTranslation('plan');
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab: Tab =
    tabParam === 'income' || tabParam === 'semesters' ? tabParam : 'bills';

  const setTab = (next: Tab) => {
    setSearchParams(next === 'bills' ? {} : { tab: next }, { replace: true });
  };

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div>
        <Segmented<Tab>
          label={t('title')}
          value={tab}
          onChange={setTab}
          items={[
            {
              value: 'bills',
              label: t('tabs.bills'),
              testId: 'plan-tab-bills',
            },
            {
              value: 'income',
              label: t('tabs.income'),
              testId: 'plan-tab-income',
            },
            {
              value: 'semesters',
              label: t('tabs.semesters'),
              testId: 'plan-tab-semesters',
            },
          ]}
        />
      </div>
      {tab === 'bills' ? <BillsTab /> : null}
      {tab === 'income' ? <IncomeTab /> : null}
      {tab === 'semesters' ? <SemestersTab /> : null}
    </div>
  );
}

function BillsTab() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const { data, actions } = useAppData();
  const today = todayLocalIso();
  const currency = data.profile?.currency ?? 'HUF';
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const categories = useMemo(
    () =>
      [...data.categories]
        .filter(
          (category) => category.kind === 'expense' && !category.isArchived,
        )
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data.categories],
  );

  const detected = useMemo(
    () => detectRecurring(data.transactions, { today }),
    [data.transactions, today],
  );
  const effectiveBills = mergeEffectiveBills(
    data.recurringItems,
    detected,
    data.prefs.dismissedDetected,
  );
  const dismissedDetected = detected.filter((bill) =>
    data.prefs.dismissedDetected.includes(bill.key),
  );
  const monthlyTotal = effectiveBills
    .filter((bill) => bill.isActive)
    .reduce(
      (sum, bill) => sum + normalizeMonthly(bill.amountMinor, bill.cadence),
      0,
    );

  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cadence, setCadence] = useState<Cadence>('monthly');
  const [nextDueOn, setNextDueOn] = useState(today);
  const [categoryKey, setCategoryKey] = useState(categories[0]?.key ?? 'other');
  const [errors, setErrors] = useState<{
    name?: string;
    amount?: string;
    date?: string;
  }>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCadence, setEditCadence] = useState<Cadence>('monthly');
  const [editNextDue, setEditNextDue] = useState(today);
  const [editCategory, setEditCategory] = useState(
    categories[0]?.key ?? 'other',
  );
  const [editErrors, setEditErrors] = useState<{
    name?: string;
    amount?: string;
    date?: string;
  }>({});

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: { name?: string; amount?: string; date?: string } = {};
    const amountMinor = parseAmountToMinor(amount, currency);
    if (!name.trim()) nextErrors.name = t('errors.name');
    if (amountMinor === null || amountMinor <= 0) {
      nextErrors.amount = t('errors.amount');
    }
    if (!nextDueOn || !isIsoDate(nextDueOn)) nextErrors.date = t('errors.date');
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    try {
      await actions.addRecurringItem({
        name: name.trim(),
        amountMinor: Math.abs(amountMinor ?? 0),
        currency,
        cadence,
        nextDueOn,
        categoryKey,
      });
      setName('');
      setAmount('');
      setCadence('monthly');
      setNextDueOn(today);
      setStatus({ tone: 'success', text: t('bills.added') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const startEditBill = (bill: EffectiveBill) => {
    setEditingId(bill.id);
    setEditName(bill.name);
    setEditAmount(minorToAmountInput(bill.amountMinor, bill.currency));
    setEditCadence(bill.cadence);
    setEditNextDue(bill.nextDueOn);
    setEditCategory(bill.categoryKey);
    setEditErrors({});
  };

  const saveBillEdit = async (
    event: FormEvent<HTMLFormElement>,
    bill: EffectiveBill,
  ) => {
    event.preventDefault();
    if (!bill.scheduledId) return;
    setStatus(null);
    const nextErrors: { name?: string; amount?: string; date?: string } = {};
    const amountMinor = parseAmountToMinor(editAmount, bill.currency);
    if (!editName.trim()) nextErrors.name = t('errors.name');
    if (amountMinor === null || amountMinor <= 0) {
      nextErrors.amount = t('errors.amount');
    }
    if (!editNextDue || !isIsoDate(editNextDue)) {
      nextErrors.date = t('errors.date');
    }
    if (Object.keys(nextErrors).length > 0) {
      setEditErrors(nextErrors);
      return;
    }
    setEditErrors({});
    try {
      await actions.updateRecurringItem(bill.scheduledId, {
        name: editName.trim(),
        amountMinor: Math.abs(amountMinor ?? 0),
        cadence: editCadence,
        nextDueOn: editNextDue,
        categoryKey: editCategory,
      });
      setEditingId(null);
      setStatus({ tone: 'success', text: t('bills.updated') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const runAction = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setStatus(null);
    try {
      await action();
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    } finally {
      setBusy(null);
    }
  };

  const cadenceLabel = (value: Cadence) => t(`cadence.${value}`);

  return (
    <div className="grid gap-4">
      {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}

      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle
          title={t('bills.title')}
          hint={t('bills.hint')}
          aside={
            <span className="chip chip-main" data-testid="bills-monthly-total">
              {t('bills.monthlyTotal', {
                amount: format.money(monthlyTotal, currency),
              })}
            </span>
          }
        />
        {effectiveBills.length === 0 ? (
          <EmptyState title={t('bills.emptyTitle')} body={t('bills.empty')} />
        ) : (
          <ul className="grid gap-2" data-testid="plan-bills-list">
            {effectiveBills.map((bill) => (
              <li
                key={bill.id}
                className="grid gap-2 rounded-row border border-border-subtle p-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                data-testid="bill-row"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-sm font-medium text-text">
                      {bill.name}
                    </span>
                    <span
                      className={`chip ${
                        bill.source === 'detected'
                          ? 'chip-main'
                          : 'chip-neutral'
                      }`}
                    >
                      {bill.source === 'detected'
                        ? t('bills.auto')
                        : t('bills.scheduled')}
                    </span>
                    {!bill.isActive ? (
                      <span className="chip chip-neutral">
                        {t('bills.paused')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {format.money(bill.amountMinor, bill.currency)} ·{' '}
                    {cadenceLabel(bill.cadence)} ·{' '}
                    {t('bills.nextDue', {
                      date: format.date(bill.nextDueOn),
                    })}
                    {bill.nextDueOn < today ? ` · ${t('bills.overdue')}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                  {bill.isActive ? (
                    <Button
                      variant="secondary"
                      data-testid="bill-mark-paid"
                      loading={busy === `paid-${bill.id}`}
                      onClick={() =>
                        void runAction(`paid-${bill.id}`, async () => {
                          await actions.markBillPaid(bill, today);
                          setStatus({
                            tone: 'success',
                            text: t('bills.paidToday'),
                          });
                        })
                      }
                    >
                      {t('bills.markPaid')}
                    </Button>
                  ) : null}
                  {bill.source === 'scheduled' && bill.scheduledId ? (
                    <>
                      <Button
                        variant="ghost"
                        data-testid="bill-edit"
                        aria-label={`${t('bills.edit')}: ${bill.name}`}
                        onClick={() => startEditBill(bill)}
                      >
                        {t('bills.edit')}
                      </Button>
                      <Button
                        variant="ghost"
                        icon={
                          bill.isActive ? (
                            <Pause size={15} aria-hidden />
                          ) : (
                            <Play size={15} aria-hidden />
                          )
                        }
                        aria-label={
                          bill.isActive
                            ? t('bills.pause', { name: bill.name })
                            : t('bills.resume', { name: bill.name })
                        }
                        loading={busy === `toggle-${bill.id}`}
                        onClick={() =>
                          void runAction(`toggle-${bill.id}`, async () => {
                            await actions.updateRecurringItem(
                              bill.scheduledId!,
                              { isActive: !bill.isActive },
                            );
                          })
                        }
                      >
                        {bill.isActive
                          ? t('bills.pauseShort')
                          : t('bills.resumeShort')}
                      </Button>
                      <Button
                        variant="ghost"
                        icon={<Trash2 size={15} aria-hidden />}
                        aria-label={t('bills.remove', { name: bill.name })}
                        loading={busy === `delete-${bill.id}`}
                        onClick={() =>
                          void runAction(`delete-${bill.id}`, async () => {
                            await actions.deleteRecurringItem(
                              bill.scheduledId!,
                            );
                            setStatus({
                              tone: 'success',
                              text: t('bills.removed'),
                            });
                          })
                        }
                      >
                        {tc('actions.delete')}
                      </Button>
                    </>
                  ) : (
                    <Button
                      variant="ghost"
                      aria-label={t('bills.dismiss', { name: bill.name })}
                      loading={busy === `dismiss-${bill.id}`}
                      onClick={() =>
                        void runAction(`dismiss-${bill.id}`, async () => {
                          await actions.dismissDetected(bill.key);
                          setStatus({
                            tone: 'success',
                            text: t('bills.dismissed'),
                          });
                        })
                      }
                    >
                      {t('bills.dismissShort')}
                    </Button>
                  )}
                </div>
                {bill.source === 'scheduled' &&
                bill.scheduledId &&
                editingId === bill.id ? (
                  <form
                    className="grid gap-3 border-t border-border-subtle pt-3 sm:col-span-2"
                    onSubmit={(event) => void saveBillEdit(event, bill)}
                    noValidate
                    data-testid="bill-edit-form"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label={t('bills.form.name')}
                        htmlFor={`bill-edit-name-${bill.id}`}
                        error={editErrors.name}
                      >
                        <input
                          id={`bill-edit-name-${bill.id}`}
                          className="input"
                          value={editName}
                          data-testid="bill-edit-name"
                          onChange={(event) => setEditName(event.target.value)}
                        />
                      </Field>
                      <Field
                        label={`${t('bills.form.amount')} (${tc(`currencies.${bill.currency}`)})`}
                        htmlFor={`bill-edit-amount-${bill.id}`}
                        error={editErrors.amount}
                      >
                        <input
                          id={`bill-edit-amount-${bill.id}`}
                          className="input money"
                          inputMode="decimal"
                          value={editAmount}
                          data-testid="bill-edit-amount"
                          onChange={(event) =>
                            setEditAmount(event.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={t('bills.form.cadence')}
                        htmlFor={`bill-edit-cadence-${bill.id}`}
                      >
                        <select
                          id={`bill-edit-cadence-${bill.id}`}
                          className="input"
                          value={editCadence}
                          data-testid="bill-edit-cadence"
                          onChange={(event) =>
                            setEditCadence(event.target.value as Cadence)
                          }
                        >
                          {ALL_CADENCES.map((value) => (
                            <option key={value} value={value}>
                              {cadenceLabel(value)}
                            </option>
                          ))}
                        </select>
                      </Field>
                      <Field
                        label={t('bills.form.nextDueOn')}
                        htmlFor={`bill-edit-due-${bill.id}`}
                        error={editErrors.date}
                      >
                        <input
                          id={`bill-edit-due-${bill.id}`}
                          className="input"
                          type="date"
                          value={editNextDue}
                          data-testid="bill-edit-due"
                          onChange={(event) =>
                            setEditNextDue(event.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={t('bills.form.category')}
                        htmlFor={`bill-edit-category-${bill.id}`}
                      >
                        <select
                          id={`bill-edit-category-${bill.id}`}
                          className="input"
                          value={editCategory}
                          data-testid="bill-edit-category"
                          onChange={(event) =>
                            setEditCategory(event.target.value)
                          }
                        >
                          {categories.map((category) => (
                            <option key={category.id} value={category.key}>
                              {tc(`categories.${category.key}`, {
                                defaultValue: category.name,
                              })}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" data-testid="bill-edit-save">
                        {tc('actions.save')}
                      </Button>
                      <Button
                        variant="secondary"
                        data-testid="bill-edit-cancel"
                        onClick={() => setEditingId(null)}
                      >
                        {tc('actions.cancel')}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        {dismissedDetected.length > 0 ? (
          <div className="border-t border-border-subtle pt-3">
            <p className="text-[13px] text-muted">
              {t('bills.dismissedTitle')}
            </p>
            <ul className="mt-2 grid gap-1">
              {dismissedDetected.map((bill) => (
                <li
                  key={bill.id}
                  className="flex min-h-11 items-center justify-between gap-2 text-sm"
                >
                  <span className="text-muted">{bill.name}</span>
                  <Button
                    variant="ghost"
                    loading={busy === `restore-${bill.id}`}
                    onClick={() =>
                      void runAction(`restore-${bill.id}`, async () => {
                        await actions.restoreDetected(bill.key);
                        setStatus({
                          tone: 'success',
                          text: t('bills.restored'),
                        });
                      })
                    }
                  >
                    {t('bills.restore')}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Card>

      <Card className="grid gap-4 p-4 sm:p-5">
        <SectionTitle
          title={t('bills.form.title')}
          hint={t('bills.detectHint')}
        />
        <form
          className="grid gap-3"
          onSubmit={(event) => void handleAdd(event)}
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t('bills.form.name')}
              htmlFor="bill-name"
              error={errors.name}
            >
              <input
                id="bill-name"
                className="input"
                value={name}
                placeholder={t('bills.form.namePlaceholder')}
                data-testid="bill-name"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field
              label={`${t('bills.form.amount')} (${tc(`currencies.${currency}`)})`}
              htmlFor="bill-amount"
              error={errors.amount}
            >
              <input
                id="bill-amount"
                className="input money"
                inputMode="decimal"
                value={amount}
                placeholder="90 000"
                data-testid="bill-amount"
                onChange={(event) => setAmount(event.target.value)}
              />
            </Field>
            <Field label={t('bills.form.cadence')} htmlFor="bill-cadence">
              <select
                id="bill-cadence"
                className="input"
                value={cadence}
                data-testid="bill-cadence"
                onChange={(event) => setCadence(event.target.value as Cadence)}
              >
                {ALL_CADENCES.map((value) => (
                  <option key={value} value={value}>
                    {cadenceLabel(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              label={t('bills.form.nextDueOn')}
              htmlFor="bill-due"
              error={errors.date}
            >
              <input
                id="bill-due"
                className="input"
                type="date"
                value={nextDueOn}
                data-testid="bill-due"
                onChange={(event) => setNextDueOn(event.target.value)}
              />
            </Field>
            <Field label={t('bills.form.category')} htmlFor="bill-category">
              <select
                id="bill-category"
                className="input"
                value={categoryKey}
                data-testid="bill-category"
                onChange={(event) => setCategoryKey(event.target.value)}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.key}>
                    {tc(`categories.${category.key}`, {
                      defaultValue: category.name,
                    })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div>
            <Button
              type="submit"
              icon={<Plus size={16} aria-hidden />}
              data-testid="bill-submit"
            >
              {t('bills.form.submit')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function IncomeTab() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const { data, actions } = useAppData();
  const currency = data.profile?.currency ?? 'HUF';
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [cadence, setCadence] = useState<Cadence>('monthly');
  const [errors, setErrors] = useState<{ name?: string; amount?: string }>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCadence, setEditCadence] = useState<Cadence>('monthly');
  const [editErrors, setEditErrors] = useState<{
    name?: string;
    amount?: string;
  }>({});

  const monthlyIncome = data.incomeSources
    .filter((source) => source.isActive)
    .reduce(
      (sum, source) =>
        sum + normalizeMonthly(source.amountMinor, source.cadence),
      0,
    );

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: { name?: string; amount?: string } = {};
    const amountMinor = parseAmountToMinor(amount, currency);
    if (!name.trim()) nextErrors.name = t('errors.name');
    if (amountMinor === null || amountMinor <= 0) {
      nextErrors.amount = t('errors.amount');
    }
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }
    setErrors({});
    try {
      await actions.addIncomeSource({
        name: name.trim(),
        amountMinor: Math.abs(amountMinor ?? 0),
        currency,
        cadence,
      });
      setName('');
      setAmount('');
      setCadence('monthly');
      setStatus({ tone: 'success', text: t('income.added') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const startEditIncome = (source: LocalIncomeSource) => {
    setEditingId(source.id);
    setEditName(source.name);
    setEditAmount(minorToAmountInput(source.amountMinor, source.currency));
    setEditCadence(source.cadence);
    setEditErrors({});
  };

  const saveIncomeEdit = async (
    event: FormEvent<HTMLFormElement>,
    source: LocalIncomeSource,
  ) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: { name?: string; amount?: string } = {};
    const amountMinor = parseAmountToMinor(editAmount, source.currency);
    if (!editName.trim()) nextErrors.name = t('errors.name');
    if (amountMinor === null || amountMinor <= 0) {
      nextErrors.amount = t('errors.amount');
    }
    if (Object.keys(nextErrors).length > 0) {
      setEditErrors(nextErrors);
      return;
    }
    setEditErrors({});
    try {
      await actions.updateIncomeSource(source.id, {
        name: editName.trim(),
        amountMinor: Math.abs(amountMinor ?? 0),
        cadence: editCadence,
      });
      setEditingId(null);
      setStatus({ tone: 'success', text: t('income.updated') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const runAction = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setStatus(null);
    try {
      await action();
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="grid gap-4">
      {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}
      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle
          title={t('income.title')}
          hint={t('income.hint')}
          aside={
            <span className="chip chip-main">
              {t('income.monthlyTotal', {
                amount: format.money(monthlyIncome, currency),
              })}
            </span>
          }
        />
        {data.incomeSources.length === 0 ? (
          <EmptyState title={t('income.emptyTitle')} body={t('income.empty')} />
        ) : (
          <ul className="grid gap-2" data-testid="plan-income-list">
            {data.incomeSources.map((source) => (
              <li
                key={source.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-row border border-border-subtle p-3"
                data-testid="income-row"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-text">
                      {source.name}
                    </span>
                    {!source.isActive ? (
                      <span className="chip chip-neutral">
                        {t('income.paused')}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {format.money(source.amountMinor, source.currency)} ·{' '}
                    {t(`cadence.${source.cadence}`)} ·{' '}
                    {format.money(
                      normalizeMonthly(source.amountMinor, source.cadence),
                      source.currency,
                    )}{' '}
                    / {t('income.perMonth')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Button
                    variant="ghost"
                    data-testid="income-edit"
                    aria-label={`${t('income.edit')}: ${source.name}`}
                    onClick={() => startEditIncome(source)}
                  >
                    {t('income.edit')}
                  </Button>
                  <Button
                    variant="ghost"
                    icon={
                      source.isActive ? (
                        <Pause size={15} aria-hidden />
                      ) : (
                        <Play size={15} aria-hidden />
                      )
                    }
                    loading={busy === `toggle-${source.id}`}
                    onClick={() =>
                      void runAction(`toggle-${source.id}`, async () => {
                        await actions.updateIncomeSource(source.id, {
                          isActive: !source.isActive,
                        });
                      })
                    }
                  >
                    {source.isActive ? t('income.pause') : t('income.resume')}
                  </Button>
                  <Button
                    variant="ghost"
                    icon={<Trash2 size={15} aria-hidden />}
                    loading={busy === `delete-${source.id}`}
                    onClick={() =>
                      void runAction(`delete-${source.id}`, async () => {
                        await actions.deleteIncomeSource(source.id);
                        setStatus({
                          tone: 'success',
                          text: t('income.removed'),
                        });
                      })
                    }
                  >
                    {tc('actions.delete')}
                  </Button>
                </div>
                {editingId === source.id ? (
                  <form
                    className="grid w-full gap-3 border-t border-border-subtle pt-3"
                    onSubmit={(event) => void saveIncomeEdit(event, source)}
                    noValidate
                    data-testid="income-edit-form"
                  >
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label={t('income.form.name')}
                        htmlFor={`income-edit-name-${source.id}`}
                        error={editErrors.name}
                      >
                        <input
                          id={`income-edit-name-${source.id}`}
                          className="input"
                          value={editName}
                          data-testid="income-edit-name"
                          onChange={(event) => setEditName(event.target.value)}
                        />
                      </Field>
                      <Field
                        label={`${t('income.form.amount')} (${tc(`currencies.${source.currency}`)})`}
                        htmlFor={`income-edit-amount-${source.id}`}
                        error={editErrors.amount}
                      >
                        <input
                          id={`income-edit-amount-${source.id}`}
                          className="input money"
                          inputMode="decimal"
                          value={editAmount}
                          data-testid="income-edit-amount"
                          onChange={(event) =>
                            setEditAmount(event.target.value)
                          }
                        />
                      </Field>
                      <Field
                        label={t('income.form.cadence')}
                        htmlFor={`income-edit-cadence-${source.id}`}
                      >
                        <select
                          id={`income-edit-cadence-${source.id}`}
                          className="input"
                          value={editCadence}
                          data-testid="income-edit-cadence"
                          onChange={(event) =>
                            setEditCadence(event.target.value as Cadence)
                          }
                        >
                          {ALL_CADENCES.map((value) => (
                            <option key={value} value={value}>
                              {t(`cadence.${value}`)}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button type="submit" data-testid="income-edit-save">
                        {tc('actions.save')}
                      </Button>
                      <Button
                        variant="secondary"
                        data-testid="income-edit-cancel"
                        onClick={() => setEditingId(null)}
                      >
                        {tc('actions.cancel')}
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card className="grid gap-4 p-4 sm:p-5">
        <SectionTitle title={t('income.form.title')} />
        <form
          className="grid gap-3"
          onSubmit={(event) => void handleAdd(event)}
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t('income.form.name')}
              htmlFor="income-name"
              error={errors.name}
            >
              <input
                id="income-name"
                className="input"
                value={name}
                placeholder={t('income.form.namePlaceholder')}
                data-testid="income-name"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field
              label={`${t('income.form.amount')} (${tc(`currencies.${currency}`)})`}
              htmlFor="income-amount"
              error={errors.amount}
            >
              <input
                id="income-amount"
                className="input money"
                inputMode="decimal"
                value={amount}
                placeholder="150 000"
                data-testid="income-amount"
                onChange={(event) => setAmount(event.target.value)}
              />
            </Field>
            <Field label={t('income.form.cadence')} htmlFor="income-cadence">
              <select
                id="income-cadence"
                className="input"
                value={cadence}
                data-testid="income-cadence"
                onChange={(event) => setCadence(event.target.value as Cadence)}
              >
                {ALL_CADENCES.map((value) => (
                  <option key={value} value={value}>
                    {t(`cadence.${value}`)}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div>
            <Button
              type="submit"
              icon={<Plus size={16} aria-hidden />}
              data-testid="income-submit"
            >
              {t('income.form.submit')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}

function SemestersTab() {
  const { t } = useTranslation('plan');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const { data, actions } = useAppData();
  const today = todayLocalIso();
  const currency = data.profile?.currency ?? 'HUF';
  const [status, setStatus] = useState<Status>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{
    kind: 'period' | 'cost';
    id: string;
  } | null>(null);

  const categories = useMemo(
    () =>
      [...data.categories]
        .filter(
          (category) => category.kind === 'expense' && !category.isArchived,
        )
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [data.categories],
  );
  const plans = computePeriodPlans(
    data.periods,
    data.bigCosts,
    data.incomeSources,
    today,
    currency,
  );

  const [periodLabel, setPeriodLabel] = useState('');
  const [periodStart, setPeriodStart] = useState(today);
  const [periodEnd, setPeriodEnd] = useState('');
  const [periodErrors, setPeriodErrors] = useState<{
    label?: string;
    dates?: string;
  }>({});

  const [costPeriodId, setCostPeriodId] = useState('');
  const [costName, setCostName] = useState('');
  const [costAmount, setCostAmount] = useState('');
  const [costDueOn, setCostDueOn] = useState(today);
  const [costCategory, setCostCategory] = useState(
    categories[0]?.key ?? 'other',
  );
  const [costErrors, setCostErrors] = useState<{
    name?: string;
    amount?: string;
    date?: string;
  }>({});
  const activePeriodId = costPeriodId || data.periods[0]?.id || '';

  const handleAddPeriod = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: { label?: string; dates?: string } = {};
    if (!periodLabel.trim()) nextErrors.label = t('semesters.errors.label');
    if (
      !isIsoDate(periodStart) ||
      !isIsoDate(periodEnd) ||
      periodEnd <= periodStart
    ) {
      nextErrors.dates = t('semesters.errors.dates');
    }
    if (Object.keys(nextErrors).length > 0) {
      setPeriodErrors(nextErrors);
      return;
    }
    setPeriodErrors({});
    try {
      await actions.addPeriod({
        label: periodLabel.trim(),
        startsOn: periodStart,
        endsOn: periodEnd,
      });
      setPeriodLabel('');
      setPeriodEnd('');
      setStatus({ tone: 'success', text: t('semesters.periodAdded') });
    } catch {
      setStatus({ tone: 'error', text: t('semesters.errors.save') });
    }
  };

  const handleAddCost = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: { name?: string; amount?: string; date?: string } = {};
    const amountMinor = parseAmountToMinor(costAmount, currency);
    if (!costName.trim()) nextErrors.name = t('semesters.errors.name');
    if (amountMinor === null || amountMinor <= 0) {
      nextErrors.amount = t('semesters.errors.amount');
    }
    if (!costDueOn || !isIsoDate(costDueOn)) {
      nextErrors.date = t('semesters.errors.date');
    }
    if (Object.keys(nextErrors).length > 0) {
      setCostErrors(nextErrors);
      return;
    }
    setCostErrors({});
    if (!activePeriodId) return;
    try {
      await actions.addBigCost({
        periodId: activePeriodId,
        name: costName.trim(),
        amountMinor: Math.abs(amountMinor ?? 0),
        currency,
        dueOn: costDueOn,
        categoryKey: costCategory,
      });
      setCostName('');
      setCostAmount('');
      setStatus({ tone: 'success', text: t('semesters.costAdded') });
    } catch {
      setStatus({ tone: 'error', text: t('semesters.errors.save') });
    }
  };

  const runAction = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setStatus(null);
    try {
      await action();
    } catch {
      setStatus({ tone: 'error', text: t('semesters.errors.save') });
    } finally {
      setBusy(null);
    }
  };

  const confirmLabel =
    confirm?.kind === 'period'
      ? t('semesters.deletePeriodConfirmTitle')
      : t('semesters.deleteCostConfirmTitle');
  const confirmBody =
    confirm?.kind === 'period'
      ? t('semesters.deletePeriodConfirmBody')
      : t('semesters.deleteCostConfirmBody');

  return (
    <div className="grid gap-4">
      {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}

      {plans.length === 0 ? (
        <Card className="p-4 sm:p-5">
          <EmptyState
            title={t('semesters.emptyPeriodsTitle')}
            body={t('semesters.emptyPeriods')}
          />
        </Card>
      ) : (
        <div className="grid gap-3" data-testid="plan-semesters">
          {plans.map(({ period, status: periodStatus, summary, bigCosts }) => (
            <Card
              key={period.id}
              className="grid gap-3 p-4 sm:p-5"
              data-testid="semester-row"
            >
              <SectionTitle
                title={period.label}
                hint={format.monthRange(period.startsOn, period.endsOn)}
                aside={
                  <div className="flex items-center gap-2">
                    <span
                      className={`chip ${
                        periodStatus === 'current'
                          ? 'chip-main'
                          : 'chip-neutral'
                      }`}
                    >
                      {t(`semesters.status.${periodStatus}`)}
                    </span>
                    <Button
                      variant="ghost"
                      icon={<Trash2 size={15} aria-hidden />}
                      aria-label={`${t('semesters.deletePeriod')}: ${period.label}`}
                      onClick={() =>
                        setConfirm({ kind: 'period', id: period.id })
                      }
                    >
                      {tc('actions.delete')}
                    </Button>
                  </div>
                }
              />
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted">
                    {t('semesters.summary.total')}
                  </dt>
                  <dd className="money mt-0.5 text-lg font-semibold">
                    {format.money(summary.totalBigCostsMinor, summary.currency)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">
                    {t('semesters.summary.unpaid')}
                  </dt>
                  <dd className="money mt-0.5 text-lg font-semibold">
                    {format.money(
                      summary.unpaidBigCostsMinor,
                      summary.currency,
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">
                    {t('semesters.summary.setAside')}
                  </dt>
                  <dd className="money mt-0.5 text-lg font-semibold">
                    {format.money(
                      summary.monthlySetAsideMinor,
                      summary.currency,
                    )}
                  </dd>
                  <p className="text-xs text-muted">
                    {t('semesters.summary.monthsLeft', {
                      count: summary.monthsRemaining,
                    })}
                  </p>
                </div>
                <div>
                  <dt className="text-xs text-muted">
                    {t('semesters.summary.income')}
                  </dt>
                  <dd className="money mt-0.5 text-lg font-semibold">
                    {format.money(summary.incomeMinor, summary.currency)}
                  </dd>
                  <p className="text-xs text-muted">
                    {t('semesters.summary.months', {
                      count: summary.monthsInPeriod,
                    })}
                  </p>
                </div>
                <div>
                  <dt className="text-xs text-muted">
                    {t('semesters.summary.remaining')}
                  </dt>
                  <dd
                    className={`money mt-0.5 text-lg font-semibold ${
                      summary.remainingMinor < 0 ? 'text-danger' : ''
                    }`}
                  >
                    {format.money(summary.remainingMinor, summary.currency)}
                  </dd>
                </div>
              </dl>
              <div className="border-t border-border-subtle pt-3">
                <h3 className="text-sm font-semibold">
                  {t('semesters.bigCosts')}
                </h3>
                {bigCosts.length === 0 ? (
                  <p className="mt-1 text-sm text-muted">
                    {t('semesters.noBigCosts')}
                  </p>
                ) : (
                  <ul className="mt-2 grid gap-2">
                    {bigCosts.map((cost) => (
                      <li
                        key={cost.id}
                        className="flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle py-2 last:border-0"
                        data-testid="bigcost-row"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <CategoryIcon categoryKey={cost.categoryKey} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-text">
                              {cost.name}
                            </p>
                            <p className="text-xs text-muted">
                              {t('semesters.due', {
                                date: format.date(cost.dueOn),
                              })}
                              {!cost.isPaid && cost.dueOn < today
                                ? ` · ${t('semesters.overdue')}`
                                : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="money text-sm font-medium">
                            {format.money(cost.amountMinor, cost.currency)}
                          </span>
                          <span
                            className={`chip ${
                              cost.isPaid ? 'chip-main' : 'chip-accent'
                            }`}
                          >
                            {cost.isPaid
                              ? t('semesters.paid')
                              : t('semesters.unpaid')}
                          </span>
                          {!cost.isPaid ? (
                            <Button
                              variant="secondary"
                              loading={busy === `paid-${cost.id}`}
                              onClick={() =>
                                void runAction(`paid-${cost.id}`, async () => {
                                  await actions.markBigCostPaid(cost.id, today);
                                  setStatus({
                                    tone: 'success',
                                    text: t('semesters.paidToday'),
                                  });
                                })
                              }
                            >
                              {t('semesters.markPaid')}
                            </Button>
                          ) : null}
                          <Button
                            variant="ghost"
                            icon={<Trash2 size={15} aria-hidden />}
                            aria-label={`${tc('actions.delete')}: ${cost.name}`}
                            onClick={() =>
                              setConfirm({ kind: 'cost', id: cost.id })
                            }
                          >
                            {tc('actions.delete')}
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <Card className="grid gap-4 p-4 sm:p-5">
          <SectionTitle title={t('semesters.form.title')} />
          <form
            className="grid gap-3"
            onSubmit={(event) => void handleAddPeriod(event)}
            noValidate
          >
            <Field
              label={t('semesters.form.label')}
              htmlFor="period-label"
              error={periodErrors.label}
            >
              <input
                id="period-label"
                className="input"
                value={periodLabel}
                placeholder={t('semesters.form.labelPlaceholder')}
                data-testid="period-label"
                onChange={(event) => setPeriodLabel(event.target.value)}
              />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label={t('semesters.form.startsOn')}
                htmlFor="period-start"
              >
                <input
                  id="period-start"
                  className="input"
                  type="date"
                  value={periodStart}
                  data-testid="period-start"
                  onChange={(event) => setPeriodStart(event.target.value)}
                />
              </Field>
              <Field
                label={t('semesters.form.endsOn')}
                htmlFor="period-end"
                error={periodErrors.dates}
              >
                <input
                  id="period-end"
                  className="input"
                  type="date"
                  value={periodEnd}
                  data-testid="period-end"
                  onChange={(event) => setPeriodEnd(event.target.value)}
                />
              </Field>
            </div>
            <div>
              <Button
                type="submit"
                icon={<Plus size={16} aria-hidden />}
                data-testid="period-submit"
              >
                {t('semesters.form.submit')}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="grid gap-4 p-4 sm:p-5">
          <SectionTitle
            title={t('semesters.costForm.title')}
            hint={
              data.periods.length === 0
                ? t('semesters.costForm.needPeriod')
                : undefined
            }
          />
          {data.periods.length > 0 ? (
            <form
              className="grid gap-3"
              onSubmit={(event) => void handleAddCost(event)}
              noValidate
            >
              <Field
                label={t('semesters.costForm.period')}
                htmlFor="bigcost-period"
              >
                <select
                  id="bigcost-period"
                  className="input"
                  value={activePeriodId}
                  data-testid="bigcost-period"
                  onChange={(event) => setCostPeriodId(event.target.value)}
                >
                  {data.periods.map((period: LocalPeriod) => (
                    <option key={period.id} value={period.id}>
                      {period.label}
                    </option>
                  ))}
                </select>
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field
                  label={t('semesters.costForm.name')}
                  htmlFor="bigcost-name"
                  error={costErrors.name}
                >
                  <input
                    id="bigcost-name"
                    className="input"
                    value={costName}
                    placeholder={t('semesters.costForm.namePlaceholder')}
                    data-testid="bigcost-name"
                    onChange={(event) => setCostName(event.target.value)}
                  />
                </Field>
                <Field
                  label={`${t('semesters.costForm.amount')} (${tc(`currencies.${currency}`)})`}
                  htmlFor="bigcost-amount"
                  error={costErrors.amount}
                >
                  <input
                    id="bigcost-amount"
                    className="input money"
                    inputMode="decimal"
                    value={costAmount}
                    placeholder="240 000"
                    data-testid="bigcost-amount"
                    onChange={(event) => setCostAmount(event.target.value)}
                  />
                </Field>
                <Field
                  label={t('semesters.costForm.dueOn')}
                  htmlFor="bigcost-due"
                  error={costErrors.date}
                >
                  <input
                    id="bigcost-due"
                    className="input"
                    type="date"
                    value={costDueOn}
                    data-testid="bigcost-due"
                    onChange={(event) => setCostDueOn(event.target.value)}
                  />
                </Field>
                <Field
                  label={t('semesters.costForm.category')}
                  htmlFor="bigcost-category"
                >
                  <select
                    id="bigcost-category"
                    className="input"
                    value={costCategory}
                    data-testid="bigcost-category"
                    onChange={(event) => setCostCategory(event.target.value)}
                  >
                    {categories.map((category: LocalCategory) => (
                      <option key={category.id} value={category.key}>
                        {tc(`categories.${category.key}`, {
                          defaultValue: category.name,
                        })}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
              <div>
                <Button
                  type="submit"
                  icon={<Plus size={16} aria-hidden />}
                  data-testid="bigcost-submit"
                >
                  {t('semesters.costForm.submit')}
                </Button>
              </div>
            </form>
          ) : null}
        </Card>
      </div>

      <ConfirmDialog
        open={confirm !== null}
        title={confirmLabel}
        body={confirmBody}
        confirmLabel={tc('actions.delete')}
        cancelLabel={tc('actions.cancel')}
        onClose={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.kind === 'period') {
            void actions.deletePeriod(confirm.id);
          } else {
            void actions.deleteBigCost(confirm.id);
          }
        }}
      />
    </div>
  );
}
