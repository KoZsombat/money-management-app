import type { CategoryKind, Currency } from '../schemas/enums.js';
import { categorize } from './categories.js';
import { todayLocalIso } from './dates.js';
import { fnv1a, normalizeMerchant, parseAmountToMinor } from './money.js';

export type BankMessageErrorCode =
  'empty' | 'no_amount' | 'no_currency' | 'invalid_amount';

export type ParsedBankMessage = {
  ok: true;
  amountMinor: number;
  currency: Currency;
  kind: CategoryKind;
  merchant: string | null;
  occurredOn: string;
  note: string;
  categoryKey: string;
  importHash: string;
};

export type ParseBankMessageResult =
  ParsedBankMessage | { ok: false; code: BankMessageErrorCode };

const AMOUNT_PATTERN =
  /([+-]?\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d{1,2})?|[+-]?\d+(?:[.,]\d{1,2})?)\s*(Ft|HUF|EUR|USD|€|\$)|(Ft|HUF|EUR|USD|€|\$)\s*([+-]?\d{1,3}(?:[ .,]\d{3})+(?:[.,]\d{1,2})?|[+-]?\d+(?:[.,]\d{1,2})?)/gi;

const BALANCE_BEFORE =
  /(egyenleg|balance|el[eé]rhet[oő]|available|keret)\s*[:.-]?\s*$/i;

const INCOME_WORDS =
  /(j[oó]v[aá][ií]r[aá]s|bev[eé]tel|credit|received|beker[uü]lt|utal[aá]s [eé]rkezett)/i;
const EXPENSE_WORDS =
  /(k[aá]rty[aá]s v[aá]s[aá]rl[aá]s|v[aá]s[aá]rl[aá]s|purchase|payment|spent|paid|k[aá]rtya)/i;

function currencyFromToken(token: string): Currency {
  const upper = token.toUpperCase();
  if (upper === 'EUR' || token === '€') return 'EUR';
  if (upper === 'USD' || token === '$') return 'USD';
  return 'HUF';
}

function validIsoDate(year: number, month: number, day: number): string | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function parseMessageDate(text: string): string | null {
  const yearFirst = text.match(/(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})/);
  if (yearFirst) {
    return validIsoDate(
      Number(yearFirst[1]),
      Number(yearFirst[2]),
      Number(yearFirst[3]),
    );
  }
  const dayFirst = text.match(
    /(?:^|[^\d])(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})(?!\d)/,
  );
  if (!dayFirst) return null;
  const first = Number(dayFirst[1]);
  const second = Number(dayFirst[2]);
  const year = Number(dayFirst[3]);
  // EU day-first by default; swap only when that is the only reading.
  const day =
    first > 12 && second <= 12
      ? first
      : second > 12 && first <= 12
        ? second
        : first;
  const month =
    first > 12 && second <= 12
      ? second
      : second > 12 && first <= 12
        ? first
        : second;
  return validIsoDate(year, month, day);
}

const LEADING_LABEL =
  /^(k[aá]rty[aá]s v[aá]s[aá]rl[aá]s|kartyas vasarlas|v[aá]s[aá]rl[aá]s|vasarlas|k[aá]rtya|card purchase|card payment|purchase|payment|payment notification|j[oó]v[aá][ií]r[aá]s|jovairas|bev[eé]tel|bevetel|credit|refund|visszat[eé]r[ií]t[eé]s|utal[aá]s|transfer|at|n[aá]l|n[eé]l)\b[\s:.-]*/i;

function extractMerchant(text: string): string | null {
  let rest = text
    .replace(/\u00a0/g, ' ')
    .replace(
      /(egyenleg|balance|el[eé]rhet[oő]|available|keret)\b[\s\S]*$/i,
      ' ',
    );
  rest = rest.replace(AMOUNT_PATTERN, ' ');
  rest = rest.replace(/\b\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}\b/g, ' ');

  const segments = rest
    .split(/[,\n;•|]+/)
    .map((segment) => segment.trim())
    .filter(Boolean);

  for (const segment of segments) {
    let candidate = segment.trim();
    for (let pass = 0; pass < 3; pass += 1) {
      const stripped = candidate.replace(LEADING_LABEL, '').trim();
      if (stripped === candidate) break;
      candidate = stripped;
    }
    candidate = candidate
      .replace(/^[:\-–\s]+|[\s:.\-–]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!/[a-záéíóöőúüű]/i.test(candidate)) continue;
    if (
      /^[a-z ]{0,24}$/i.test(candidate) &&
      /purchase|vasarlas|vasárlás|jovairas|credit/i.test(candidate)
    ) {
      continue;
    }
    return candidate;
  }
  return null;
}

/**
 * Extracts a transaction from pasted bank SMS/notification text (Hungarian or
 * English). Requires an explicit currency token; tells the caller what is
 * missing so the UI can keep its input and explain the gap.
 */
export function parseBankMessage(
  text: string,
  options?: { today?: string; defaultCurrency?: Currency },
): ParseBankMessageResult {
  const original = text.replace(/\u00a0/g, ' ').trim();
  if (!original) return { ok: false, code: 'empty' };

  const matches = [...original.matchAll(AMOUNT_PATTERN)];
  let chosen: { raw: string; currency: Currency; index: number } | null = null;
  for (const match of matches) {
    const index = match.index ?? 0;
    const before = original.slice(Math.max(0, index - 25), index);
    if (BALANCE_BEFORE.test(before)) continue;
    const raw = match[1] ?? match[4] ?? '';
    const currencyToken = match[2] ?? match[3] ?? '';
    if (!raw || !currencyToken) continue;
    chosen = { raw, currency: currencyFromToken(currencyToken), index };
    break;
  }

  if (!chosen) {
    if (matches.length === 0 && !/\d/.test(original)) {
      return { ok: false, code: 'no_amount' };
    }
    const hasAnyCurrencyToken = /\b(?:Ft|HUF|EUR|USD)\b|€|\$/i.test(original);
    if (!hasAnyCurrencyToken) return { ok: false, code: 'no_currency' };
    return { ok: false, code: 'no_amount' };
  }

  const signed = parseAmountToMinor(chosen.raw, chosen.currency);
  if (signed === null || signed === 0) {
    return { ok: false, code: 'invalid_amount' };
  }

  const amountMinor = Math.abs(signed);
  const trimmedRaw = chosen.raw.trim();
  let kind: CategoryKind;
  if (trimmedRaw.startsWith('-')) {
    kind = 'expense';
  } else if (trimmedRaw.startsWith('+')) {
    kind = 'income';
  } else if (INCOME_WORDS.test(original) && !EXPENSE_WORDS.test(original)) {
    kind = 'income';
  } else {
    kind = 'expense';
  }

  const occurredOn =
    parseMessageDate(original) ?? options?.today ?? todayLocalIso();
  const merchant = extractMerchant(original);
  const categoryKey = categorize({ merchant, note: original, kind });
  const note = original.slice(0, 500);
  const importHash = `msg:${fnv1a(
    [
      occurredOn,
      amountMinor,
      chosen.currency,
      normalizeMerchant(merchant),
      kind,
      normalizeMerchant(original),
    ].join('|'),
  )}`;

  return {
    ok: true,
    amountMinor,
    currency: chosen.currency,
    kind,
    merchant,
    occurredOn,
    note,
    categoryKey,
    importHash,
  };
}
