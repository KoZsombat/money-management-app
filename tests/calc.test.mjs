import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays,
  addMonths,
  diffDays,
  endOfMonth,
  startOfMonth,
  parseAmountToMinor,
  normalizeMerchant,
  categorize,
  normalizeMonthly,
  occurrencesWithin,
  nextDueAfterPaid,
  parseBankMessage,
  parseCsv,
  inferCsvMapping,
  mapCsvRow,
  mapCsvRows,
  dedupeCandidates,
  detectRecurring,
  mergeEffectiveBills,
  computeBalance,
  computeSafeToSpend,
  computeMonthlyBaseline,
  forecastMonthEnd,
  checkAffordability,
  findAlerts,
  computePeriodPlans,
  milestonesFor,
  computeGoalProgress,
  computeGoalPlan,
  filterTransactions,
  transactionTotals,
} from '../packages/shared/dist/index.js';

const TODAY = '2026-12-20';
const META = {
  updatedAt: '2026-12-20T09:00:00.000Z',
  deletedAt: null,
  syncState: 'pending',
};
let seq = 0;
const nextId = (p) => `${p}-${String(++seq).padStart(4, '0')}`;

function tx(overrides) {
  return {
    ...META,
    id: nextId('tx'),
    accountId: 'acc-1',
    categoryKey: 'other',
    kind: 'expense',
    amountMinor: 1000,
    currency: 'HUF',
    occurredOn: TODAY,
    merchant: null,
    note: null,
    source: 'csv',
    importHash: null,
    ...overrides,
  };
}

function bill(overrides) {
  return {
    ...META,
    id: nextId('bill'),
    key: 'bill',
    name: 'Bill',
    kind: 'expense',
    accountId: 'acc-1',
    categoryKey: 'other',
    amountMinor: 1000,
    currency: 'HUF',
    cadence: 'monthly',
    startsOn: '2026-01-01',
    endsOn: null,
    nextDueOn: '2026-12-25',
    isActive: true,
    ...overrides,
  };
}

function effectiveBill(overrides) {
  return {
    id: nextId('eff'),
    key: 'bill',
    name: 'Bill',
    amountMinor: 1000,
    currency: 'HUF',
    cadence: 'monthly',
    nextDueOn: '2026-12-25',
    categoryKey: 'other',
    source: 'scheduled',
    isActive: true,
    ...overrides,
  };
}

function bigCost(overrides) {
  return {
    ...META,
    id: nextId('big'),
    periodId: 'period-1',
    name: 'Big cost',
    amountMinor: 10000,
    currency: 'HUF',
    dueOn: '2026-12-25',
    categoryKey: 'study',
    isPaid: false,
    ...overrides,
  };
}

function account(overrides) {
  return {
    ...META,
    id: 'acc-1',
    name: 'Main',
    type: 'bank',
    currency: 'HUF',
    openingBalanceMinor: 320000,
    isArchived: false,
    ...overrides,
  };
}

function incomeSource(overrides) {
  return {
    ...META,
    id: nextId('inc'),
    name: 'Income',
    amountMinor: 150000,
    currency: 'HUF',
    cadence: 'monthly',
    isActive: true,
    ...overrides,
  };
}

function goal(overrides) {
  return {
    ...META,
    id: nextId('goal'),
    name: 'Goal',
    targetAmountMinor: 600000,
    currentAmountMinor: 210000,
    currency: 'HUF',
    targetDate: '2027-11-29',
    status: 'active',
    ...overrides,
  };
}

test('date helpers handle month ends, leap years and windows', () => {
  assert.equal(addDays('2026-12-30', 3), '2027-01-02');
  assert.equal(addDays('2026-12-20', -13), '2026-12-07');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
  assert.equal(addMonths('2028-01-31', 1), '2028-02-29');
  assert.equal(addMonths('2026-03-31', 1), '2026-04-30');
  assert.equal(addMonths('2026-12-20', 11), '2027-11-20');
  assert.equal(diffDays('2026-12-20', '2027-01-19'), 30);
  assert.equal(diffDays('2026-12-20', '2026-12-20'), 0);
  assert.equal(endOfMonth('2026-12-20'), '2026-12-31');
  assert.equal(startOfMonth('2026-12-20'), '2026-12-01');
});

test('minor-unit amount parsing and merchant normalisation', () => {
  assert.equal(parseAmountToMinor('4 200', 'HUF'), 4200);
  assert.equal(parseAmountToMinor('4,200 Ft', 'HUF'), 4200);
  assert.equal(parseAmountToMinor('4.200 Ft', 'HUF'), 4200);
  assert.equal(parseAmountToMinor('-4 200', 'HUF'), -4200);
  assert.equal(parseAmountToMinor('12.50', 'EUR'), 1250);
  assert.equal(parseAmountToMinor('1 234,56 €', 'EUR'), 123456);
  assert.equal(parseAmountToMinor('1,234.56', 'USD'), 123456);
  assert.equal(parseAmountToMinor('abc', 'HUF'), null);
  assert.equal(parseAmountToMinor('', 'HUF'), null);
  assert.equal(
    normalizeMerchant('  LIDL  Magyarország! '),
    'lidl magyarorszag',
  );
  assert.equal(normalizeMerchant(null), '');
});

