import type { CategoryKind, Currency } from '../schemas/enums.js';
import { categorize } from './categories.js';
import { daysInMonth, isIsoDate, todayLocalIso } from './dates.js';
import {
  fnv1a,
  normalizeMerchant,
  normalizeText,
  parseAmountToMinor,
} from './money.js';

export type CsvDelimiter = ',' | ';' | '\t';

export type CsvMapping = {
  date: number;
  amount: number;
  description: number;
  currency: number;
  type: number;
  debit: number;
  credit: number;
};

export type CsvCandidate = {
  occurredOn: string;
  amountMinor: number;
  currency: Currency;
  kind: CategoryKind;
  merchant: string | null;
  note: string;
  categoryKey: string;
  importHash: string;
};

export type CsvRowResult =
  | { ok: true; candidate: CsvCandidate }
  | { ok: false; reason: 'date' | 'amount' | 'currency' };

export function parseCsv(text: string): {
  delimiter: CsvDelimiter;
  rows: string[][];
} {
  const lines = text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim().length > 0);
  const firstLine = lines[0] ?? '';

  const counts: Record<CsvDelimiter, number> = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (const char of firstLine) {
    if (char === '"') inQuotes = !inQuotes;
    else if (!inQuotes && (char === ',' || char === ';' || char === '\t')) {
      counts[char] += 1;
    }
  }
  let delimiter: CsvDelimiter = ',';
  if (counts[';'] > counts[delimiter]) delimiter = ';';
  if (counts['\t'] > counts[delimiter]) delimiter = '\t';

  const rows: string[][] = [];
  for (const line of lines) {
    const row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let i = 0; i < line.length; i += 1) {
      const char = line[i]!;
      if (quoted) {
        if (char === '"') {
          if (line[i + 1] === '"') {
            cell += '"';
            i += 1;
          } else {
            quoted = false;
          }
        } else {
          cell += char;
        }
      } else if (char === '"') {
        quoted = true;
      } else if (char === delimiter) {
        row.push(cell.trim());
        cell = '';
      } else {
        cell += char;
      }
    }
    row.push(cell.trim());
    if (row.some((value) => value.length > 0)) rows.push(row);
  }
  return { delimiter, rows };
}

const HEADER_PATTERNS: Record<keyof CsvMapping, string[]> = {
  date: [
    'date',
    'datum',
    'bookingdate',
    'transactiondate',
    'valuedate',
    'konyvelesdatuma',
    'tranzakciodatum',
  ],
  amount: ['amount', 'osszeg', 'value', 'ertek', 'sum', 'transactionamount'],
  description: [
    'description',
    'leiras',
    'merchant',
    'payee',
    'name',
    'partner',
    'kereskedo',
    'narrative',
    'memo',
    'details',
    'reszletek',
    'transaction',
    'tranzakcio',
    'kozlemeny',
    'subject',
    'text',
    'szoveg',
  ],
  currency: ['currency', 'penznem', 'deviza'],
  type: ['type', 'tipus', 'direction', 'irany', 'transactiontype', 'crdr'],
  debit: [
    'debit',
    'terheles',
    'kiadas',
    'withdrawal',
    'koltes',
    'outflow',
    'money out',
  ],
  credit: [
    'credit',
    'jovairas',
    'bevetel',
    'deposit',
    'bejovo',
    'inflow',
    'money in',
  ],
};

export function inferCsvMapping(header: string[]): CsvMapping {
  const normalized = header.map((cell) =>
    normalizeText(cell).replace(/\s+/g, ''),
  );
  const mapping: CsvMapping = {
    date: -1,
    amount: -1,
    description: -1,
    currency: -1,
    type: -1,
    debit: -1,
    credit: -1,
  };
  const used = new Set<number>();
  const fields = Object.keys(HEADER_PATTERNS) as (keyof CsvMapping)[];
  for (const field of fields) {
    const patterns = HEADER_PATTERNS[field];
    for (const pattern of patterns) {
      const needle = normalizeText(pattern).replace(/\s+/g, '');
      const exact = normalized.findIndex(
        (cell, index) => cell === needle && !used.has(index),
      );
      if (exact >= 0) {
        mapping[field] = exact;
        used.add(exact);
        break;
      }
    }
  }
  for (const field of fields) {
    if (mapping[field] !== -1) continue;
    for (const pattern of HEADER_PATTERNS[field]) {
      const needle = normalizeText(pattern).replace(/\s+/g, '');
      if (needle.length < 4) continue;
      const partial = normalized.findIndex(
        (cell, index) => cell.includes(needle) && !used.has(index),
      );
      if (partial >= 0) {
        mapping[field] = partial;
        used.add(partial);
        break;
      }
    }
  }
  return mapping;
}

