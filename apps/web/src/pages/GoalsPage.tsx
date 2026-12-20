import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  addMonths,
  computeGoalPlan,
  computeGoalProgress,
  isIsoDate,
  milestonesFor,
  parseAmountToMinor,
  todayLocalIso,
  type LocalGoal,
} from '@mm/shared';
import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Notice,
  PageHeader,
  ProgressBar,
  SectionTitle,
} from '../components/ui';
import { useAppData } from '../lib/data';
import { useFormat } from '../lib/format';
import { minorToAmountInput } from '../lib/money-input';

type Status = { tone: 'success' | 'warning' | 'error'; text: string } | null;

export default function GoalsPage() {
  const { t } = useTranslation('goals');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const { data, actions } = useAppData();
  const today = todayLocalIso();
  const currency = data.profile?.currency ?? 'HUF';

  const [status, setStatus] = useState<Status>(null);
  const [selectedId, setSelectedId] = useState<string>('');
  const [confirmDelete, setConfirmDelete] = useState<LocalGoal | null>(null);

  const [name, setName] = useState('');
  const [targetInput, setTargetInput] = useState('');
  const [savedInput, setSavedInput] = useState('');
  const [dateInput, setDateInput] = useState('');
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    target?: string;
    saved?: string;
    date?: string;
  }>({});

  const selectedGoal =
    data.goals.find((goal) => goal.id === selectedId) ?? data.goals[0] ?? null;
  const calcCurrency = selectedGoal?.currency ?? currency;

  const [calcTarget, setCalcTarget] = useState('');
  const [calcSaved, setCalcSaved] = useState('');
  const [calcDate, setCalcDate] = useState('');
  const [contributeInput, setContributeInput] = useState('');
  const [contributeError, setContributeError] = useState<string | null>(null);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editSaved, setEditSaved] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editErrors, setEditErrors] = useState<{
    name?: string;
    target?: string;
    saved?: string;
    date?: string;
  }>({});
  const [celebrate, setCelebrate] = useState<{
    name: string;
    percent: number;
    amountMinor: number;
  } | null>(null);

  useEffect(() => {
    if (!selectedGoal) return;
    setCalcTarget(
      minorToAmountInput(selectedGoal.targetAmountMinor, selectedGoal.currency),
    );
    setCalcSaved(
      minorToAmountInput(
        selectedGoal.currentAmountMinor,
        selectedGoal.currency,
      ),
    );
    setCalcDate(selectedGoal.targetDate ?? addMonths(today, 6));
    setContributeInput('');
    setContributeError(null);
  }, [selectedGoal, today]);

  useEffect(() => {
    if (!celebrate) return;
    const timer = window.setTimeout(() => setCelebrate(null), 1400);
    return () => window.clearTimeout(timer);
  }, [celebrate]);

  const handleAddGoal = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: {
      name?: string;
      target?: string;
      saved?: string;
      date?: string;
    } = {};
    const targetMinor = parseAmountToMinor(targetInput, currency);
    const savedMinor =
      savedInput.trim() === '' ? 0 : parseAmountToMinor(savedInput, currency);
    if (!name.trim()) nextErrors.name = t('errors.name');
    if (targetMinor === null || targetMinor <= 0) {
      nextErrors.target = t('errors.target');
    }
    if (savedMinor === null || savedMinor < 0) {
      nextErrors.saved = t('errors.amount');
    }
    if (dateInput && !isIsoDate(dateInput)) nextErrors.date = t('errors.date');
    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }
    setFormErrors({});
    try {
      await actions.addGoal({
        name: name.trim(),
        targetAmountMinor: Math.abs(targetMinor ?? 0),
        currentAmountMinor: Math.max(0, savedMinor ?? 0),
        currency,
        targetDate: dateInput || null,
      });
      setName('');
      setTargetInput('');
      setSavedInput('');
      setDateInput('');
      setStatus({ tone: 'success', text: t('added') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const handleContribute = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedGoal) return;
    setStatus(null);
    const amountMinor = parseAmountToMinor(contributeInput, currency);
    if (amountMinor === null || amountMinor <= 0) {
      setContributeError(t('errors.amount'));
      return;
    }
    setContributeError(null);
    const before = computeGoalProgress(selectedGoal);
    const savedBefore = selectedGoal.currentAmountMinor;
    const target = selectedGoal.targetAmountMinor;
    try {
      await actions.contributeToGoal(selectedGoal.id, Math.abs(amountMinor));
      const savedAfter = savedBefore + Math.abs(amountMinor);
      const crossed = milestonesFor({
        targetAmountMinor: target,
        currentAmountMinor: savedAfter,
      })
        .filter((milestone) => milestone.reached)
        .filter(
          (milestone) =>
            !milestonesFor({
              targetAmountMinor: target,
              currentAmountMinor: savedBefore,
            }).find((previous) => previous.percent === milestone.percent)
              ?.reached,
        )
        .pop();
      if (crossed) {
        setCelebrate({
          name: selectedGoal.name,
          percent: crossed.percent,
          amountMinor: crossed.amountMinor,
        });
      } else if (before.achieved === false && savedAfter >= target) {
        setCelebrate({
          name: selectedGoal.name,
          percent: 100,
          amountMinor: target,
        });
      }
      setContributeInput('');
      setStatus({ tone: 'success', text: t('contributed') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const calcPlan = useMemo(() => {
    if (!selectedGoal) return null;
    const targetMinor = parseAmountToMinor(calcTarget, calcCurrency);
    const savedMinor = parseAmountToMinor(calcSaved, calcCurrency) ?? 0;
    if (targetMinor === null || targetMinor <= 0) return null;
    return computeGoalPlan({
      id: selectedGoal.id,
      targetMinor,
      savedMinor: Math.max(0, savedMinor),
      targetDate: isIsoDate(calcDate)
        ? calcDate
        : (selectedGoal.targetDate ?? addMonths(today, 6)),
      today,
      currency: calcCurrency,
    });
  }, [selectedGoal, calcTarget, calcSaved, calcDate, calcCurrency, today]);

  const startEditingGoal = (goal: LocalGoal) => {
    setEditingGoalId(goal.id);
    setEditName(goal.name);
    setEditTarget(minorToAmountInput(goal.targetAmountMinor, goal.currency));
    setEditSaved(minorToAmountInput(goal.currentAmountMinor, goal.currency));
    setEditDate(goal.targetDate ?? '');
    setEditErrors({});
  };

  const saveGoalEdit = async (
    event: FormEvent<HTMLFormElement>,
    goal: LocalGoal,
  ) => {
    event.preventDefault();
    setStatus(null);
    const nextErrors: {
      name?: string;
      target?: string;
      saved?: string;
      date?: string;
    } = {};
    const targetMinor = parseAmountToMinor(editTarget, goal.currency);
    const savedMinor =
      editSaved.trim() === ''
        ? 0
        : parseAmountToMinor(editSaved, goal.currency);
    if (!editName.trim()) nextErrors.name = t('errors.name');
    if (targetMinor === null || targetMinor <= 0) {
      nextErrors.target = t('errors.target');
    }
    if (savedMinor === null || savedMinor < 0) {
      nextErrors.saved = t('errors.amount');
    }
    if (editDate && !isIsoDate(editDate)) nextErrors.date = t('errors.date');
    if (Object.keys(nextErrors).length > 0) {
      setEditErrors(nextErrors);
      return;
    }
    setEditErrors({});
    try {
      await actions.updateGoal(goal.id, {
        name: editName.trim(),
        targetAmountMinor: Math.abs(targetMinor ?? 0),
        currentAmountMinor: Math.max(0, savedMinor ?? 0),
        targetDate: editDate || null,
      });
      setEditingGoalId(null);
      setStatus({ tone: 'success', text: t('updated') });
    } catch {
      setStatus({ tone: 'error', text: t('errors.save') });
    }
  };

  const milestoneBanner = useMemo(() => {
    if (!selectedGoal) return null;
    const progress = computeGoalProgress(selectedGoal);
    if (progress.nextMilestone) {
      return t('milestones.next', {
        percent: progress.nextMilestone.percent,
        amount: format.money(progress.nextMilestone.amountMinor, currency),
        remaining: format.money(
          progress.nextMilestone.remainingToMinor,
          currency,
        ),
      });
    }
    return t('milestones.done');
  }, [selectedGoal, currency, format, t]);

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}

      {data.goals.length === 0 ? (
        <Card className="p-4 sm:p-5">
          <EmptyState title={t('noGoalsTitle')} body={t('noGoals')} />
        </Card>
      ) : (
        <Card className="p-4 sm:p-5">
          <SectionTitle title={t('goalList')} />
          <ul className="grid gap-3" data-testid="goal-list">
            {data.goals.map((goal) => {
              const progress = computeGoalProgress(goal);
              const milestones = milestonesFor(goal);
              const isSelected = selectedGoal?.id === goal.id;
              return (
                <li
                  key={goal.id}
                  className={`grid gap-3 rounded-row border p-3 ${
                    isSelected ? 'border-main' : 'border-border-subtle'
                  }`}
                  data-testid="goal-card"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-text">
                          {t('goalProgress', { name: goal.name })}
                        </p>
                        {progress.achieved ? (
                          <span className="chip chip-main">
                            {t('achieved')}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        {goal.targetDate
                          ? t('targetDateValue', {
                              date: format.date(goal.targetDate),
                            })
                          : t('noDate')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        variant="secondary"
                        aria-pressed={isSelected}
                        data-testid="goal-select"
                        onClick={() => setSelectedId(goal.id)}
                      >
                        {isSelected ? t('selected') : t('useInCalculator')}
                      </Button>
                      <Button
                        variant="ghost"
                        icon={<Pencil size={15} aria-hidden />}
                        data-testid="goal-edit"
                        aria-label={`${t('edit')}: ${goal.name}`}
                        onClick={() => startEditingGoal(goal)}
                      >
                        {t('edit')}
                      </Button>
                      <Button
                        variant="ghost"
                        icon={<Trash2 size={15} aria-hidden />}
                        aria-label={`${t('delete')}: ${goal.name}`}
                        onClick={() => setConfirmDelete(goal)}
                      >
                        {tc('actions.delete')}
                      </Button>
                    </div>
                  </div>
                  {editingGoalId === goal.id ? (
                    <form
                      className="grid gap-3 rounded-row border border-border-subtle p-3"
                      onSubmit={(event) => void saveGoalEdit(event, goal)}
                      noValidate
                      data-testid="goal-edit-form"
                    >
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field
                          label={t('form.name')}
                          htmlFor={`goal-edit-name-${goal.id}`}
                          error={editErrors.name}
                        >
                          <input
                            id={`goal-edit-name-${goal.id}`}
                            className="input"
                            value={editName}
                            data-testid="goal-edit-name"
                            onChange={(event) =>
                              setEditName(event.target.value)
                            }
                          />
                        </Field>
                        <Field
                          label={`${t('form.target')} (${tc(`currencies.${goal.currency}`)})`}
                          htmlFor={`goal-edit-target-${goal.id}`}
                          error={editErrors.target}
                        >
                          <input
                            id={`goal-edit-target-${goal.id}`}
                            className="input money"
                            inputMode="decimal"
                            value={editTarget}
                            data-testid="goal-edit-target"
                            onChange={(event) =>
                              setEditTarget(event.target.value)
                            }
                          />
                        </Field>
                        <Field
                          label={`${t('form.saved')} (${tc(`currencies.${goal.currency}`)})`}
                          htmlFor={`goal-edit-saved-${goal.id}`}
                          error={editErrors.saved}
                        >
                          <input
                            id={`goal-edit-saved-${goal.id}`}
                            className="input money"
                            inputMode="decimal"
                            value={editSaved}
                            data-testid="goal-edit-saved"
                            onChange={(event) =>
                              setEditSaved(event.target.value)
                            }
                          />
                        </Field>
                        <Field
                          label={t('form.date')}
                          htmlFor={`goal-edit-date-${goal.id}`}
                          error={editErrors.date}
                        >
                          <input
                            id={`goal-edit-date-${goal.id}`}
                            className="input"
                            type="date"
                            value={editDate}
                            data-testid="goal-edit-date"
                            onChange={(event) =>
                              setEditDate(event.target.value)
                            }
                          />
                        </Field>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" data-testid="goal-edit-save">
                          {tc('actions.save')}
                        </Button>
                        <Button
                          variant="secondary"
                          data-testid="goal-edit-cancel"
                          onClick={() => setEditingGoalId(null)}
                        >
                          {tc('actions.cancel')}
                        </Button>
                      </div>
                    </form>
                  ) : null}
                  <ProgressBar
                    percent={progress.percent}
                    label={t('progress')}
                  />
                  <div className="flex flex-wrap justify-between gap-2 text-xs text-muted">
                    <span>
                      {t('saved')}:{' '}
                      <span className="money font-medium text-text">
                        {format.money(goal.currentAmountMinor, goal.currency)}
                      </span>
                    </span>
                    <span>
                      {t('target')}:{' '}
                      <span className="money font-medium text-text">
                        {format.money(goal.targetAmountMinor, goal.currency)}
                      </span>
                    </span>
                  </div>
                  <ul className="flex flex-wrap gap-1.5">
                    {milestones.map((milestone) => (
                      <li
                        key={milestone.percent}
                        className={`chip ${
                          milestone.reached ? 'chip-main' : 'chip-neutral'
                        }`}
                      >
                        {milestone.reached ? (
                          <Check size={12} aria-hidden />
                        ) : null}
                        {t('milestoneChip', {
                          percent: milestone.percent,
                          amount: format.money(milestone.amountMinor, currency),
                        })}
                      </li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className="grid gap-4 p-4 sm:p-5">
        <SectionTitle title={t('form.title')} />
        <form
          className="grid gap-3"
          onSubmit={(event) => void handleAddGoal(event)}
          noValidate
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={t('form.name')}
              htmlFor="goal-name"
              error={formErrors.name}
            >
              <input
                id="goal-name"
                className="input"
                value={name}
                placeholder={t('form.namePlaceholder')}
                data-testid="goal-name"
                onChange={(event) => setName(event.target.value)}
              />
            </Field>
            <Field
              label={`${t('form.target')} (${tc(`currencies.${currency}`)})`}
              htmlFor="goal-target"
              error={formErrors.target}
            >
              <input
                id="goal-target"
                className="input money"
                inputMode="decimal"
                value={targetInput}
                placeholder="300 000"
                data-testid="goal-target"
                onChange={(event) => setTargetInput(event.target.value)}
              />
            </Field>
            <Field
              label={`${t('form.saved')} (${tc(`currencies.${currency}`)})`}
              htmlFor="goal-saved"
              error={formErrors.saved}
            >
              <input
                id="goal-saved"
                className="input money"
                inputMode="decimal"
                value={savedInput}
                placeholder="0"
                data-testid="goal-saved"
                onChange={(event) => setSavedInput(event.target.value)}
              />
            </Field>
            <Field
              label={t('form.date')}
              htmlFor="goal-date"
              error={formErrors.date}
            >
              <input
                id="goal-date"
                className="input"
                type="date"
                value={dateInput}
                data-testid="goal-date"
                onChange={(event) => setDateInput(event.target.value)}
              />
            </Field>
          </div>
          <div>
            <Button
              type="submit"
              icon={<Plus size={16} aria-hidden />}
              data-testid="goal-submit"
            >
              {t('form.submit')}
            </Button>
          </div>
        </form>
      </Card>

      {selectedGoal ? (
        <>
          <Card className="grid gap-4 p-4 sm:p-5">
            <SectionTitle
              title={t('calculator')}
              hint={t('calculatorHint')}
              aside={
                <span className="chip chip-neutral">
                  {t('selectedGoalLabel', { name: selectedGoal.name })}
                </span>
              }
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <Field
                label={`${t('targetAmount')} (${tc(`currencies.${currency}`)})`}
                htmlFor="calc-target"
              >
                <input
                  id="calc-target"
                  className="input money"
                  inputMode="decimal"
                  value={calcTarget}
                  data-testid="calc-target"
                  onChange={(event) => setCalcTarget(event.target.value)}
                />
              </Field>
              <Field
                label={`${t('savedAmount')} (${tc(`currencies.${currency}`)})`}
                htmlFor="calc-saved"
              >
                <input
                  id="calc-saved"
                  className="input money"
                  inputMode="decimal"
                  value={calcSaved}
                  data-testid="calc-saved"
                  onChange={(event) => setCalcSaved(event.target.value)}
                />
              </Field>
              <Field label={t('targetDate')} htmlFor="calc-date">
                <input
                  id="calc-date"
                  className="input"
                  type="date"
                  value={calcDate}
                  data-testid="calc-date"
                  onChange={(event) => setCalcDate(event.target.value)}
                />
              </Field>
            </div>
            {calcPlan ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-row bg-bg-subtle p-3">
                    <p className="text-xs text-muted">{t('requiredMonthly')}</p>
                    <p
                      className="money mt-1 text-xl font-semibold"
                      data-testid="goal-plan-monthly"
                    >
                      {format.money(
                        calcPlan.requiredMonthlyMinor,
                        calcPlan.currency,
                      )}
                    </p>
                  </div>
                  <div className="rounded-row bg-bg-subtle p-3">
                    <p className="text-xs text-muted">{t('requiredWeekly')}</p>
                    <p
                      className="money mt-1 text-xl font-semibold"
                      data-testid="goal-plan-weekly"
                    >
                      {format.money(
                        calcPlan.requiredWeeklyMinor,
                        calcPlan.currency,
                      )}
                    </p>
                  </div>
                </div>
                <dl className="grid">
                  <div className="ledger-row text-sm">
                    <dt className="text-muted">{t('target')}</dt>
                    <dd className="money font-medium">
                      {format.money(calcPlan.targetMinor, calcPlan.currency)}
                    </dd>
                  </div>
                  <div className="ledger-row text-sm">
                    <dt className="text-muted">{t('saved')}</dt>
                    <dd className="money font-medium">
                      {format.money(calcPlan.savedMinor, calcPlan.currency)}
                    </dd>
                  </div>
                  <div className="ledger-row text-sm">
                    <dt className="text-muted">{t('monthsLeftLabel')}</dt>
                    <dd className="money font-medium">
                      {calcPlan.achieved
                        ? t('achieved')
                        : t('monthsLeft', { count: calcPlan.monthsLeft })}
                    </dd>
                  </div>
                </dl>
                <div className="overflow-x-auto">
                  <table
                    className="w-full border-collapse text-left text-sm"
                    data-testid="goal-scenarios"
                  >
                    <thead>
                      <tr className="border-b border-border">
                        <th className="py-2 pr-3 text-xs font-medium text-muted">
                          {t('scenario')}
                        </th>
                        <th className="py-2 pr-3 text-right text-xs font-medium text-muted">
                          {t('monthly')}
                        </th>
                        <th className="py-2 pr-3 text-right text-xs font-medium text-muted">
                          {t('weekly')}
                        </th>
                        <th className="py-2 text-right text-xs font-medium text-muted">
                          {t('finishBy')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {calcPlan.scenarios.map((scenario) => (
                        <tr
                          key={scenario.key}
                          className="border-b border-border-subtle last:border-0"
                        >
                          <td className="py-2 pr-3">
                            {t(`scenariosList.${scenario.key}`)}
                          </td>
                          <td className="money py-2 pr-3 text-right">
                            {format.money(
                              scenario.monthlyMinor,
                              calcPlan.currency,
                            )}
                          </td>
                          <td className="money py-2 pr-3 text-right">
                            {format.money(
                              scenario.weeklyMinor,
                              calcPlan.currency,
                            )}
                          </td>
                          <td className="money py-2 text-right">
                            {calcPlan.achieved
                              ? t('achieved')
                              : format.date(scenario.finishOn)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <Notice tone="warning">{t('invalidTarget')}</Notice>
            )}
          </Card>

          <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
            <Card className="grid gap-3 p-4 sm:p-5">
              <SectionTitle
                title={t('contribute.title')}
                hint={t('contribute.hint')}
                aside={
                  <span className="chip chip-neutral">
                    {format.money(selectedGoal.currentAmountMinor, currency)}
                  </span>
                }
              />
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(event) => void handleContribute(event)}
              >
                <div className="min-w-[180px] flex-1">
                  <Field
                    label={`${t('contribute.label')} (${tc(`currencies.${currency}`)})`}
                    htmlFor="goal-contribute"
                    error={contributeError}
                  >
                    <input
                      id="goal-contribute"
                      className="input money"
                      inputMode="decimal"
                      value={contributeInput}
                      placeholder="10 000"
                      data-testid="goal-contribute-input"
                      onChange={(event) =>
                        setContributeInput(event.target.value)
                      }
                    />
                  </Field>
                </div>
                <Button type="submit" data-testid="goal-contribute-submit">
                  {t('contribute.submit')}
                </Button>
              </form>
            </Card>

            <Card className="grid gap-3 p-4 sm:p-5">
              <SectionTitle title={t('milestones.title')} />
              <div
                data-testid="milestone-banner"
                role="status"
                data-source="Computed from goal progress"
              >
                {celebrate ? (
                  <div className="milestone-pop rounded-row border border-main bg-main-subtle p-3">
                    <p className="text-sm font-semibold text-main">
                      {t('celebration.title')}
                    </p>
                    <p className="text-[13px] text-muted">
                      {t('celebration.body', {
                        name: celebrate.name,
                        percent: celebrate.percent,
                        amount: format.money(celebrate.amountMinor, currency),
                      })}
                    </p>
                  </div>
                ) : (
                  <p className="text-sm text-muted">{milestoneBanner}</p>
                )}
              </div>
              <ul className="flex flex-wrap gap-1.5">
                {milestonesFor(selectedGoal).map((milestone) => (
                  <li
                    key={milestone.percent}
                    className={`chip ${
                      milestone.reached ? 'chip-main' : 'chip-neutral'
                    }`}
                  >
                    {milestone.percent}% ·{' '}
                    {format.money(milestone.amountMinor, currency)}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmDelete !== null}
        title={t('deleteTitle')}
        body={t('deleteBody')}
        confirmLabel={tc('actions.delete')}
        cancelLabel={tc('actions.cancel')}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) void actions.deleteGoal(confirmDelete.id);
        }}
      />
    </div>
  );
}