test('category rules cover EN and HU keywords and income kinds', () => {
  assert.equal(categorize({ merchant: 'LIDL', kind: 'expense' }), 'food');
  assert.equal(categorize({ merchant: 'BKK', kind: 'expense' }), 'transport');
  assert.equal(
    categorize({ note: 'December rent', kind: 'expense' }),
    'housing',
  );
  assert.equal(categorize({ merchant: 'Patika', kind: 'expense' }), 'health');
  assert.equal(categorize({ merchant: 'Libri', kind: 'expense' }), 'study');
  assert.equal(categorize({ merchant: 'Spotify', kind: 'expense' }), 'fun');
  assert.equal(
    categorize({ merchant: 'Unknown shop', kind: 'expense' }),
    'other',
  );
  assert.equal(
    categorize({ merchant: 'Part-time job', kind: 'income' }),
    'salary',
  );
  assert.equal(categorize({ merchant: 'Gift', kind: 'income' }), 'gift');
  assert.equal(categorize({ merchant: 'Refund', kind: 'income' }), 'refund');
  assert.equal(categorize({ merchant: 'Lakbér', kind: 'expense' }), 'housing');
  assert.equal(
    categorize({ merchant: 'Gyógyszertár', kind: 'expense' }),
    'health',
  );
});

test('cadence normalisation and occurrences in a 30-day window', () => {
  assert.equal(normalizeMonthly(1000, 'monthly'), 1000);
  assert.equal(normalizeMonthly(1000, 'weekly'), 4333);
  assert.equal(normalizeMonthly(1000, 'biweekly'), 2167);
  assert.equal(normalizeMonthly(9000, 'quarterly'), 3000);
  assert.equal(normalizeMonthly(6000, 'semiannual'), 1000);
  assert.equal(normalizeMonthly(12000, 'yearly'), 1000);
  assert.equal(normalizeMonthly(12000, 'irregular'), 0);

  assert.deepEqual(occurrencesWithin('2026-12-25', 'monthly', TODAY, 30), [
    '2026-12-25',
  ]);
  assert.deepEqual(occurrencesWithin('2026-12-22', 'weekly', TODAY, 30), [
    '2026-12-22',
    '2026-12-29',
    '2027-01-05',
    '2027-01-12',
    '2027-01-19',
  ]);
  assert.deepEqual(occurrencesWithin('2026-12-01', 'monthly', TODAY, 30), [
    '2026-12-01',
    '2027-01-01',
  ]);
  assert.deepEqual(occurrencesWithin('2026-12-01', 'irregular', TODAY, 30), [
    '2026-12-01',
  ]);
  assert.deepEqual(occurrencesWithin('2027-02-01', 'monthly', TODAY, 30), []);

  assert.equal(nextDueAfterPaid('2026-12-18', 'monthly', TODAY), '2027-01-18');
  assert.equal(nextDueAfterPaid('2026-12-20', 'monthly', TODAY), '2027-01-20');
  assert.equal(nextDueAfterPaid('2026-12-13', 'weekly', TODAY), '2026-12-27');
});

test('bank message parser reads HU and EN alerts, flags missing data', () => {
  const hu = parseBankMessage(
    'Kártyás vásárlás: 4 200 Ft, LIDL MAGYARORSZÁG, 2026.12.20. Egyenleg: 315 800 Ft.',
    { today: TODAY },
  );
  assert.equal(hu.ok, true);
  assert.equal(hu.amountMinor, 4200);
  assert.equal(hu.currency, 'HUF');
  assert.equal(hu.kind, 'expense');
  assert.equal(hu.merchant, 'LIDL MAGYARORSZÁG');
  assert.equal(hu.occurredOn, '2026-12-20');
  assert.equal(hu.categoryKey, 'food');
  assert.match(hu.importHash, /^msg:/);
  assert.match(hu.note, /Kártyás vásárlás/);

  const en = parseBankMessage('Card purchase 12.50 EUR at SPAR, 2026-12-18', {
    today: TODAY,
  });
  assert.equal(en.ok, true);
  assert.equal(en.amountMinor, 1250);
  assert.equal(en.currency, 'EUR');
  assert.equal(en.kind, 'expense');
  assert.equal(en.merchant, 'SPAR');
  assert.equal(en.occurredOn, '2026-12-18');
  assert.equal(en.categoryKey, 'food');

  const income = parseBankMessage(
    'Jóváírás: 150 000 Ft, MUNKAADÓ KFT, 2026.12.15.',
    { today: TODAY },
  );
  assert.equal(income.ok, true);
  assert.equal(income.kind, 'income');
  assert.equal(income.amountMinor, 150000);
  assert.equal(income.merchant, 'MUNKAADÓ KFT');
  assert.equal(income.categoryKey, 'salary');

  const noDate = parseBankMessage('Kártyás vásárlás: 4 200 Ft, LIDL', {
    today: TODAY,
  });
  assert.equal(noDate.ok, true);
  assert.equal(noDate.occurredOn, TODAY);

  assert.deepEqual(parseBankMessage('Hello there'), {
    ok: false,
    code: 'no_amount',
  });
  assert.deepEqual(parseBankMessage('You spent 4200 at Lidl'), {
    ok: false,
    code: 'no_currency',
  });
  assert.deepEqual(parseBankMessage(''), { ok: false, code: 'empty' });

  const dayFirst = parseBankMessage(
    'Card purchase 12.50 EUR at SPAR, 20/11/2026',
    { today: TODAY },
  );
  assert.equal(dayFirst.ok, true);
  assert.equal(dayFirst.occurredOn, '2026-11-20');
  assert.equal(dayFirst.currency, 'EUR');
  assert.equal(dayFirst.amountMinor, 1250);
});