function parseCsvDate(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (isIsoDate(value)) return value;

  let match = value.match(/^(\d{4})[./](\d{1,2})[./](\d{1,2})$/);
  if (match) {
    const iso = `${match[1]}-${String(Number(match[2])).padStart(2, '0')}-${String(Number(match[3])).padStart(2, '0')}`;
    return isIsoDate(iso) ? iso : null;
  }
  match = value.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (match) {
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = Number(match[3]);
    const day = first > 12 ? first : second;
    const month = first > 12 ? second : first;
    if (month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) {
      return null;
    }
    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  return null;
}

function parseCsvCurrency(raw: string, fallback: Currency): Currency | null {
  const value = raw.trim();
  if (!value) return fallback;
  if (/^(huf|ft)$/i.test(value) || /ft|forint/i.test(value)) return 'HUF';
  if (/^(eur|€)$/i.test(value) || /eur/i.test(value) || value.includes('€'))
    return 'EUR';
  if (/^(usd|\$)$/i.test(value) || /usd/i.test(value) || value.includes('$'))
    return 'USD';
  return null;
}

function looksIncomeType(raw: string): boolean | null {
  const value = normalizeText(raw);
  if (!value) return null;
  const income = [
    'credit',
    'income',
    'jovairas',
    'bevetel',
    'deposit',
    'inflow',
    'cr',
    'be',
    'in',
  ];
  const expense = [
    'debit',
    'expense',
    'kiadas',
    'terheles',
    'withdrawal',
    'outflow',
    'dr',
    'ki',
    'out',
  ];
  if (
    income.some(
      (token) => value === token || ` ${value} `.includes(` ${token} `),
    )
  )
    return true;
  if (
    expense.some(
      (token) => value === token || ` ${value} `.includes(` ${token} `),
    )
  )
    return false;
  return null;
}

export function mapCsvRow(
  row: string[],
  mapping: CsvMapping,
  options?: { defaultCurrency?: Currency; today?: string },
): CsvRowResult {
  const cell = (index: number): string =>
    index >= 0 ? (row[index] ?? '').trim() : '';

  const occurredOn = parseCsvDate(cell(mapping.date));
  if (!occurredOn) return { ok: false, reason: 'date' };

  const fallbackCurrency = options?.defaultCurrency ?? 'HUF';
  const currency = parseCsvCurrency(cell(mapping.currency), fallbackCurrency);
  if (!currency) return { ok: false, reason: 'currency' };

  let kind: CategoryKind = 'expense';
  let signedAmount: number | null = null;

  const debitRaw = cell(mapping.debit);
  const creditRaw = cell(mapping.credit);
  const amountRaw = cell(mapping.amount);

  if (debitRaw || creditRaw) {
    const debit = debitRaw ? parseAmountToMinor(debitRaw, currency) : null;
    const credit = creditRaw ? parseAmountToMinor(creditRaw, currency) : null;
    if (debit !== null && Math.abs(debit) > 0) {
      kind = 'expense';
      signedAmount = Math.abs(debit);
    } else if (credit !== null && Math.abs(credit) > 0) {
      kind = 'income';
      signedAmount = Math.abs(credit);
    } else if (amountRaw) {
      signedAmount = parseAmountToMinor(amountRaw, currency);
    }
  } else if (amountRaw) {
    signedAmount = parseAmountToMinor(amountRaw, currency);
  }

  if (signedAmount === null || signedAmount === 0) {
    return { ok: false, reason: 'amount' };
  }

  if (signedAmount < 0) {
    kind = 'expense';
  } else if (mapping.type >= 0) {
    const typeKind = looksIncomeType(cell(mapping.type));
    if (typeKind !== null) kind = typeKind ? 'income' : 'expense';
  }

  const amountMinor = Math.abs(signedAmount);
  const description = cell(mapping.description);
  const merchant = description || null;
  const note = description.slice(0, 500);
  const categoryKey = categorize({ merchant, note, kind });
  const importHash = `csv:${fnv1a(
    [
      occurredOn,
      amountMinor,
      currency,
      normalizeMerchant(description),
      kind,
    ].join('|'),
  )}`;

  return {
    ok: true,
    candidate: {
      occurredOn,
      amountMinor,
      currency,
      kind,
      merchant,
      note,
      categoryKey,
      importHash,
    },
  };
}

export type MappedCsvRows = {
  candidates: CsvCandidate[];
  invalid: number;
  total: number;
};

/**
 * Maps every data row and gives identical rows a stable occurrence suffix so
 * two legitimate same-day charges survive import while re-importing the same
 * statement produces the same hashes and is skipped.
 */
export function mapCsvRows(
  rows: string[][],
  mapping: CsvMapping,
  options?: { defaultCurrency?: Currency; today?: string },
): MappedCsvRows {
  const occurrences = new Map<string, number>();
  const candidates: CsvCandidate[] = [];
  let invalid = 0;
  for (const row of rows) {
    const result = mapCsvRow(row, mapping, options);
    if (!result.ok) {
      invalid += 1;
      continue;
    }
    const base = result.candidate.importHash;
    const ordinal = occurrences.get(base) ?? 0;
    occurrences.set(base, ordinal + 1);
    candidates.push(
      ordinal === 0
        ? result.candidate
        : { ...result.candidate, importHash: `${base}:${ordinal}` },
    );
  }
  return { candidates, invalid, total: rows.length };
}

export function dedupeCandidates(
  existingHashes: Iterable<string>,
  candidates: CsvCandidate[],
): { accepted: CsvCandidate[]; duplicates: number } {
  const seen = new Set<string>(existingHashes);
  const accepted: CsvCandidate[] = [];
  let duplicates = 0;
  for (const candidate of candidates) {
    if (seen.has(candidate.importHash)) {
      duplicates += 1;
      continue;
    }
    seen.add(candidate.importHash);
    accepted.push(candidate);
  }
  return { accepted, duplicates };
}

/** Exposed for UI helpers that need a fallback date. */
export function csvToday(): string {
  return todayLocalIso();
}
