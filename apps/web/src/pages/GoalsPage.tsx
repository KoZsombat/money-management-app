import { useTranslation } from 'react-i18next';
import {
  Field,
  PageHeader,
  ProgressBar,
  Row,
  Section,
  inputClass,
} from '../components/ui';
import { useFormat } from '../lib/format';
import {
  MOCK_EMERGENCY_PLAN,
  MOCK_GOAL_CARDS,
  MOCK_GOALS,
} from '../lib/mock-data';

export default function GoalsPage() {
  const { t } = useTranslation('goals');
  const format = useFormat();
  const plan = MOCK_EMERGENCY_PLAN;

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <Section title={t('goalList')}>
        <ul className="grid gap-4">
          {MOCK_GOAL_CARDS.map(({ goal, progress }) => (
            <li key={goal.id} className="grid gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-bold">{goal.name}</p>
                <p className="text-xs">
                  {t('targetDate')}:{' '}
                  {goal.targetDate ? format.date(goal.targetDate) : '—'}
                </p>
              </div>
              <ProgressBar percent={progress.percent} label={t('progress')} />
              <div className="flex flex-wrap justify-between gap-2 text-xs">
                <span>
                  {t('saved')}:{' '}
                  <span className="font-mono">
                    {format.money(goal.currentAmountMinor, goal.currency)}
                  </span>
                </span>
                <span>
                  {t('target')}:{' '}
                  <span className="font-mono">
                    {format.money(goal.targetAmountMinor, goal.currency)}
                  </span>
                </span>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t('calculator')} hint={t('calculatorHint')}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label={t('goalList')} htmlFor="goal-select">
              <select
                id="goal-select"
                className={inputClass}
                defaultValue={plan.goalId}
              >
                {MOCK_GOALS.map((goal) => (
                  <option key={goal.id} value={goal.id}>
                    {goal.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label={t('targetAmount')} htmlFor="goal-target">
            <input
              id="goal-target"
              className={inputClass}
              inputMode="numeric"
              defaultValue={plan.targetMinor}
            />
          </Field>
          <Field label={t('savedAmount')} htmlFor="goal-saved">
            <input
              id="goal-saved"
              className={inputClass}
              inputMode="numeric"
              defaultValue={plan.savedMinor}
            />
          </Field>
          <Field label={t('targetDate')} htmlFor="goal-date">
            <input
              id="goal-date"
              className={inputClass}
              type="date"
              defaultValue={plan.targetDate}
            />
          </Field>
          <div className="grid grid-cols-2 gap-3 sm:col-span-2">
            <div className="border-2 border-black p-3">
              <p className="text-[11px] font-bold uppercase tracking-widest">
                {t('requiredMonthly')}
              </p>
              <p className="font-mono text-lg font-bold">
                {format.money(plan.requiredMonthlyMinor, plan.currency)}
              </p>
            </div>
            <div className="border-2 border-black p-3">
              <p className="text-[11px] font-bold uppercase tracking-widest">
                {t('requiredWeekly')}
              </p>
              <p className="font-mono text-lg font-bold">
                {format.money(plan.requiredWeeklyMinor, plan.currency)}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-4 grid gap-1 border-t-2 border-black pt-3">
          <Row
            label={t('target')}
            value={format.money(plan.targetMinor, plan.currency)}
          />
          <Row
            label={t('saved')}
            value={format.money(plan.savedMinor, plan.currency)}
          />
          <Row
            label={t('targetDate')}
            value={format.date(plan.targetDate)}
          />
          <Row
            label={t('progress')}
            value={t('monthsLeft', { count: plan.monthsLeft })}
            strong
          />
        </div>
      </Section>

      <Section title={t('scenarios')}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b-2 border-black">
                <th className="py-2 pr-3 text-[11px] font-bold uppercase tracking-widest">
                  {t('scenario')}
                </th>
                <th className="py-2 pr-3 text-right text-[11px] font-bold uppercase tracking-widest">
                  {t('monthly')}
                </th>
                <th className="py-2 text-right text-[11px] font-bold uppercase tracking-widest">
                  {t('finishBy')}
                </th>
              </tr>
            </thead>
            <tbody>
              {plan.scenarios.map((scenario) => (
                <tr
                  key={scenario.key}
                  className="border-b border-black last:border-0"
                >
                  <td className="py-2 pr-3">
                    {t(`scenariosList.${scenario.key}`)}
                  </td>
                  <td className="py-2 pr-3 text-right font-mono">
                    {format.money(scenario.monthlyMinor, plan.currency)}
                  </td>
                  <td className="py-2 text-right font-mono">
                    {format.date(scenario.finishOn)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