test('CSV parser handles quoted cells, delimiters, mapping and row errors', () => {
  const semi = parseCsv('date;amount;description\n2026-12-01;-4 500;Lidl\n');
  assert.equal(semi.delimiter, ';');
  assert.deepEqual(semi.rows, [
    ['date', 'amount', 'description'],
    ['2026-12-01', '-4 500', 'Lidl'],
  ]);

  const quoted = parseCsv(
    'date,amount,description\n2026-12-01,"-4,200.00","LIDL, Budapest"\n',
  );
  assert.equal(quoted.rows[1][2], 'LIDL, Budapest');

  const mapping = inferCsvMapping([
    'Date',
    'Amount',
    'Description',
    'Currency',
  ]);
  assert.equal(mapping.date, 0);
  assert.equal(mapping.amount, 1);
  assert.equal(mapping.description, 2);
  assert.equal(mapping.currency, 3);
  assert.equal(mapping.type, -1);
  assert.equal(mapping.debit, -1);
  assert.equal(mapping.credit, -1);

  const huMapping = inferCsvMapping(['Dátum', 'Összeg', 'Leírás', 'Pénznem']);
  assert.equal(huMapping.date, 0);
  assert.equal(huMapping.amount, 1);
  assert.equal(huMapping.description, 2);
  assert.equal(huMapping.currency, 3);

  const splitMapping = inferCsvMapping([
    'Date',
    'Debit',
    'Credit',
    'Description',
  ]);
  assert.equal(splitMapping.amount, -1);
  assert.equal(splitMapping.debit, 1);
  assert.equal(splitMapping.credit, 2);

  const row = mapCsvRow(
    ['2026-12-01', '-4,200.00', 'LIDL, Budapest', 'HUF'],
    mapping,
    { defaultCurrency: 'HUF', today: TODAY },
  );
  assert.equal(row.ok, true);
  assert.equal(row.candidate.kind, 'expense');
  assert.equal(row.candidate.amountMinor, 4200);
  assert.equal(row.candidate.currency, 'HUF');
  assert.equal(row.candidate.occurredOn, '2026-12-01');
  assert.equal(row.candidate.merchant, 'LIDL, Budapest');
  assert.equal(row.candidate.categoryKey, 'food');
  assert.match(row.candidate.importHash, /^csv:/);

  const eurRow = mapCsvRow(['2026-12-01', '12.50', 'Cafe', 'EUR'], mapping, {
    defaultCurrency: 'HUF',
    today: TODAY,
  });
  assert.equal(eurRow.ok, true);
  assert.equal(eurRow.candidate.amountMinor, 1250);
  assert.equal(eurRow.candidate.currency, 'EUR');

  const creditRow = mapCsvRow(
    ['2026-12-02', '150 000', 'Salary', 'HUF', 'credit'],
    {
      ...mapping,
      type: 4,
    },
    { defaultCurrency: 'HUF', today: TODAY },
  );
  assert.equal(creditRow.ok, true);
  assert.equal(creditRow.candidate.kind, 'income');
  assert.equal(creditRow.candidate.amountMinor, 150000);

  const debitCreditRow = mapCsvRow(
    ['2026-12-03', '5000', '', 'Rent'],
    splitMapping,
    { defaultCurrency: 'HUF', today: TODAY },
  );
  assert.equal(debitCreditRow.ok, true);
  assert.equal(debitCreditRow.candidate.kind, 'expense');
  assert.equal(debitCreditRow.candidate.amountMinor, 5000);

  assert.deepEqual(
    mapCsvRow(['not-a-date', '1000', 'X'], mapping, {
      defaultCurrency: 'HUF',
      today: TODAY,
    }),
    { ok: false, reason: 'date' },
  );
  assert.deepEqual(
    mapCsvRow(['2026-12-01', 'abc', 'X'], mapping, {
      defaultCurrency: 'HUF',
      today: TODAY,
    }),
    { ok: false, reason: 'amount' },
  );

  const a = mapCsvRow(['2026-12-01', '-4500', 'Lidl', 'HUF'], mapping, {
    defaultCurrency: 'HUF',
    today: TODAY,
  }).candidate;
  const b = mapCsvRow(['2026-12-02', '-1200', 'BKK', 'HUF'], mapping, {
    defaultCurrency: 'HUF',
    today: TODAY,
  }).candidate;
  const dedup = dedupeCandidates([a.importHash], [a, b, b]);
  assert.equal(dedup.accepted.length, 1);
  assert.equal(dedup.duplicates, 2);

  const textMapping = inferCsvMapping(['Transaction Date', 'Amount', 'Text']);
  assert.equal(textMapping.date, 0);
  assert.equal(textMapping.amount, 1);
  assert.equal(textMapping.description, 2);

  const duplicateRows = [
    ['2026-12-10', '-4860', 'LIDL', 'HUF'],
    ['2026-12-10', '-4860', 'LIDL', 'HUF'],
    ['bad-date', '-1000', 'X', 'HUF'],
  ];
  const mapped = mapCsvRows(duplicateRows, mapping, {
    defaultCurrency: 'HUF',
    today: TODAY,
  });
  assert.equal(mapped.total, 3);
  assert.equal(mapped.invalid, 1);
  assert.equal(mapped.candidates.length, 2);
  assert.notEqual(
    mapped.candidates[0].importHash,
    mapped.candidates[1].importHash,
  );
  const remapped = mapCsvRows(duplicateRows, mapping, {
    defaultCurrency: 'HUF',
    today: TODAY,
  });
  assert.deepEqual(
    remapped.candidates.map((candidate) => candidate.importHash),
    mapped.candidates.map((candidate) => candidate.importHash),
  );
});

