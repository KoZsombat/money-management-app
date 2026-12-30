import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileText, MessageSquareText, Upload } from 'lucide-react';
import {
  bankInstitutionSchema,
  bankRequisitionSchema,
  bankStatusSchema,
  inferCsvMapping,
  mapCsvRow,
  mapCsvRows,
  parseAmountToMinor,
  parseBankMessage,
  parseCsv,
  todayLocalIso,
  type BankInstitution,
  type BankStatus,
  type CsvMapping,
  type Currency,
  type ParsedBankMessage,
} from '@mm/shared';
import {
  Button,
  Card,
  Field,
  Notice,
  PageHeader,
  SectionTitle,
  Segmented,
} from '../components/ui';
import { useAppData } from '../lib/data';
import { useFormat } from '../lib/format';
import { minorToAmountInput } from '../lib/money-input';

type Tab = 'message' | 'csv' | 'bank';

const EMPTY_MAPPING: CsvMapping = {
  date: -1,
  amount: -1,
  description: -1,
  currency: -1,
  type: -1,
  debit: -1,
  credit: -1,
};

export default function ImportPage() {
  const { t } = useTranslation('import');
  const { data, actions } = useAppData();
  const [searchParams] = useSearchParams();
  const currency = data.profile?.currency ?? 'HUF';
  const today = todayLocalIso();

  const initialTab = searchParams.get('tab');
  const [tab, setTab] = useState<Tab>(
    initialTab === 'csv' || initialTab === 'bank' ? initialTab : 'message',
  );
  const initialText = searchParams.get('text') ?? '';
  const [messageText, setMessageText] = useState(initialText);
  const [autoParse, setAutoParse] = useState(initialText.trim().length > 0);

  return (
    <div className="grid min-w-0 gap-4">
      <PageHeader title={t('title')} subtitle={t('subtitle')} />
      <div className="min-w-0">
        <Segmented<Tab>
          className="seg-wide"
          label={t('tabsLabel')}
          value={tab}
          onChange={setTab}
          items={[
            {
              value: 'message',
              label: t('tabs.message'),
              testId: 'import-tab-message',
            },
            { value: 'csv', label: t('tabs.csv'), testId: 'import-tab-csv' },
            { value: 'bank', label: t('tabs.bank'), testId: 'import-tab-bank' },
          ]}
        />
      </div>
      {tab === 'message' ? (
        <MessageImport
          currency={currency}
          today={today}
          initialText={messageText}
          onTextChange={setMessageText}
          autoParse={autoParse}
          onAutoParsed={() => setAutoParse(false)}
          createTransaction={actions.createTransaction}
          categories={data.categories}
        />
      ) : null}
      {tab === 'csv' ? (
        <CsvImport
          currency={currency}
          today={today}
          importTransactions={actions.importTransactions}
        />
      ) : null}
      {tab === 'bank' ? <BankImport /> : null}
    </div>
  );
}

