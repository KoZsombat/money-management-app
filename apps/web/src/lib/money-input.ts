import { currencyDigits, type Currency } from '@mm/shared';

/**
 * Converts stored integer minor units to the plain major-unit string shown in
 * amount inputs (for example 1250 EUR -> "12.50", 4200 HUF -> "4200").
 */
export function minorToAmountInput(
  amountMinor: number,
  currency: Currency,
): string {
  const digits = currencyDigits(currency);
  if (digits === 0) return String(amountMinor);
  const sign = amountMinor < 0 ? '-' : '';
  const absolute = Math.abs(amountMinor);
  const factor = 10 ** digits;
  const major = Math.floor(absolute / factor);
  const fraction = String(absolute % factor).padStart(digits, '0');
  return `${sign}${major}.${fraction}`;
}