test('recurring detection finds subscriptions, price rises, ignores groceries', () => {
  const txs = [
    tx({
      merchant: 'Spotify',
      amountMinor: 2500,
      categoryKey: 'fun',
      occurredOn: '2026-10-12',
    }),
    tx({
      merchant: 'Spotify',
      amountMinor: 2500,
      categoryKey: 'fun',
      occurredOn: '2026-11-12',
    }),
    tx({
      merchant: 'Spotify',
      amountMinor: 3000,
      categoryKey: 'fun',
      occurredOn: '2026-12-12',
    }),
    tx({
      merchant: 'Rent',
      amountMinor: 90000,
      categoryKey: 'housing',
      occurredOn: '2026-10-02',
    }),
    tx({
      merchant: 'Rent',
      amountMinor: 90000,
      categoryKey: 'housing',
      occurredOn: '2026-11-02',
    }),
    tx({
      merchant: 'Rent',
      amountMinor: 90000,
      categoryKey: 'housing',
      occurredOn: '2026-12-02',
    }),
    tx({ merchant: 'Lidl', amountMinor: 5430, occurredOn: '2026-11-08' }),
    tx({ merchant: 'Lidl', amountMinor: 7240, occurredOn: '2026-11-20' }),
    tx({ merchant: 'Lidl', amountMinor: 4860, occurredOn: '2026-11-28' }),
    tx({
      merchant: 'Gym',
      amountMinor: 8000,
      categoryKey: 'health',
      occurredOn: '2026-11-08',
    }),
    tx({
      merchant: 'Gym',
      amountMinor: 8000,
      categoryKey: 'health',
      occurredOn: '2026-12-08',
    }),
    tx({
      merchant: 'Salary',
      kind: 'income',
      amountMinor: 150000,
      occurredOn: '2026-11-26',
    }),
    tx({
      merchant: 'Salary',
      kind: 'income',
      amountMinor: 150000,
      occurredOn: '2026-12-26',
    }),
  ];
  const detected = detectRecurring(txs, { today: TODAY });
  const byKey = Object.fromEntries(detected.map((d) => [d.key, d]));

  assert.ok(byKey.spotify);
  assert.equal(byKey.spotify.cadence, 'monthly');
  assert.equal(byKey.spotify.amountMinor, 3000);
  assert.equal(byKey.spotify.previousAmountMinor, 2500);
  assert.equal(byKey.spotify.nextDueOn, '2027-01-12');
  assert.equal(byKey.spotify.priceIncrease, true);
  assert.equal(byKey.spotify.priceIncreasePercent, 20);
  assert.equal(byKey.spotify.occurrences, 3);

  assert.ok(byKey.rent);
  assert.equal(byKey.rent.cadence, 'monthly');
  assert.equal(byKey.rent.amountMinor, 90000);
  assert.equal(byKey.rent.priceIncrease, false);
  assert.equal(byKey.rent.nextDueOn, '2027-01-02');

  assert.ok(byKey.gym);
  assert.equal(byKey.gym.occurrences, 2);

  assert.equal(byKey.lidl, undefined);
  assert.equal(byKey.salary, undefined);
  assert.ok(detected.every((d) => !d.id.includes('income')));
});