function MessageImport({
  currency,
  today,
  initialText,
  onTextChange,
  autoParse,
  onAutoParsed,
  createTransaction,
  categories,
}: {
  currency: Currency;
  today: string;
  initialText: string;
  onTextChange: (text: string) => void;
  autoParse: boolean;
  onAutoParsed: () => void;
  createTransaction: (input: {
    kind: 'expense' | 'income';
    amountMinor: number;
    currency: Currency;
    categoryKey: string;
    occurredOn: string;
    merchant: string | null;
    note: string | null;
    source?: 'manual' | 'csv' | 'bank' | 'parsed';
    importHash?: string | null;
  }) => Promise<{ duplicate: boolean }>;
  categories: {
    id: string;
    key: string;
    name: string;
    kind: 'expense' | 'income';
  }[];
}) {
  const { t } = useTranslation('import');
  const { t: tc } = useTranslation();
  const [text, setText] = useState(initialText);
  const [parsed, setParsed] = useState<ParsedBankMessage | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [txCurrency, setTxCurrency] = useState<Currency>(currency);
  const [amountInput, setAmountInput] = useState('');
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [merchant, setMerchant] = useState('');
  const [occurredOn, setOccurredOn] = useState(today);
  const [categoryKey, setCategoryKey] = useState('other');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);

  const autoParsedRef = useRef<string | null>(null);
  const activeCategories = categories
    .filter((category) => category.kind === kind)
    .sort((a, b) => a.name.localeCompare(b.name));

  const parse = (value: string) => {
    setStatus(null);
    setParsed(null);
    setParseError(null);
    const result = parseBankMessage(value, {
      today,
      defaultCurrency: currency,
    });
    if (!result.ok) {
      setParseError(result.code);
      return;
    }
    setParsed({
      ...result,
      merchant: result.merchant ?? '',
      kind: result.kind,
      occurredOn: result.occurredOn,
      categoryKey: result.categoryKey,
    });
    setTxCurrency(result.currency);
    setAmountInput(minorToAmountInput(result.amountMinor, result.currency));
    setKind(result.kind);
    setMerchant(result.merchant ?? '');
    setOccurredOn(result.occurredOn);
    setCategoryKey(result.categoryKey);
  };

  useEffect(() => {
    if (
      autoParse &&
      initialText.trim().length > 0 &&
      autoParsedRef.current !== initialText
    ) {
      autoParsedRef.current = initialText;
      parse(initialText);
      onAutoParsed();
    }
    // parse only reacts to the shared prefill, not each keystroke
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoParse, initialText]);

  const currencyMismatch = txCurrency !== currency;
  const mismatchMessage = t('message.errors.currencyMismatch', {
    messageCurrency: tc(`currencies.${txCurrency}`),
    accountCurrency: tc(`currencies.${currency}`),
  });

  const save = async () => {
    if (!parsed) return;
    if (currencyMismatch) {
      setStatus({ tone: 'error', text: mismatchMessage });
      return;
    }
    const amountMinor = parseAmountToMinor(amountInput, txCurrency);
    if (amountMinor === null || amountMinor <= 0) {
      setStatus({ tone: 'error', text: t('message.errors.invalid_amount') });
      return;
    }
    setSaving(true);
    try {
      const result = await createTransaction({
        kind,
        amountMinor,
        currency: txCurrency,
        categoryKey,
        occurredOn,
        merchant: merchant.trim() || null,
        note: parsed.note,
        source: 'parsed',
        importHash: parsed.importHash,
      });
      if (result.duplicate) {
        setStatus({ tone: 'warning', text: t('message.duplicate') });
      } else {
        setStatus({ tone: 'success', text: t('message.saved') });
        setParsed(null);
        setText('');
        onTextChange('');
      }
    } catch {
      setStatus({ tone: 'error', text: t('message.errors.save') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4">
      <Card className="grid gap-4 p-4 sm:p-5">
        <SectionTitle title={t('message.title')} hint={t('message.hint')} />
        <Field label={t('message.label')} htmlFor="bank-message">
          <textarea
            id="bank-message"
            className="input font-mono text-[13px]"
            value={text}
            placeholder={t('message.placeholder')}
            data-testid="bank-message"
            onChange={(event) => {
              setText(event.target.value);
              onTextChange(event.target.value);
            }}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            icon={<MessageSquareText size={16} aria-hidden />}
            data-testid="parse-message"
            onClick={() => parse(text)}
          >
            {t('message.parse')}
          </Button>
          {parseError ? (
            <Notice tone="error" role="alert">
              {t(`message.errors.${parseError}`)}
            </Notice>
          ) : null}
        </div>
        <p className="text-xs text-faint">{t('message.shareHint')}</p>
      </Card>

      {parsed ? (
        <Card className="grid gap-4 p-4 sm:p-5" data-testid="message-preview">
          <SectionTitle
            title={t('message.parsed')}
            aside={
              <span className="chip chip-main">
                {t('message.autoCategory')}
              </span>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label={`${t('message.amount')} (${tc(`currencies.${txCurrency}`)})`}
              htmlFor="preview-amount-input"
            >
              <input
                id="preview-amount-input"
                className="input money text-lg"
                inputMode="decimal"
                value={amountInput}
                data-testid="preview-amount"
                onChange={(event) => setAmountInput(event.target.value)}
              />
            </Field>
            <div className="grid gap-1">
              <span className="field-label">{t('message.kind')}</span>
              <div>
                <Segmented<'expense' | 'income'>
                  label={t('message.kind')}
                  value={kind}
                  onChange={(next) => {
                    setKind(next);
                    const options = categories.filter(
                      (category) => category.kind === next,
                    );
                    if (
                      !options.some((category) => category.key === categoryKey)
                    ) {
                      setCategoryKey(options[0]?.key ?? 'other');
                    }
                  }}
                  items={[
                    {
                      value: 'expense',
                      label: tc('kind.expense'),
                      testId: 'preview-kind-expense',
                    },
                    {
                      value: 'income',
                      label: tc('kind.income'),
                      testId: 'preview-kind-income',
                    },
                  ]}
                />
              </div>
            </div>
            <Field
              label={t('message.merchant')}
              htmlFor="preview-merchant-input"
            >
              <input
                id="preview-merchant-input"
                className="input"
                value={merchant}
                data-testid="preview-merchant"
                onChange={(event) => setMerchant(event.target.value)}
              />
            </Field>
            <Field label={t('message.date')} htmlFor="preview-date-input">
              <input
                id="preview-date-input"
                className="input"
                type="date"
                value={occurredOn}
                data-testid="preview-date"
                onChange={(event) => setOccurredOn(event.target.value)}
              />
            </Field>
            <Field
              label={t('message.category')}
              htmlFor="preview-category-input"
            >
              <select
                id="preview-category-input"
                className="input"
                value={categoryKey}
                data-testid="preview-category"
                onChange={(event) => setCategoryKey(event.target.value)}
              >
                {activeCategories.map((category) => (
                  <option key={category.id} value={category.key}>
                    {tc(`categories.${category.key}`, {
                      defaultValue: category.name,
                    })}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {currencyMismatch ? (
            <Notice tone="warning">{mismatchMessage}</Notice>
          ) : null}
          {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}
          <div>
            <Button
              icon={<Upload size={16} aria-hidden />}
              loading={saving}
              disabled={currencyMismatch}
              data-testid="preview-save"
              onClick={() => void save()}
            >
              {t('message.save')}
            </Button>
          </div>
        </Card>
      ) : status ? (
        <Notice tone={status.tone}>{status.text}</Notice>
      ) : null}
    </div>
  );
}

function CsvImport({
  currency,
  today,
  importTransactions,
}: {
  currency: 'HUF' | 'EUR' | 'USD';
  today: string;
  importTransactions: (
    rows: {
      occurredOn: string;
      amountMinor: number;
      currency: 'HUF' | 'EUR' | 'USD';
      kind: 'expense' | 'income';
      merchant: string | null;
      note: string | null;
      categoryKey: string;
      importHash: string;
      source: 'csv';
    }[],
  ) => Promise<{ imported: number; duplicates: number }>;
}) {
  const { t } = useTranslation('import');
  const { t: tc } = useTranslation();
  const format = useFormat();
  const fileRef = useRef<HTMLInputElement>(null);
  const [csvText, setCsvText] = useState('');
  const [delimiter, setDelimiter] = useState<string>('');
  const [header, setHeader] = useState<string[]>([]);
  const [dataRows, setDataRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<CsvMapping>(EMPTY_MAPPING);
  const [defaultCurrency, setDefaultCurrency] = useState(currency);
  const [analyzed, setAnalyzed] = useState(false);
  const [parseError, setParseError] = useState(false);
  const [status, setStatus] = useState<{
    tone: 'success' | 'warning' | 'error';
    text: string;
  } | null>(null);
  const [importing, setImporting] = useState(false);

  const allRows = useMemo(
    () => mapCsvRows(dataRows, mapping, { defaultCurrency, today }),
    [dataRows, mapping, defaultCurrency, today],
  );
  const previewRows = useMemo(
    () =>
      dataRows
        .slice(0, 8)
        .map((row) => mapCsvRow(row, mapping, { defaultCurrency, today })),
    [dataRows, mapping, defaultCurrency, today],
  );
  const validCandidates = allRows.candidates;
  const invalidCount = allRows.invalid;

  const analyze = (text: string) => {
    setStatus(null);
    setParseError(false);
    if (!text.trim()) {
      setAnalyzed(false);
      return;
    }
    const parsed = parseCsv(text);
    if (parsed.rows.length === 0) {
      setParseError(true);
      return;
    }
    const first = parsed.rows[0] ?? [];
    const inferred = inferCsvMapping(first);
    const looksHeader =
      inferred.date >= 0 ||
      inferred.amount >= 0 ||
      inferred.debit >= 0 ||
      inferred.credit >= 0;
    setDelimiter(parsed.delimiter === '\t' ? 'tab' : parsed.delimiter);
    setHeader(first);
    setDataRows(looksHeader ? parsed.rows.slice(1) : parsed.rows);
    setMapping(inferred);
    setAnalyzed(true);
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    analyze(text);
  };

  const handleImport = async () => {
    if (validCandidates.length === 0) return;
    setImporting(true);
    try {
      const rows = validCandidates.map((candidate) => ({
        occurredOn: candidate.occurredOn,
        amountMinor: candidate.amountMinor,
        currency: candidate.currency,
        kind: candidate.kind,
        merchant: candidate.merchant,
        note: candidate.note,
        categoryKey: candidate.categoryKey,
        importHash: candidate.importHash,
        source: 'csv' as const,
      }));
      const result = await importTransactions(rows);
      setStatus({
        tone: 'success',
        text: t('csv.imported', {
          imported: result.imported,
          duplicates: result.duplicates,
          invalid: invalidCount,
        }),
      });
      setCsvText('');
      setAnalyzed(false);
      setDataRows([]);
      setHeader([]);
      setMapping(EMPTY_MAPPING);
      if (fileRef.current) fileRef.current.value = '';
    } catch {
      setStatus({ tone: 'error', text: t('csv.errors.parse') });
    } finally {
      setImporting(false);
    }
  };

  const columnOptions = () => (
    <>
      <option value={-1}>{t('csv.none')}</option>
      {header.map((label, index) => (
        <option key={`${label}-${index}`} value={index}>
          {label || `#${index + 1}`}
        </option>
      ))}
    </>
  );

  const mappingField = (
    field: keyof CsvMapping,
    label: string,
    testId: string,
  ) => (
    <Field label={label} htmlFor={`csv-map-${field}`}>
      <select
        id={`csv-map-${field}`}
        className="input"
        value={mapping[field]}
        data-testid={testId}
        onChange={(event) =>
          setMapping((current) => ({
            ...current,
            [field]: Number(event.target.value),
          }))
        }
      >
        {columnOptions()}
      </select>
    </Field>
  );

  return (
    <div className="grid gap-4">
      {status ? <Notice tone={status.tone}>{status.text}</Notice> : null}
      <Card className="grid gap-4 p-4 sm:p-5">
        <SectionTitle title={t('csv.title')} hint={t('csv.hint')} />
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            id="csv-file"
            className="sr-only"
            type="file"
            accept=".csv,text/csv,text/plain"
            data-testid="csv-file"
            onChange={(event) => void handleFile(event.target.files?.[0])}
          />
          <Button
            variant="secondary"
            icon={<FileText size={16} aria-hidden />}
            data-testid="csv-file-button"
            onClick={() => fileRef.current?.click()}
          >
            {t('csv.file')}
          </Button>
        </div>
        <Field label={t('csv.pasteLabel')} htmlFor="csv-text">
          <textarea
            id="csv-text"
            className="input font-mono text-[13px]"
            value={csvText}
            placeholder={t('csv.placeholder')}
            data-testid="csv-text"
            onChange={(event) => setCsvText(event.target.value)}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-2">
          <Button data-testid="csv-analyze" onClick={() => analyze(csvText)}>
            {t('csv.previewAction')}
          </Button>
          {delimiter ? (
            <span className="chip chip-neutral">
              {t('csv.delimiter')}: {delimiter === 'tab' ? 'Tab' : delimiter}
            </span>
          ) : null}
        </div>
        {parseError ? (
          <Notice tone="error">{t('csv.errors.parse')}</Notice>
        ) : null}
      </Card>

      {analyzed ? (
        <>
          <Card className="grid gap-3 p-4 sm:p-5">
            <SectionTitle title={t('csv.mapTitle')} />
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {mappingField('date', t('csv.map.date'), 'csv-map-date')}
              {mappingField('amount', t('csv.map.amount'), 'csv-map-amount')}
              {mappingField(
                'description',
                t('csv.map.description'),
                'csv-map-description',
              )}
              {mappingField(
                'currency',
                t('csv.map.currency'),
                'csv-map-currency',
              )}
              {mappingField('type', t('csv.map.type'), 'csv-map-type')}
              {mappingField('debit', t('csv.map.debit'), 'csv-map-debit')}
              {mappingField('credit', t('csv.map.credit'), 'csv-map-credit')}
              <Field
                label={t('csv.defaultCurrency')}
                htmlFor="csv-default-currency"
              >
                <select
                  id="csv-default-currency"
                  className="input"
                  value={defaultCurrency}
                  data-testid="csv-default-currency"
                  onChange={(event) =>
                    setDefaultCurrency(
                      event.target.value as 'HUF' | 'EUR' | 'USD',
                    )
                  }
                >
                  <option value="HUF">{tc('currencies.HUF')}</option>
                  <option value="EUR">{tc('currencies.EUR')}</option>
                  <option value="USD">{tc('currencies.USD')}</option>
                </select>
              </Field>
            </div>
          </Card>

          <Card className="grid gap-3 p-4 sm:p-5">
            <SectionTitle
              title={t('csv.previewTitle')}
              hint={t('csv.rows', {
                count: validCandidates.length,
                total: allRows.total,
              })}
              aside={
                invalidCount > 0 ? (
                  <span
                    className="chip chip-accent"
                    data-testid="csv-invalid-count"
                  >
                    {t('csv.invalidRows', { count: invalidCount })}
                  </span>
                ) : null
              }
            />
            {previewRows.length === 0 ? (
              <p className="text-sm text-muted">{t('csv.empty')}</p>
            ) : (
              <ul data-testid="csv-preview" className="grid gap-0">
                {previewRows.map((row, index) => (
                  <li
                    key={index}
                    className="flex items-center justify-between gap-3 border-b border-border-subtle py-2.5 text-sm last:border-0"
                  >
                    {row.ok ? (
                      <>
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-text">
                            {row.candidate.merchant ?? t('csv.unknownMerchant')}
                          </span>
                          <span className="block text-xs text-muted">
                            {row.candidate.occurredOn} ·{' '}
                            {tc(`categories.${row.candidate.categoryKey}`, {
                              defaultValue: row.candidate.categoryKey,
                            })}
                          </span>
                        </span>
                        <span
                          className={`money shrink-0 font-medium ${
                            row.candidate.kind === 'income'
                              ? 'text-main'
                              : 'text-text'
                          }`}
                        >
                          {row.candidate.kind === 'income' ? '+' : '−'}
                          {format.money(
                            row.candidate.amountMinor,
                            row.candidate.currency,
                          )}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-muted">
                          {t('csv.invalidRow', { row: index + 1 })}
                        </span>
                        <span className="chip chip-accent">
                          {t(`csv.reasons.${row.reason}`)}
                        </span>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {previewRows.length < dataRows.length ? (
              <p className="text-xs text-faint" data-testid="csv-preview-more">
                {t('csv.previewMore', {
                  shown: previewRows.length,
                  total: dataRows.length,
                })}
              </p>
            ) : null}
            <div>
              <Button
                icon={<Upload size={16} aria-hidden />}
                disabled={validCandidates.length === 0}
                loading={importing}
                data-testid="csv-import"
                onClick={() => void handleImport()}
              >
                {t('csv.import', { count: validCandidates.length })}
              </Button>
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}

function BankImport() {
  const { t } = useTranslation('import');
  const [status, setStatus] = useState<BankStatus | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [country, setCountry] = useState('HU');
  const [institutions, setInstitutions] = useState<BankInstitution[]>([]);
  const [institutionId, setInstitutionId] = useState('');
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [banksError, setBanksError] = useState<string | null>(null);
  const [connectError, setConnectError] = useState<string | null>(null);

  const loadStatus = async () => {
    setStatusError(false);
    try {
      const response = await fetch('/api/bank/status', {
        credentials: 'include',
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setStatus(bankStatusSchema.parse(await response.json()));
    } catch {
      setStatusError(true);
    }
  };

  useEffect(() => {
    void loadStatus();
  }, []);

  const loadBanks = async () => {
    setLoadingBanks(true);
    setBanksError(null);
    try {
      const response = await fetch(
        `/api/bank/institutions?country=${encodeURIComponent(country)}`,
        { credentials: 'include' },
      );
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      const list = bankInstitutionSchema.array().parse(body);
      setInstitutions(list);
      setInstitutionId(list[0]?.id ?? '');
      if (list.length === 0) setBanksError(t('bank.errors.load'));
    } catch {
      setBanksError(t('bank.errors.load'));
    } finally {
      setLoadingBanks(false);
    }
  };

  const connect = async () => {
    if (!institutionId) return;
    setConnecting(true);
    setConnectError(null);
    try {
      const response = await fetch('/api/bank/requisitions', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionId,
          redirectUrl: `${window.location.origin}/bank/callback`,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const requisition = bankRequisitionSchema.parse(await response.json());
      window.sessionStorage.setItem('mm-bank-requisition', requisition.id);
      window.location.assign(requisition.link);
    } catch {
      setConnectError(t('bank.errors.connect'));
      setConnecting(false);
    }
  };

  if (statusError) {
    return (
      <Card className="grid gap-3 p-4 sm:p-5">
        <Notice tone="error">{t('bank.errors.status')}</Notice>
        <div>
          <Button variant="secondary" onClick={() => void loadStatus()}>
            {t('bank.retry')}
          </Button>
        </div>
      </Card>
    );
  }

  if (!status) {
    return (
      <Card className="p-4 sm:p-5">
        <p className="text-sm text-muted">{t('bank.loading')}</p>
      </Card>
    );
  }

  if (!status.configured) {
    return (
      <Card className="grid gap-3 p-4 sm:p-5" data-testid="bank-unconfigured">
        <SectionTitle
          title={t('bank.unconfiguredTitle')}
          hint={t('bank.unconfiguredBody')}
        />
        <Notice tone="info">{t('bank.unconfiguredHint')}</Notice>
      </Card>
    );
  }

  return (
    <Card className="grid gap-4 p-4 sm:p-5">
      <SectionTitle title={t('bank.title')} hint={t('bank.configuredHint')} />
      <div className="grid gap-3 sm:grid-cols-[160px_minmax(0,1fr)_auto] sm:items-end">
        <Field label={t('bank.country')} htmlFor="bank-country">
          <input
            id="bank-country"
            className="input"
            value={country}
            maxLength={2}
            onChange={(event) => setCountry(event.target.value.toUpperCase())}
          />
        </Field>
        <div>
          <Button
            variant="secondary"
            loading={loadingBanks}
            data-testid="bank-load"
            onClick={() => void loadBanks()}
          >
            {t('bank.load')}
          </Button>
        </div>
      </div>
      {banksError ? <Notice tone="error">{banksError}</Notice> : null}
      {institutions.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <Field label={t('bank.institution')} htmlFor="bank-institution">
            <select
              id="bank-institution"
              className="input"
              value={institutionId}
              data-testid="bank-institution"
              onChange={(event) => setInstitutionId(event.target.value)}
            >
              {institutions.map((institution) => (
                <option key={institution.id} value={institution.id}>
                  {institution.name}
                </option>
              ))}
            </select>
          </Field>
          <Button
            loading={connecting}
            disabled={!institutionId}
            data-testid="bank-connect"
            onClick={() => void connect()}
          >
            {t('bank.connect')}
          </Button>
        </div>
      ) : null}
      {connectError ? <Notice tone="error">{connectError}</Notice> : null}
    </Card>
  );
}
