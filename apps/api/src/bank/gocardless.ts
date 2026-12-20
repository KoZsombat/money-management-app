import { randomUUID } from 'node:crypto';
import {
  bankAccountSchema,
  bankImportedTransactionSchema,
  bankInstitutionSchema,
  bankRequisitionSchema,
  bankSyncResponseSchema,
  currencySchema,
  fnv1a,
  isoDateSchema,
  parseAmountToMinor,
  type BankAccount,
  type BankImportedTransaction,
  type BankInstitution,
  type BankRequisition,
  type BankStatus,
  type BankSyncResponse,
  type Currency,
} from '@mm/shared';
import type {
  BankProviderPort,
  BankRequisitionCreateInput,
} from './bank-provider';

export const DEFAULT_GOCARDLESS_BASE_URL =
  'https://bankaccountdata.gocardless.com/api/v2';

const TOKEN_EXPIRY_SKEW_MS = 60_000;
const BALANCE_TYPE_PRIORITY = [
  'interimAvailable',
  'interimBooked',
  'closingBooked',
] as const;

export class BankProviderError extends Error {
  readonly code = 'bank.provider_error';
  readonly status: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'BankProviderError';
    this.status = status;
  }
}

export class BankNotReadyError extends Error {
  readonly code = 'bank.not_ready';

  constructor(requisitionId: string, status: string | null) {
    super(
      `GoCardless requisition ${requisitionId} is not linked (status ${status ?? 'unknown'})`,
    );
    this.name = 'BankNotReadyError';
  }
}

export class BankNotConfiguredError extends Error {
  readonly code = 'bank.not_configured';

  constructor() {
    super('GoCardless Bank Account Data credentials are not configured');
    this.name = 'BankNotConfiguredError';
  }
}

export type GoCardlessConfig = {
  secretId?: string;
  secretKey?: string;
  baseUrl?: string;
  fetchImpl?: typeof fetch;
};

type CachedToken = {
  access: string;
  refresh: string | null;
  expiresAt: number;
};

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function cleanText(value: unknown, maxLength?: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return maxLength === undefined ? trimmed : trimmed.slice(0, maxLength).trim();
}