test('recurring survives one off-cadence charge and alerts on a >25% price rise', () => {
  const outlierInterval = [
    tx({ merchant: 'Spotify', amountMinor: 2500, occurredOn: '2026-10-12' }),
    tx({ merchant: 'Spotify', amountMinor: 2500, occurredOn: '2026-11-12' }),
    tx({ merchant: 'Spotify', amountMinor: 3000, occurredOn: '2026-12-12' }),
    tx({ merchant: 'Spotify', amountMinor: 3000, occurredOn: '2026-12-20' }),
  ];
  const detected = detectRecurring(outlierInterval, { today: TODAY });
  assert.equal(detected.length, 1);
  assert.equal(detected[0].key, 'spotify');
  assert.equal(detected[0].cadence, 'monthly');
  assert.equal(detected[0].amountMinor, 3000);

  const bigRise = [
    tx({ merchant: 'Streaming', amountMinor: 2500, occurredOn: '2026-10-12' }),
    tx({ merchant: 'Streaming', amountMinor: 2500, occurredOn: '2026-11-12' }),
    tx({ merchant: 'Streaming', amountMinor: 3250, occurredOn: '2026-12-12' }),
  ];
  const risen = detectRecurring(bigRise, { today: TODAY });
  assert.equal(risen.length, 1);
  assert.equal(risen[0].amountMinor, 3250);
  assert.equal(risen[0].priceIncrease, true);
  assert.equal(risen[0].priceIncreasePercent, 30);
  const alerts = findAlerts(bigRise, risen);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].type, 'price-rise');
  assert.equal(alerts[0].percentIncrease, 30);
});

test('effective bills merge scheduled + detected without double counting', () => {
  const scheduled = [
    bill({
      name: 'Rent',
      amountMinor: 90000,
      nextDueOn: '2026-12-25',
      key: 'rent',
    }),
    bill({
      name: 'Gym',
      amountMinor: 8000,
      isActive: false,
      nextDueOn: '2026-12-28',
    }),
  ];
  const detected = [
    {
      id: 'detected:rent',
      key: 'rent',
      name: 'RENT',
      amountMinor: 90000,
      currency: 'HUF',
      cadence: 'monthly',
      nextDueOn: '2026-12-25',
      categoryKey: 'housing',
      previousAmountMinor: 90000,
      lastChargedOn: '2026-11-25',
      occurrences: 3,
      priceIncrease: false,
      priceIncreasePercent: 0,
    },
    {
      id: 'detected:spotify',
      key: 'spotify',
      name: 'Spotify',
      amountMinor: 3000,
      currency: 'HUF',
      cadence: 'monthly',
      nextDueOn: '2026-12-12',
      categoryKey: 'fun',
      previousAmountMinor: 2500,
      lastChargedOn: '2026-11-12',
      occurrences: 3,
      priceIncrease: true,
      priceIncreasePercent: 20,
    },
    {
      id: 'detected:gym',
      key: 'gym',
      name: 'Gym',
      amountMinor: 8000,
      currency: 'HUF',
      cadence: 'monthly',
      nextDueOn: '2026-12-28',
      categoryKey: 'health',
      previousAmountMinor: 8000,
      lastChargedOn: '2026-11-28',
      occurrences: 3,
      priceIncrease: false,
      priceIncreasePercent: 0,
    },
  ];
  const merged = mergeEffectiveBills(scheduled, detected, ['spotify']);
  const names = merged.map((b) => `${b.source}:${b.name}:${b.isActive}`);
  assert.deepEqual(names, ['scheduled:Rent:true', 'scheduled:Gym:false']);

  const merged2 = mergeEffectiveBills(scheduled, detected, []);
  assert.equal(merged2.filter((b) => b.name === 'Rent').length, 1);
  assert.equal(
    merged2.some((b) => b.name === 'Gym' && b.source === 'detected'),
    false,
  );
  assert.equal(
    merged2.some((b) => b.name === 'Spotify' && b.source === 'detected'),
    true,
  );
});

test('balance and safe-to-spend reserve bills and unpaid big costs in 30 days', () => {
  const accs = [account()];
  const txs = [
    tx({ kind: 'income', amountMinor: 150000, occurredOn: '2026-12-15' }),
    tx({ amountMinor: 10000, occurredOn: '2026-12-18' }),
  ];
  const balance = computeBalance(accs, txs);
  assert.equal(balance, 460000);

  const bills = [
    effectiveBill({
      name: 'Rent',
      amountMinor: 90000,
      nextDueOn: '2026-12-25',
    }),
    effectiveBill({ name: 'Gym', amountMinor: 8000, nextDueOn: '2026-12-28' }),
    effectiveBill({
      name: 'Streaming',
      amountMinor: 3000,
      nextDueOn: '2027-02-12',
    }),
    effectiveBill({
      name: 'Paused',
      amountMinor: 7000,
      isActive: false,
      nextDueOn: '2026-12-26',
    }),
  ];
  const bigCosts = [
    bigCost({ name: 'Books', amountMinor: 38000, dueOn: '2026-12-09' }),
    bigCost({
      name: 'Tuition',
      amountMinor: 240000,
      dueOn: '2026-12-19',
      isPaid: true,
    }),
    bigCost({ name: 'Laptop', amountMinor: 180000, dueOn: '2027-02-01' }),
  ];
  const safe = computeSafeToSpend({
    balanceMinor: balance,
    bills,
    bigCosts,
    today: TODAY,
    currency: 'HUF',
  });
  assert.equal(safe.recurringMinor, 98000);
  assert.equal(safe.bigCostsMinor, 38000);
  assert.equal(safe.safeToSpendMinor, 324000);
  assert.equal(safe.dailyAllowanceMinor, 10800);
  assert.equal(safe.windowDays, 30);
  assert.equal(safe.upcoming.length, 3);
  assert.deepEqual(
    safe.upcoming.map((u) => [u.kind, u.name, u.dueOn, u.overdue]),
    [
      ['big-cost', 'Books', '2026-12-09', true],
      ['recurring', 'Rent', '2026-12-25', false],
      ['recurring', 'Gym', '2026-12-28', false],
    ],
  );

  const weekly = computeSafeToSpend({
    balanceMinor: 100000,
    bills: [
      effectiveBill({
        amountMinor: 1000,
        cadence: 'weekly',
        nextDueOn: '2026-12-22',
      }),
    ],
    bigCosts: [],
    today: TODAY,
  });
  assert.equal(weekly.recurringMinor, 5000);
  assert.equal(weekly.upcoming.length, 5);

  const short = computeSafeToSpend({
    balanceMinor: 50000,
    bills: [effectiveBill({ amountMinor: 90000, nextDueOn: '2026-12-25' })],
    bigCosts: [],
    today: TODAY,
  });
  assert.equal(short.safeToSpendMinor, -40000);
  assert.equal(short.dailyAllowanceMinor, 0);
});

