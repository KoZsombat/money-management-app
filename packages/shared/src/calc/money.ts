import type { Currency } from '../schemas/enums.js';

export const MINOR_DIGITS: Record<Currency, number> = {
  HUF: 0,
  EUR: 2,
  USD: 2,
};

export function currencyDigits(currency: Currency): number {
  return MINOR_DIGITS[currency];
}

/**
 * Parses a user or statement amount string into signed integer minor units.
 * Returns null when the text carries no usable number. HUF is integer-only;
 * EUR/USD keep two decimals. Handles spaces/NBSP thousands, comma or dot
 * decimal separators, and a leading sign.
 */
export function parseAmountToMinor(
  input: string,
  currency: Currency,
): number | null {
  const cleaned = input.replace(/\u00a0/g, ' ').trim();
  if (!cleaned) return null;

  let body = cleaned.replace(/[^\d.,+\-\s]/g, '').trim();
  let sign = 1;
  if (body.startsWith('-')) {
    sign = -1;
    body = body.slice(1);
  } else if (body.startsWith('+')) {
    body = body.slice(1);
  }
  body = body.replace(/\s+/g, '');
  if (!/\d/.test(body) || !/^[\d.,]+$/.test(body)) return null;

  if (currency === 'HUF') {
    const lastDotIndex = body.lastIndexOf('.');
    const lastCommaIndex = body.lastIndexOf(',');
    let decimalSep = '';
    if (lastDotIndex >= 0 && lastCommaIndex >= 0) {
      decimalSep = lastDotIndex > lastCommaIndex ? '.' : ',';
    } else {
      const index = Math.max(lastDotIndex, lastCommaIndex);
      if (index >= 0) {
        const fractionLength = body.length - index - 1;
        if (fractionLength >= 1 && fractionLength <= 2) {
          decimalSep = index === lastDotIndex ? '.' : ',';
        }
      }
    }
    let intPart = body;
    let fracPart = '';
    if (decimalSep) {
      const index = body.lastIndexOf(decimalSep);
      intPart = body.slice(0, index);
      fracPart = body.slice(index + 1);
    }
    intPart = intPart.replace(/[.,]/g, '') || '0';
    if (!/^\d+$/.test(intPart)) return null;
    if (fracPart && !/^\d+$/.test(fracPart)) return null;
    const major = Number(intPart);
    const fraction = fracPart ? Number(`0.${fracPart}`) : 0;
    const value = major + fraction;
    return Number.isFinite(value) ? sign * Math.round(value) : null;
  }

  const lastDot = body.lastIndexOf('.');
  const lastComma = body.lastIndexOf(',');
  let decimalSep = '';
  if (lastDot >= 0 && lastComma >= 0) {
    decimalSep = lastDot > lastComma ? '.' : ',';
  } else if (lastDot >= 0) {
    const len = body.length - lastDot - 1;
    if (len === 1 || len === 2) decimalSep = '.';
  } else if (lastComma >= 0) {
    const len = body.length - lastComma - 1;
    if (len === 1 || len === 2) decimalSep = ',';
  }

  let intPart = body;
  let fracPart = '';
  if (decimalSep) {
    const index = body.lastIndexOf(decimalSep);
    intPart = body.slice(0, index);
    fracPart = body.slice(index + 1);
  }
  intPart = intPart.replace(/[.,]/g, '') || '0';
  if (!/^\d+$/.test(intPart)) return null;
  if (fracPart && !/^\d+$/.test(fracPart)) return null;

  let fracValue = 0;
  if (fracPart) {
    if (fracPart.length === 1) {
      fracValue = Number(fracPart) * 10;
    } else {
      fracValue = Number(fracPart.slice(0, 2));
      const next = Number(fracPart[2] ?? '0');
      if (next >= 5) fracValue += 1;
    }
  }
  const minor = Number(intPart) * 100 + fracValue;
  return Number.isFinite(minor) ? sign * minor : null;
}

/**
 * Lowercase, diacritic-free, punctuation-free text used for merchant grouping,
 * category keyword matching, search and message parsing.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function normalizeMerchant(input: string | null | undefined): string {
  return normalizeText(input ?? '');
}

/** Stable short hash for local import deduplication (FNV-1a, 32-bit). */
export function fnv1a(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}
