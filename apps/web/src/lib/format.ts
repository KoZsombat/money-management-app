import type { Currency } from '@mm/shared';
import { useTranslation } from 'react-i18next';

export function formatMoney(
  amountMinor: number,
  currency: Currency,
  locale: string,
): string {
  const digits = currency === 'HUF' ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(amountMinor / 10 ** digits);
}

export function formatSignedMoney(
  amountMinor: number,
  kind: 'expense' | 'income',
  currency: Currency,
  locale: string,
): string {
  const sign = kind === 'expense' ? '\u2212' : '+';
  return `${sign}${formatMoney(amountMinor, currency, locale)}`;
}

export function formatDate(isoDate: string, locale: string): string {
  const [year = 1970, month = 1, day = 1] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(year, month - 1, day));
}

export function formatMonthRange(
  startsOn: string,
  endsOn: string,
  locale: string,
): string {
  const [startYear = 1970, startMonth = 1, startDay = 1] = startsOn
    .split('-')
    .map(Number);
  const [endYear = 1970, endMonth = 1, endDay = 1] = endsOn
    .split('-')
    .map(Number);
  const formatter = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return `${formatter.format(
    new Date(startYear, startMonth - 1, startDay),
  )} \u2013 ${formatter.format(new Date(endYear, endMonth - 1, endDay))}`;
}

export function useFormat() {
  const { i18n } = useTranslation();
  const locale = i18n.language ?? 'en';

  return {
    money: (amountMinor: number, currency: Currency) =>
      formatMoney(amountMinor, currency, locale),
    signedMoney: (
      amountMinor: number,
      kind: 'expense' | 'income',
      currency: Currency,
    ) => formatSignedMoney(amountMinor, kind, currency, locale),
    date: (isoDate: string) => formatDate(isoDate, locale),
    monthRange: (startsOn: string, endsOn: string) =>
      formatMonthRange(startsOn, endsOn, locale),
  };
}