test('monthly baseline subtracts fixed bills and period set-aside', () => {
  const baseline = computeMonthlyBaseline({
    incomeSources: [
      incomeSource({ amountMinor: 150000 }),
      incomeSource({ name: 'Scholarship', amountMinor: 40000 }),
      incomeSource({ amountMinor: 99999, isActive: false }),
    ],
    bills: [
      effectiveBill({ amountMinor: 90000 }),
      effectiveBill({ amountMinor: 8000 }),
      effectiveBill({ amountMinor: 12000, cadence: 'yearly' }),
      effectiveBill({ amountMinor: 7000, isActive: false }),
    ],
    setAsideMinor: 38000,
    currency: 'HUF',
  });
  assert.equal(baseline.monthlyIncomeMinor, 190000);
  assert.equal(baseline.fixedBillsMinor, 99000);
  assert.equal(baseline.setAsideMinor, 38000);
  assert.equal(baseline.leftPerMonthMinor, 53000);
});

test('month-end forecast uses trailing spend and counts remaining bills', () => {
  const txs = [
    tx({ amountMinor: 5430, occurredOn: '2026-12-08' }),
    tx({ amountMinor: 4200, occurredOn: '2026-12-11' }),
    tx({ amountMinor: 6500, occurredOn: '2026-12-18' }),
    tx({ amountMinor: 5000, occurredOn: '2026-12-16' }),
    tx({ amountMinor: 99999, occurredOn: '2026-11-01' }),
    tx({ kind: 'income', amountMinor: 150000, occurredOn: '2026-12-15' }),
  ];
  const forecast = forecastMonthEnd({
    balanceMinor: 460000,
    transactions: txs,
    bills: [effectiveBill({ amountMinor: 90000, nextDueOn: '2026-12-25' })],
    bigCosts: [bigCost({ amountMinor: 38000, dueOn: '2026-12-09' })],
    today: TODAY,
  });
  assert.equal(forecast.endOfMonth, '2026-12-31');
  assert.equal(forecast.daysLeft, 11);
  assert.equal(forecast.averageDailySpendMinor, 1509);
  assert.equal(forecast.billsRemainingMinor, 90000);
  assert.equal(forecast.bigCostsRemainingMinor, 38000);
  assert.equal(forecast.projectedBalanceMinor, 315401);
  assert.equal(forecast.shortfallMinor, 0);
  assert.equal(forecast.runsOutOn, null);

  const tight = forecastMonthEnd({
    balanceMinor: 50000,
    transactions: [
      tx({ amountMinor: 5000, occurredOn: '2026-12-19' }),
      tx({ amountMinor: 5000, occurredOn: '2026-12-20' }),
    ],
    bills: [],
    bigCosts: [],
    today: TODAY,
  });
  // average = 10000/14 = 714/day; available 50000 => 70 days, not run out.
  assert.equal(tight.shortfallMinor, 0);

  const noHistory = forecastMonthEnd({
    balanceMinor: 20000,
    transactions: [],
    bills: [effectiveBill({ amountMinor: 50000, nextDueOn: '2026-12-25' })],
    bigCosts: [],
    today: TODAY,
  });
  assert.equal(noHistory.averageDailySpendMinor, 0);
  assert.equal(noHistory.projectedBalanceMinor, -30000);
  assert.equal(noHistory.shortfallMinor, 30000);
  assert.equal(noHistory.runsOutOn, null);

  const runningOut = forecastMonthEnd({
    balanceMinor: 3000,
    transactions: [tx({ amountMinor: 5000, occurredOn: TODAY })],
    bills: [],
    bigCosts: [],
    today: TODAY,
  });
  assert.equal(runningOut.averageDailySpendMinor, 357);
  assert.equal(runningOut.projectedBalanceMinor, -927);
  assert.equal(runningOut.shortfallMinor, 927);
  assert.equal(runningOut.runsOutOn, '2026-12-28');
});