function toCurrency(value: unknown): Currency | null {
  const parsed = currencySchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function toIsoDate(value: unknown): string | null {
  const parsed = isoDateSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function toAmountAndCurrency(
  value: unknown,
): { amount: string; currency: Currency } | null {
  const record = asRecord(value);
  if (!record) return null;
  const currency = toCurrency(record.currency);
  if (!currency) return null;
  const amount =
    typeof record.amount === 'string'
      ? record.amount
      : typeof record.amount === 'number' && Number.isFinite(record.amount)
        ? String(record.amount)
        : null;
  if (amount === null) return null;
  return { amount, currency };
}

function expiresInMs(value: unknown): number {
  const seconds =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim() !== ''
        ? Number(value)
        : Number.NaN;
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return seconds * 1000;
}

function bookedEntries(payload: unknown): unknown[] {
  const container = asRecord(payload);
  const transactions = asRecord(container?.transactions);
  return Array.isArray(transactions?.booked) ? transactions.booked : [];
}

function balanceEntries(payload: unknown): unknown[] {
  if (Array.isArray(payload)) return payload;
  const container = asRecord(payload);
  return Array.isArray(container?.balances) ? container.balances : [];
}

function mapBookedTransaction(
  entry: unknown,
  accountId: string,
  index: number,
): BankImportedTransaction | null {
  const record = asRecord(entry);
  if (!record) return null;

  const occurredOn =
    toIsoDate(record.bookingDate) ?? toIsoDate(record.valueDate);
  if (!occurredOn) return null;

  const money = toAmountAndCurrency(record.transactionAmount);
  if (!money) return null;

  const signedMinor = parseAmountToMinor(money.amount, money.currency);
  if (signedMinor === null || !Number.isInteger(signedMinor)) return null;

  const amountMinor = Math.abs(signedMinor);
  const kind = signedMinor < 0 ? 'expense' : 'income';
  const externalId =
    cleanText(record.transactionId) ??
    cleanText(record.internalTransactionId) ??
    `fallback:${accountId}:${occurredOn}:${signedMinor}:${money.currency}:${index}`;

  const remittance =
    typeof record.remittanceInformationUnstructured === 'string'
      ? record.remittanceInformationUnstructured
      : null;
  const firstLine = remittance ? (remittance.split(/\r?\n/, 1)[0] ?? '') : '';
  const merchant =
    cleanText(record.creditorName, 200) ??
    cleanText(record.debtorName, 200) ??
    cleanText(firstLine, 200) ??
    null;
  const note = cleanText(remittance, 500);
  const importHash = `bank:${fnv1a(
    `${externalId}|${occurredOn}|${amountMinor}|${money.currency}`,
  )}`;

  const parsed = bankImportedTransactionSchema.safeParse({
    externalId,
    occurredOn,
    amountMinor,
    currency: money.currency,
    kind,
    merchant,
    note,
    importHash,
  });
  return parsed.success ? parsed.data : null;
}

type ParsedBalance = {
  balanceType: string | null;
  money: { amount: string; currency: Currency };
};

function mapAccount(
  accountId: string,
  metadata: JsonRecord | null,
  balancesPayload: unknown,
  booked: unknown[],
): { account: BankAccount; transactions: BankImportedTransaction[] } | null {
  const parsedBalances: ParsedBalance[] = [];
  for (const entry of balanceEntries(balancesPayload)) {
    const record = asRecord(entry);
    if (!record) continue;
    const money = toAmountAndCurrency(record.balanceAmount);
    if (!money) continue;
    parsedBalances.push({
      balanceType:
        typeof record.balanceType === 'string' ? record.balanceType : null,
      money,
    });
  }

  let selected: ParsedBalance[] = [];
  for (const type of BALANCE_TYPE_PRIORITY) {
    const matches = parsedBalances.filter(
      (entry) => entry.balanceType === type,
    );
    if (matches.length > 0) {
      selected = matches;
      break;
    }
  }
  if (selected.length === 0 && parsedBalances.length > 0) {
    selected = [parsedBalances[0]!];
  }

  let balanceMinor: number | null = null;
  if (selected.length > 0) {
    let sum = 0;
    let usable = false;
    for (const entry of selected) {
      const minor = parseAmountToMinor(
        entry.money.amount,
        entry.money.currency,
      );
      if (minor === null) continue;
      sum += minor;
      usable = true;
    }
    balanceMinor = usable ? sum : null;
  }

  let currency: Currency | null =
    toCurrency(metadata?.currency) ?? parsedBalances[0]?.money.currency ?? null;
  if (!currency) {
    for (const entry of booked) {
      const record = asRecord(entry);
      const money = toAmountAndCurrency(record?.transactionAmount);
      if (money) {
        currency = money.currency;
        break;
      }
    }
  }
  if (!currency) return null;

  const name =
    cleanText(metadata?.name) ?? cleanText(metadata?.owner_name) ?? null;
  const iban = cleanText(metadata?.iban);

  const parsedAccount = bankAccountSchema.safeParse({
    id: accountId,
    name,
    iban,
    currency,
    balanceMinor,
  });
  if (!parsedAccount.success) return null;

  const transactions: BankImportedTransaction[] = [];
  booked.forEach((entry, index) => {
    const mapped = mapBookedTransaction(entry, accountId, index);
    if (mapped) transactions.push(mapped);
  });

  return { account: parsedAccount.data, transactions };
}

/**
 * GoCardless Bank Account Data provider. Talks real HTTP to the configured
 * base URL; tests inject a fake server via baseUrl (and optionally fetchImpl).
 */
export class GoCardlessProvider implements BankProviderPort {
  private readonly secretId: string;
  private readonly secretKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private token: CachedToken | null = null;

  constructor(config: GoCardlessConfig) {
    this.secretId = config.secretId?.trim() ?? '';
    this.secretKey = config.secretKey?.trim() ?? '';
    this.baseUrl = (
      config.baseUrl?.trim() || DEFAULT_GOCARDLESS_BASE_URL
    ).replace(/\/+$/, '');
    this.fetchImpl = config.fetchImpl ?? globalThis.fetch;
  }

  isConfigured(): boolean {
    return Boolean(this.secretId && this.secretKey);
  }

  getStatus(): BankStatus {
    const configured = this.isConfigured();
    return {
      configured,
      provider: configured ? 'gocardless' : null,
    };
  }

  private requireConfigured(): void {
    if (!this.isConfigured()) {
      throw new BankNotConfiguredError();
    }
  }

  private jsonHeaders(
    extra: Record<string, string> = {},
  ): Record<string, string> {
    return { Accept: 'application/json', ...extra };
  }

  private async fetchRaw(
    url: string,
    init: RequestInit,
    label: string,
  ): Promise<Response> {
    try {
      return await this.fetchImpl(url, init);
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new BankProviderError(`GoCardless ${label} failed: ${detail}`);
    }
  }

  private async responseError(
    response: Response,
    label: string,
  ): Promise<BankProviderError> {
    let detail = '';
    try {
      const text = (await response.text()).trim();
      if (text) detail = `: ${text.slice(0, 200)}`;
    } catch {
      detail = '';
    }
    return new BankProviderError(
      `GoCardless ${label} failed (HTTP ${response.status})${detail}`,
      response.status,
    );
  }

  private async readJson(response: Response, label: string): Promise<unknown> {
    try {
      return await response.json();
    } catch {
      throw new BankProviderError(`GoCardless ${label} returned invalid JSON`);
    }
  }

  private async createAccessToken(): Promise<string> {
    const label = 'POST /token/new/';
    const response = await this.fetchRaw(
      `${this.baseUrl}/token/new/`,
      {
        method: 'POST',
        headers: this.jsonHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          secret_id: this.secretId,
          secret_key: this.secretKey,
        }),
      },
      label,
    );
    if (!response.ok) throw await this.responseError(response, label);
    const payload = asRecord(await this.readJson(response, label));
    const access = cleanText(payload?.access);
    if (!access) {
      throw new BankProviderError(
        'GoCardless token response did not include an access token',
      );
    }
    this.token = {
      access,
      refresh: cleanText(payload?.refresh),
      expiresAt: Date.now() + expiresInMs(payload?.access_expires),
    };
    return access;
  }

  private async refreshAccessToken(refresh: string): Promise<string> {
    const label = 'POST /token/refresh/';
    const response = await this.fetchRaw(
      `${this.baseUrl}/token/refresh/`,
      {
        method: 'POST',
        headers: this.jsonHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ refresh }),
      },
      label,
    );
    if (!response.ok) throw await this.responseError(response, label);
    const payload = asRecord(await this.readJson(response, label));
    const access = cleanText(payload?.access);
    if (!access) {
      throw new BankProviderError(
        'GoCardless token refresh response did not include an access token',
      );
    }
    this.token = {
      access,
      refresh: cleanText(payload?.refresh) ?? refresh,
      expiresAt: Date.now() + expiresInMs(payload?.access_expires),
    };
    return access;
  }

  private async getAccessToken(forceRefresh: boolean): Promise<string> {
    this.requireConfigured();
    const now = Date.now();
    if (
      !forceRefresh &&
      this.token &&
      now < this.token.expiresAt - TOKEN_EXPIRY_SKEW_MS
    ) {
      return this.token.access;
    }
    const cachedRefresh = this.token?.refresh ?? null;
    if (cachedRefresh) {
      try {
        return await this.refreshAccessToken(cachedRefresh);
      } catch {
        // Fall back to a fresh token when the refresh token is stale.
        this.token = null;
      }
    }
    return this.createAccessToken();
  }

  private async requestAuthorized(
    path: string,
    init: RequestInit = {},
  ): Promise<Response> {
    const label = `${init.method ?? 'GET'} ${path}`;
    const send = async (token: string) => {
      const headers = this.jsonHeaders({
        ...(init.headers as Record<string, string> | undefined),
        Authorization: `Bearer ${token}`,
      });
      return this.fetchRaw(
        `${this.baseUrl}${path}`,
        { ...init, headers },
        label,
      );
    };

    const token = await this.getAccessToken(false);
    const response = await send(token);
    if (response.status === 401) {
      try {
        await response.arrayBuffer();
      } catch {
        // Ignore body drain failures.
      }
      const retriedToken = await this.getAccessToken(true);
      const retried = await send(retriedToken);
      if (!retried.ok) throw await this.responseError(retried, label);
      return retried;
    }
    if (!response.ok) throw await this.responseError(response, label);
    return response;
  }

  private async requestJson(
    path: string,
    init: RequestInit = {},
  ): Promise<unknown> {
    const label = `${init.method ?? 'GET'} ${path}`;
    const response = await this.requestAuthorized(path, init);
    return this.readJson(response, label);
  }

  async getInstitutions(country: string): Promise<BankInstitution[]> {
    this.requireConfigured();
    const normalized = country.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(normalized)) {
      throw new BankProviderError(`Invalid country code: ${country}`);
    }
    const payload = await this.requestJson(
      `/institutions/?country=${encodeURIComponent(normalized)}`,
    );
    if (!Array.isArray(payload)) {
      throw new BankProviderError(
        'GoCardless institutions response was malformed',
      );
    }
    const institutions: BankInstitution[] = [];
    for (const item of payload) {
      const record = asRecord(item);
      if (!record) continue;
      const parsed = bankInstitutionSchema.safeParse({
        id: record.id,
        name: record.name,
        bic: typeof record.bic === 'string' ? record.bic : null,
        logo: typeof record.logo === 'string' ? record.logo : null,
      });
      if (parsed.success) institutions.push(parsed.data);
    }
    institutions.sort(
      (left, right) =>
        left.name.localeCompare(right.name, 'en') ||
        left.id.localeCompare(right.id, 'en'),
    );
    return institutions;
  }

  async createRequisition(
    input: BankRequisitionCreateInput,
  ): Promise<BankRequisition> {
    this.requireConfigured();
    const institutionId = input.institutionId.trim();
    const redirectUrl = input.redirectUrl.trim();
    if (!institutionId || !redirectUrl) {
      throw new BankProviderError('GoCardless requisition input is incomplete');
    }
    const reference = cleanText(input.reference) ?? `mm-${randomUUID()}`;
    const payload = await this.requestJson('/requisitions/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        institution_id: institutionId,
        redirect: redirectUrl,
        reference,
        user_language: 'EN',
      }),
    });
    const record = asRecord(payload);
    if (!record) {
      throw new BankProviderError(
        'GoCardless requisition response was malformed',
      );
    }
    const parsed = bankRequisitionSchema.safeParse({
      id: record.id,
      link: record.link,
      status: typeof record.status === 'string' ? record.status : null,
    });
    if (!parsed.success) {
      throw new BankProviderError(
        'GoCardless requisition response did not match the shared contract',
      );
    }
    return parsed.data;
  }

  private async getAccountMetadata(
    accountId: string,
  ): Promise<JsonRecord | null> {
    try {
      const payload = await this.requestJson(
        `/accounts/${encodeURIComponent(accountId)}/`,
      );
      return asRecord(payload);
    } catch {
      return null;
    }
  }

  async sync(requisitionId: string): Promise<BankSyncResponse> {
    this.requireConfigured();
    const id = requisitionId.trim();
    if (!id) throw new BankProviderError('Requisition id is required');

    const requisition = asRecord(
      await this.requestJson(`/requisitions/${encodeURIComponent(id)}/`),
    );
    if (!requisition) {
      throw new BankProviderError(
        'GoCardless requisition response was malformed',
      );
    }
    if (requisition.status !== 'LN') {
      throw new BankNotReadyError(
        id,
        typeof requisition.status === 'string' ? requisition.status : null,
      );
    }

    const accountIds = Array.isArray(requisition.accounts)
      ? requisition.accounts.filter(
          (value): value is string =>
            typeof value === 'string' && value.length > 0,
        )
      : [];

    const accounts: BankAccount[] = [];
    const transactions: BankImportedTransaction[] = [];
    for (const accountId of accountIds) {
      const encodedId = encodeURIComponent(accountId);
      const metadata = await this.getAccountMetadata(accountId);
      const balances = await this.requestJson(
        `/accounts/${encodedId}/balances/`,
      );
      const transactionPayload = await this.requestJson(
        `/accounts/${encodedId}/transactions/`,
      );
      const mapped = mapAccount(
        accountId,
        metadata,
        balances,
        bookedEntries(transactionPayload),
      );
      if (!mapped) continue;
      accounts.push(mapped.account);
      transactions.push(...mapped.transactions);
    }

    return bankSyncResponseSchema.parse({ accounts, transactions });
  }
}
