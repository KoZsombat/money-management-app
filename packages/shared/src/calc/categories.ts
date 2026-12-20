import type { CategoryKind } from '../schemas/enums.js';
import { normalizeText } from './money.js';

type Rule = { key: string; keywords: string[] };

const EXPENSE_RULES: Rule[] = [
  {
    key: 'housing',
    keywords: [
      'rent',
      'lakber',
      'alberlet',
      'berlet',
      'housing',
      'mortgage',
      'rezsi',
      'tarsashaz',
      'kozoskoltseg',
      'utalasi dij',
      'bank fee',
    ],
  },
  {
    key: 'food',
    keywords: [
      'lidl',
      'aldi',
      'spar',
      'penny',
      'tesco',
      'prima',
      'auchan',
      'kaufland',
      'cba',
      'coop',
      'food',
      'grocery',
      'groceries',
      'elelmiszer',
      'supermarket',
      'restaurant',
      'etterem',
      'cafe',
      'kavezo',
      'pizza',
      'burger',
      'kfc',
      'mcdonalds',
    ],
  },
  {
    key: 'transport',
    keywords: [
      'bkk',
      'mav',
      'volan',
      'mol',
      'shell',
      'omv',
      'uber',
      'bolt',
      'taxi',
      'transport',
      'kozlekedes',
      'vonat',
      'busz',
      'tankolas',
      'fuel',
      'parking',
      'parkolo',
      'lime',
      'bicike',
    ],
  },
  {
    key: 'health',
    keywords: [
      'patika',
      'gyogyszertar',
      'orvos',
      'klinika',
      'korhaz',
      'health',
      'pharmacy',
      'gym',
      'edzoterem',
      'fitness',
      'dental',
      'fogaszat',
    ],
  },
  {
    key: 'study',
    keywords: [
      'libri',
      'konyv',
      'tankonyv',
      'tanfolyam',
      'egyetem',
      'tuition',
      'books',
      'book',
      'course',
      'study',
      'udemy',
      'coursera',
      'laptop',
    ],
  },
  {
    key: 'fun',
    keywords: [
      'spotify',
      'netflix',
      'streaming',
      'cinema',
      'mozi',
      'szinhaz',
      'bar',
      'pub',
      'sorozo',
      'szimpla',
      'koncert',
      'concert',
      'game',
      'steam',
      'disney',
      'hbo',
      'youtube',
      'fun',
      'szorakozas',
    ],
  },
];

const INCOME_RULES: Rule[] = [
  {
    key: 'refund',
    keywords: [
      'refund',
      'visszaterites',
      'visszaterit',
      'reversal',
      'chargeback',
    ],
  },
  {
    key: 'gift',
    keywords: ['gift', 'ajandek', 'ajandekoz', 'bonus'],
  },
  {
    key: 'salary',
    keywords: [
      'salary',
      'ber',
      'fizetes',
      'part time',
      'scholarship',
      'osztondij',
      'munkaber',
      'wage',
      'payroll',
      'munkaado',
      'support',
      'tamogatas',
    ],
  },
];

function matches(haystack: string, keyword: string): boolean {
  const normalized = normalizeText(keyword);
  if (!normalized) return false;
  return ` ${haystack} `.includes(` ${normalized} `);
}

/**
 * Deterministic merchant/note categorization. Used on imported transactions;
 * users can always override the category afterwards.
 */
export function categorize(input: {
  merchant?: string | null;
  note?: string | null;
  kind: CategoryKind;
}): string {
  const haystack = normalizeText(`${input.merchant ?? ''} ${input.note ?? ''}`);
  const rules = input.kind === 'income' ? INCOME_RULES : EXPENSE_RULES;
  for (const rule of rules) {
    if (rule.keywords.some((keyword) => matches(haystack, keyword))) {
      return rule.key;
    }
  }
  return input.kind === 'income' ? 'salary' : 'other';
}