test('affordability helper returns yes, careful and no verdicts', () => {
  const yes = checkAffordability(100000, 10000);
  assert.equal(yes.verdict, 'yes');
  assert.equal(yes.remainingMinor, 90000);
  assert.equal(yes.dailyRemainingMinor, 3000);
  assert.equal(yes.shortByMinor, 0);

  const careful = checkAffordability(100000, 85000);
  assert.equal(careful.verdict, 'careful');
  assert.equal(careful.remainingMinor, 15000);

  const no = checkAffordability(100000, 120000);
  assert.equal(no.verdict, 'no');
  assert.equal(no.remainingMinor, -20000);
  assert.equal(no.shortByMinor, 20000);
  assert.equal(no.dailyRemainingMinor, 0);
});

test('alerts flag price rises and duplicate charges within two days', () => {
  const txs = [
    tx({ merchant: 'Spotify', amountMinor: 2500, occurredOn: '2026-11-12' }),
    tx({ merchant: 'Spotify', amountMinor: 3000, occurredOn: '2026-12-12' }),
    tx({ merchant: 'Lidl', amountMinor: 4860, occurredOn: '2026-11-28' }),
    tx({ merchant: 'LIDL', amountMinor: 4860, occurredOn: '2026-11-29' }),
    tx({ merchant: 'BKK', amountMinor: 3450, occurredOn: '2026-11-01' }),
    tx({ merchant: 'BKK', amountMinor: 3450, occurredOn: '2026-11-07' }),
    tx({
      merchant: 'Deleted',
      amountMinor: 1000,
      occurredOn: '2026-11-28',
      deletedAt: '2026-11-29T00:00:00.000Z',
    }),
  ];
  const detected = detectRecurring(txs, { today: TODAY });
  const alerts = findAlerts(txs, detected);
  const kinds = alerts.map((a) => a.type).sort();
  assert.deepEqual(kinds, ['duplicate-charge', 'price-rise']);

  const price = alerts.find((a) => a.type === 'price-rise');
  assert.equal(price.merchant, 'Spotify');
  assert.equal(price.oldAmountMinor, 2500);
  assert.equal(price.newAmountMinor, 3000);
  assert.equal(price.percentIncrease, 20);

  const dup = alerts.find((a) => a.type === 'duplicate-charge');
  assert.equal(dup.amountMinor, 4860);
  assert.deepEqual(dup.dates, ['2026-11-28', '2026-11-29']);
});

test('period plans compute set-aside, income and remaining', () => {
  const autumn = {
    ...META,
    id: 'period-autumn',
    label: 'Autumn 2026',
    startsOn: '2026-09-01',
    endsOn: '2027-01-31',
    isClosed: false,
  };
  const spring = {
    ...META,
    id: 'period-spring',
    label: 'Spring 2027',
    startsOn: '2027-02-01',
    endsOn: '2027-06-30',
    isClosed: false,
  };
  const past = {
    ...META,
    id: 'period-past',
    label: 'Spring 2026',
    startsOn: '2026-02-01',
    endsOn: '2026-06-30',
    isClosed: true,
  };
  const costs = [
    bigCost({
      periodId: 'period-autumn',
      name: 'Books',
      amountMinor: 38000,
      dueOn: '2026-12-09',
    }),
    bigCost({
      periodId: 'period-autumn',
      name: 'Tuition',
      amountMinor: 240000,
      dueOn: '2026-12-19',
    }),
    bigCost({
      periodId: 'period-autumn',
      name: 'Laptop',
      amountMinor: 180000,
      dueOn: '2027-01-13',
    }),
    bigCost({
      periodId: 'period-autumn',
      name: 'Paid item',
      amountMinor: 10000,
      dueOn: '2026-10-01',
      isPaid: true,
    }),
    bigCost({
      periodId: 'period-spring',
      name: 'Deposit',
      amountMinor: 120000,
      dueOn: '2027-03-29',
    }),
    bigCost({
      periodId: 'period-past',
      name: 'Old',
      amountMinor: 5000,
      dueOn: '2026-03-01',
    }),
  ];
  const plans = computePeriodPlans(
    [autumn, spring, past],
    costs,
    [incomeSource({ amountMinor: 190000 })],
    TODAY,
    'HUF',
  );
  const byId = Object.fromEntries(plans.map((p) => [p.period.id, p]));
  assert.equal(byId['period-autumn'].status, 'current');
  assert.equal(byId['period-autumn'].summary.monthsInPeriod, 5);
  assert.equal(byId['period-autumn'].summary.monthsRemaining, 2);
  assert.equal(byId['period-autumn'].summary.monthlySetAsideMinor, 229000);
  assert.equal(byId['period-autumn'].summary.totalBigCostsMinor, 468000);
  assert.equal(byId['period-autumn'].summary.unpaidBigCostsMinor, 458000);
  assert.equal(byId['period-autumn'].summary.incomeMinor, 950000);
  assert.equal(byId['period-autumn'].summary.remainingMinor, 482000);
  assert.equal(byId['period-spring'].status, 'upcoming');
  assert.equal(byId['period-spring'].summary.monthlySetAsideMinor, 24000);
  assert.equal(byId['period-spring'].summary.incomeMinor, 950000);
  assert.equal(byId['period-spring'].summary.remainingMinor, 830000);
  assert.equal(byId['period-past'].status, 'past');
  assert.equal(byId['period-past'].summary.monthsRemaining, 0);
  assert.equal(byId['period-past'].summary.monthlySetAsideMinor, 0);
});

