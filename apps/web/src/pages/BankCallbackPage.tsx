import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { bankSyncResponseSchema, categorize } from '@mm/shared';
import { Card, LinkButton, Notice, PageHeader } from '../components/ui';
import { useAppData } from '../lib/data';

type State =
  | { phase: 'syncing' }
  | { phase: 'done'; imported: number; duplicates: number }
  | { phase: 'error' };

export default function BankCallbackPage() {
  const { t } = useTranslation('import');
  const { t: tc } = useTranslation();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { actions } = useAppData();
  const [state, setState] = useState<State>({ phase: 'syncing' });
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const stored = window.sessionStorage.getItem('mm-bank-requisition');
    const requisitionId = params.get('id') ?? stored;
    if (!requisitionId) {
      setState({ phase: 'error' });
      return;
    }
    const run = async () => {
      try {
        const response = await fetch(
          `/api/bank/requisitions/${encodeURIComponent(requisitionId)}/sync`,
          { method: 'POST', credentials: 'include' },
        );
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const body = bankSyncResponseSchema.parse(await response.json());
        const rows = body.transactions.map((transaction) => ({
          occurredOn: transaction.occurredOn,
          amountMinor: transaction.amountMinor,
          currency: transaction.currency,
          kind: transaction.kind,
          merchant: transaction.merchant,
          note: transaction.note,
          categoryKey:
            transaction.merchant || transaction.note
              ? categorize({
                  merchant: transaction.merchant,
                  note: transaction.note,
                  kind: transaction.kind,
                })
              : 'other',
          importHash: transaction.importHash,
          source: 'bank' as const,
        }));
        const result = await actions.applyBankSync(body.accounts, rows);
        window.sessionStorage.removeItem('mm-bank-requisition');
        setState({
          phase: 'done',
          imported: result.imported,
          duplicates: result.duplicates,
        });
      } catch {
        setState({ phase: 'error' });
      }
    };
    void run();
  }, [actions, params]);

  return (
    <div className="grid gap-4">
      <PageHeader title={t('bank.sync')} subtitle={t('bank.title')} />
      <Card className="grid gap-3 p-4 sm:p-5">
        {state.phase === 'syncing' ? (
          <p className="text-sm text-muted">{t('bank.syncing')}</p>
        ) : null}
        {state.phase === 'done' ? (
          <>
            <Notice tone="success">
              {t('bank.synced', {
                imported: state.imported,
                duplicates: state.duplicates,
              })}
            </Notice>
            <div className="flex flex-wrap gap-2">
              <LinkButton to="/home">{tc('nav.home')}</LinkButton>
              <LinkButton to="/import?tab=bank" variant="secondary">
                {tc('nav.import')}
              </LinkButton>
            </div>
          </>
        ) : null}
        {state.phase === 'error' ? (
          <>
            <Notice tone="error">{t('bank.errors.sync')}</Notice>
            <div className="flex flex-wrap gap-2">
              <LinkButton to="/import?tab=bank" variant="secondary">
                {tc('nav.import')}
              </LinkButton>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => navigate('/home')}
              >
                {tc('nav.home')}
              </button>
            </div>
          </>
        ) : null}
      </Card>
      <p className="text-xs text-faint">
        <Link to="/import?tab=bank" className="underline underline-offset-4">
          {t('bank.backToImport')}
        </Link>
      </p>
    </div>
  );
}
