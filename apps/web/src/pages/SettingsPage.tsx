import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, LogOut, Trash2 } from 'lucide-react';
import { parseAmountToMinor, todayLocalIso, type Currency } from '@mm/shared';
import { LanguageSwitch } from '../components/LanguageSwitch';
import {
  Button,
  Card,
  ConfirmDialog,
  Field,
  Notice,
  PageHeader,
  SectionTitle,
} from '../components/ui';
import { signOut, useSession } from '../lib/auth-client';
import { useAppData } from '../lib/data';
import { currencyDigits } from '@mm/shared';

export default function SettingsPage() {
  const { t } = useTranslation('settings');
  const { t: tc } = useTranslation();
  const session = useSession();
  const user = session.data?.user;
  const { data, actions } = useAppData();
  const currency: Currency =
    data.profile?.currency ?? data.accounts[0]?.currency ?? 'HUF';
  const account = data.accounts[0];
  const today = todayLocalIso();

  const [balanceInput, setBalanceInput] = useState(() => {
    if (!account) return '';
    const digits = currencyDigits(currency);
    return digits === 0
      ? String(account.openingBalanceMinor)
      : (account.openingBalanceMinor / 10 ** digits).toFixed(digits);
  });
  const [balanceError, setBalanceError] = useState<string | null>(null);
  const [balanceStatus, setBalanceStatus] = useState<
    { tone: 'success' | 'error'; text: string } | null
  >(null);
  const [dataStatus, setDataStatus] = useState<
    { tone: 'success' | 'error'; text: string } | null
  >(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [exporting, setExporting] = useState(false);

  const handleBalance = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBalanceStatus(null);
    const parsed = parseAmountToMinor(balanceInput, currency);
    if (parsed === null || parsed < 0) {
      setBalanceError(t('balance.error'));
      return;
    }
    setBalanceError(null);
    try {
      await actions.setStartingBalance(parsed);
      setBalanceStatus({ tone: 'success', text: t('balance.saved') });
    } catch {
      setBalanceStatus({ tone: 'error', text: t('balance.error') });
    }
  };

  const handleExport = async () => {
    setDataStatus(null);
    setExporting(true);
    try {
      const bundle = await actions.exportData();
      const blob = new Blob([JSON.stringify(bundle, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `money-export-${today}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setDataStatus({
        tone: 'success',
        text: t('data.exportDone', { count: bundle.transactions.length }),
      });
    } catch {
      setDataStatus({ tone: 'error', text: t('data.exportError') });
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = async () => {
    setAccountError(null);
    setSigningOut(true);
    try {
      await signOut();
      window.location.assign('/login');
    } catch {
      setAccountError(t('account.signOutFailed'));
      setSigningOut(false);
    }
  };

  const handleDeleteAll = async () => {
    setDataStatus(null);
    try {
      await actions.deleteAllData();
      window.location.assign('/onboarding');
    } catch {
      setDataStatus({ tone: 'error', text: t('data.deleteError') });
    }
  };

  return (
    <div className="grid gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />

      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle title={t('language')} hint={t('languageHint')} />
        <div>
          <LanguageSwitch />
        </div>
      </Card>

      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle title={t('currency')} hint={t('currencyHint')} />
        <p className="text-sm font-medium text-text">
          {tc(`currencies.${currency}`)}
        </p>
        <p className="text-[13px] text-muted">{t('currencyFixed')}</p>
      </Card>

      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle title={t('balance.title')} hint={t('balance.hint')} />
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(event) => void handleBalance(event)}
          noValidate
        >
          <div className="min-w-[200px] flex-1">
            <Field
              label={`${t('balance.label')} (${tc(`currencies.${currency}`)})`}
              htmlFor="settings-balance"
              error={balanceError}
            >
              <input
                id="settings-balance"
                className="input money"
                inputMode="decimal"
                value={balanceInput}
                data-testid="settings-balance"
                onChange={(event) => setBalanceInput(event.target.value)}
              />
            </Field>
          </div>
          <Button type="submit" data-testid="settings-balance-submit">
            {t('balance.save')}
          </Button>
        </form>
        {balanceStatus ? (
          <Notice tone={balanceStatus.tone}>{balanceStatus.text}</Notice>
        ) : null}
      </Card>

      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle title={t('account.title')} />
        {user ? (
          <div className="rounded-row bg-bg-subtle p-3">
            <p className="text-sm font-medium text-text">
              {t('account.signedInAs', { name: user.name })}
            </p>
            <p className="text-[13px] text-muted">{user.email}</p>
          </div>
        ) : null}
        <p className="text-[13px] text-muted">{t('account.hint')}</p>
        {accountError ? <Notice tone="error">{accountError}</Notice> : null}
        <div>
          <Button
            variant="secondary"
            icon={<LogOut size={16} aria-hidden />}
            loading={signingOut}
            data-testid="settings-signout"
            onClick={() => void handleSignOut()}
          >
            {t('account.signOut')}
          </Button>
        </div>
      </Card>

      <Card className="grid gap-3 p-4 sm:p-5">
        <SectionTitle title={t('data.title')} />
        {dataStatus ? (
          <Notice tone={dataStatus.tone}>{dataStatus.text}</Notice>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2 sm:items-start">
          <div className="grid gap-2">
            <p className="text-sm font-medium text-text">{t('data.export')}</p>
            <p className="text-[13px] text-muted">{t('data.exportHint')}</p>
            <div>
              <Button
                variant="secondary"
                icon={<Download size={16} aria-hidden />}
                loading={exporting}
                data-testid="settings-export"
                onClick={() => void handleExport()}
              >
                {t('data.export')}
              </Button>
            </div>
          </div>
          <div className="grid gap-2 sm:border-l sm:border-border-subtle sm:pl-4">
            <p className="text-sm font-medium text-text">{t('data.delete')}</p>
            <p className="text-[13px] text-muted">{t('data.deleteHint')}</p>
            <div>
              <Button
                variant="danger"
                icon={<Trash2 size={16} aria-hidden />}
                data-testid="settings-delete"
                onClick={() => setConfirmDelete(true)}
              >
                {t('data.delete')}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card className="grid gap-2 p-4 sm:p-5">
        <SectionTitle title={t('install.title')} />
        <p className="text-[13px] text-muted">{t('install.hint')}</p>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title={t('data.deleteConfirmTitle')}
        body={t('data.deleteConfirmBody')}
        confirmLabel={t('data.delete')}
        cancelLabel={tc('actions.cancel')}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => void handleDeleteAll()}
      />
    </div>
  );
}