test('goal progress, milestones and reverse calculator scenarios', () => {
  const g = goal();
  const progress = computeGoalProgress(g);
  assert.equal(progress.percent, 35);
  assert.equal(progress.remainingMinor, 390000);
  assert.equal(progress.achieved, false);
  assert.equal(progress.nextMilestone.percent, 50);
  assert.equal(progress.nextMilestone.amountMinor, 300000);
  assert.equal(progress.nextMilestone.remainingToMinor, 90000);

  const milestones = milestonesFor(g);
  assert.deepEqual(
    milestones.map((m) => [m.percent, m.amountMinor, m.reached]),
    [
      [25, 150000, true],
      [50, 300000, false],
      [75, 450000, false],
      [100, 600000, false],
    ],
  );

  const plan = computeGoalPlan({
    id: g.id,
    targetMinor: 600000,
    savedMinor: 210000,
    targetDate: '2027-11-29',
    today: TODAY,
    currency: 'HUF',
  });
  assert.equal(plan.monthsLeft, 12);
  assert.equal(plan.requiredMonthlyMinor, 32500);
  assert.equal(plan.requiredWeeklyMinor, 7500);
  const scenarios = Object.fromEntries(plan.scenarios.map((s) => [s.key, s]));
  assert.equal(scenarios.current.monthlyMinor, 32500);
  assert.equal(scenarios.current.finishOn, '2027-11-29');
  assert.equal(scenarios.raiseTen.monthlyMinor, 35750);
  assert.equal(scenarios.raiseTen.finishOn, '2027-11-20');
  assert.equal(scenarios.headStart.monthlyMinor, 27500);
  assert.equal(scenarios.headStart.finishOn, '2027-11-29');
  assert.equal(scenarios.delayThree.monthlyMinor, 43334);
  assert.equal(scenarios.delayThree.finishOn, '2027-11-29');

  const achieved = computeGoalPlan({
    targetMinor: 100000,
    savedMinor: 100000,
    targetDate: '2027-01-01',
    today: TODAY,
  });
  assert.equal(achieved.achieved, true);
  assert.equal(achieved.requiredMonthlyMinor, 0);
  assert.ok(achieved.scenarios.every((s) => s.monthlyMinor === 0));

  const pastDue = computeGoalPlan({
    targetMinor: 100000,
    savedMinor: 40000,
    targetDate: '2026-12-20',
    today: TODAY,
  });
  assert.equal(pastDue.monthsLeft, 0);
  assert.equal(pastDue.requiredMonthlyMinor, 60000);
});

test('transaction filtering and totals', () => {
  const txs = [
    tx({
      kind: 'expense',
      categoryKey: 'food',
      amountMinor: 4860,
      merchant: 'Lidl',
      occurredOn: '2026-11-28',
    }),
    tx({
      kind: 'expense',
      categoryKey: 'transport',
      amountMinor: 3450,
      merchant: 'BKK',
      occurredOn: '2026-11-27',
    }),
    tx({
      kind: 'income',
      categoryKey: 'salary',
      amountMinor: 150000,
      merchant: 'Part-time job',
      occurredOn: '2026-11-26',
    }),
    tx({
      kind: 'expense',
      categoryKey: 'food',
      amountMinor: 5000,
      merchant: 'Lidl',
      note: 'weekly shop',
      occurredOn: '2026-12-02',
    }),
    tx({
      kind: 'expense',
      categoryKey: 'food',
      amountMinor: 9999,
      merchant: 'Lidl',
      occurredOn: '2026-12-03',
      deletedAt: '2026-12-04T00:00:00.000Z',
    }),
  ];
  assert.equal(filterTransactions(txs).length, 4);
  assert.equal(filterTransactions(txs, { kind: 'income' }).length, 1);
  assert.equal(filterTransactions(txs, { categoryKey: 'food' }).length, 2);
  assert.equal(
    filterTransactions(txs, { from: '2026-11-27', to: '2026-11-28' }).length,
    2,
  );
  assert.equal(filterTransactions(txs, { query: 'lidl' }).length, 2);
  assert.equal(filterTransactions(txs, { query: 'WEEKLY' }).length, 1);

  const totals = transactionTotals(txs, 'HUF');
  assert.equal(totals.count, 4);
  assert.equal(totals.expensesMinor, 13310);
  assert.equal(totals.incomeMinor, 150000);
  assert.equal(totals.currency, 'HUF');
});
