import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  BankNotConfiguredError,
  BankNotReadyError,
  BankProviderError,
  GoCardlessProvider,
} from '../apps/api/dist/bank/gocardless.js';
import { fnv1a } from '../packages/shared/dist/index.js';

function json(res, status, body) {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
}

async function startFakeGoCardless(t, handler) {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const raw = Buffer.concat(chunks).toString('utf8');
    let body = null;
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch {
        body = raw;
      }
    }
    const entry = {
      method: req.method,
      url: req.url,
      headers: req.headers,
      body,
      raw,
    };
    requests.push(entry);
    try {
      await handler(entry, res);
    } catch (error) {
      if (!res.headersSent) {
        json(res, 500, {
          detail: error instanceof Error ? error.message : String(error),
        });
      } else {
        res.end();
      }
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return { baseUrl: `http://127.0.0.1:${port}/api/v2`, requests };
}

function tokenHandler(overrides = {}) {
  return (req, res) => {
    if (req.method === 'POST' && req.url === '/api/v2/token/new/') {
      json(
        res,
        200,
        overrides.newToken ?? {
          access: 'access-token',
          refresh: 'refresh-token',
          access_expires: 3600,
        },
      );
      return true;
    }
    return false;
  };
}

test('caches token and maps institutions sorted with null bic/logo', async (t) => {
  const fake = await startFakeGoCardless(t, (req, res) => {
    if (tokenHandler()(req, res)) return;
    if (
      req.method === 'GET' &&
      req.url === '/api/v2/institutions/?country=HU'
    ) {
      if (req.headers.authorization !== 'Bearer access-token') {
        json(res, 401, { detail: 'unauthorized' });
        return;
      }
      json(res, 200, [
        {
          id: 'z-bank',
          name: 'Zeta Bank',
          bic: 'ZTBAHUHXXX',
          logo: 'https://cdn.example/zeta.png',
          countries: ['HU'],
        },
        { id: 'a-bank', name: 'Alpha Bank', bic: null, logo: null },
        { id: 'm-bank', name: 'Mid Bank' },
      ]);
      return;
    }
    json(res, 404, { detail: 'not found' });
  });

  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });

  const first = await provider.getInstitutions('hu');
  const second = await provider.getInstitutions('HU');

  const expected = [
    { id: 'a-bank', name: 'Alpha Bank', bic: null, logo: null },
    { id: 'm-bank', name: 'Mid Bank', bic: null, logo: null },
    {
      id: 'z-bank',
      name: 'Zeta Bank',
      bic: 'ZTBAHUHXXX',
      logo: 'https://cdn.example/zeta.png',
    },
  ];
  assert.deepEqual(first, expected);
  assert.deepEqual(second, expected);

  const tokenRequests = fake.requests.filter(
    (request) => request.url === '/api/v2/token/new/',
  );
  assert.equal(tokenRequests.length, 1);
  assert.deepEqual(tokenRequests[0].body, {
    secret_id: 'secret-id',
    secret_key: 'secret-key',
  });

  const institutionRequests = fake.requests.filter((request) =>
    request.url.startsWith('/api/v2/institutions/'),
  );
  assert.equal(institutionRequests.length, 2);
  for (const request of institutionRequests) {
    assert.equal(request.headers.authorization, 'Bearer access-token');
  }
});

test('creates a requisition with institution_id, redirect and EN language', async (t) => {
  const fake = await startFakeGoCardless(t, (req, res) => {
    if (tokenHandler()(req, res)) return;
    if (req.method === 'POST' && req.url === '/api/v2/requisitions/') {
      json(res, 200, {
        id: 'req-1',
        link: 'https://ob.gocardless.com/requisition/req-1',
        status: 'CR',
      });
      return;
    }
    json(res, 404, { detail: 'not found' });
  });

  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });

  const result = await provider.createRequisition({
    institutionId: 'inst-1',
    redirectUrl: 'https://app.example/bank/callback',
    reference: 'ref-42',
  });

  assert.deepEqual(result, {
    id: 'req-1',
    link: 'https://ob.gocardless.com/requisition/req-1',
    status: 'CR',
  });

  const createRequest = fake.requests.find(
    (request) =>
      request.method === 'POST' && request.url === '/api/v2/requisitions/',
  );
  assert.ok(createRequest);
  assert.equal(createRequest.headers.authorization, 'Bearer access-token');
  assert.equal(createRequest.body.institution_id, 'inst-1');
  assert.equal(
    createRequest.body.redirect,
    'https://app.example/bank/callback',
  );
  assert.equal(createRequest.body.reference, 'ref-42');
  assert.equal(createRequest.body.user_language, 'EN');
});

test('sync maps accounts, preferred balances and booked transactions', async (t) => {
  const eurBooked = [
    {
      transactionId: 'tx-1',
      bookingDate: '2026-12-18',
      transactionAmount: { amount: '-4.50', currency: 'EUR' },
      creditorName: 'Lidl',
      remittanceInformationUnstructured: 'Lidl store\nCard payment',
    },
    {
      internalTransactionId: 'internal-2',
      valueDate: '2026-12-19',
      transactionAmount: { amount: '10.00', currency: 'EUR' },
      debtorName: '  Employer Ltd  ',
      remittanceInformationUnstructured: 'Salary December',
    },
    {
      transactionId: '',
      bookingDate: '2026-12-20',
      transactionAmount: { amount: '3.00', currency: 'EUR' },
      remittanceInformationUnstructured: 'Coffee kiosk\nSecond line',
    },
    {
      transactionId: 'bad-date',
      bookingDate: '20/12/2026',
      transactionAmount: { amount: '-1.00', currency: 'EUR' },
    },
    {
      transactionId: 'bad-amount',
      bookingDate: '2026-12-20',
      transactionAmount: { amount: 'oops', currency: 'EUR' },
    },
    {
      transactionId: 'bad-currency',
      bookingDate: '2026-12-20',
      transactionAmount: { amount: '5.00', currency: 'GBP' },
    },
    {
      transactionId: 'missing-amount',
      bookingDate: '2026-12-20',
    },
  ];

  const fake = await startFakeGoCardless(t, (req, res) => {
    if (tokenHandler()(req, res)) return;
    const routes = new Map([
      [
        'GET /api/v2/requisitions/req-1/',
        {
          id: 'req-1',
          status: 'LN',
          accounts: ['acc-eur', 'acc-huf'],
        },
      ],
      [
        'GET /api/v2/accounts/acc-eur/',
        {
          id: 'acc-eur',
          name: 'Main EUR',
          owner_name: 'Student',
          iban: 'DE89370400440532013000',
          currency: 'EUR',
        },
      ],
      [
        'GET /api/v2/accounts/acc-eur/balances/',
        {
          balances: [
            {
              balanceAmount: { amount: '99.99', currency: 'EUR' },
              balanceType: 'closingBooked',
            },
            {
              balanceAmount: { amount: '12.34', currency: 'EUR' },
              balanceType: 'interimAvailable',
            },
            {
              balanceAmount: { amount: '50.00', currency: 'EUR' },
              balanceType: 'interimBooked',
            },
          ],
        },
      ],
      [
        'GET /api/v2/accounts/acc-eur/transactions/',
        {
          transactions: {
            booked: eurBooked,
            pending: [
              {
                transactionId: 'pending-1',
                valueDate: '2026-12-21',
                transactionAmount: { amount: '-1.00', currency: 'EUR' },
              },
            ],
          },
        },
      ],
      [
        'GET /api/v2/accounts/acc-huf/balances/',
        {
          balances: [
            {
              balanceAmount: { amount: '4200.00', currency: 'HUF' },
              balanceType: 'expected',
            },
          ],
        },
      ],
      [
        'GET /api/v2/accounts/acc-huf/transactions/',
        {
          transactions: {
            booked: [
              {
                transactionId: 'huf-1',
                bookingDate: '2026-12-17',
                transactionAmount: { amount: '-1500.00', currency: 'HUF' },
                debtorName: 'Shop',
              },
            ],
          },
        },
      ],
    ]);
    const key = `${req.method} ${req.url}`;
    if (routes.has(key)) {
      json(res, 200, routes.get(key));
      return;
    }
    // Account metadata is optional; make it unavailable for the HUF account.
    if (key === 'GET /api/v2/accounts/acc-huf/') {
      json(res, 404, { detail: 'metadata unavailable' });
      return;
    }
    json(res, 404, { detail: 'not found' });
  });

  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });

  const result = await provider.sync('req-1');

  assert.deepEqual(result.accounts, [
    {
      id: 'acc-eur',
      name: 'Main EUR',
      iban: 'DE89370400440532013000',
      currency: 'EUR',
      balanceMinor: 1234,
    },
    {
      id: 'acc-huf',
      name: null,
      iban: null,
      currency: 'HUF',
      balanceMinor: 4200,
    },
  ]);

  assert.equal(result.transactions.length, 4);
  const [tx1, tx2, tx3, txHuf] = result.transactions;

  assert.deepEqual(tx1, {
    externalId: 'tx-1',
    occurredOn: '2026-12-18',
    amountMinor: 450,
    currency: 'EUR',
    kind: 'expense',
    merchant: 'Lidl',
    note: 'Lidl store\nCard payment',
    importHash: `bank:${fnv1a('tx-1|2026-12-18|450|EUR')}`,
  });

  assert.deepEqual(tx2, {
    externalId: 'internal-2',
    occurredOn: '2026-12-19',
    amountMinor: 1000,
    currency: 'EUR',
    kind: 'income',
    merchant: 'Employer Ltd',
    note: 'Salary December',
    importHash: `bank:${fnv1a('internal-2|2026-12-19|1000|EUR')}`,
  });

  assert.ok(tx3.externalId.startsWith('fallback:acc-eur:'));
  assert.equal(tx3.occurredOn, '2026-12-20');
  assert.equal(tx3.amountMinor, 300);
  assert.equal(tx3.currency, 'EUR');
  assert.equal(tx3.kind, 'income');
  assert.equal(tx3.merchant, 'Coffee kiosk');
  assert.equal(tx3.note, 'Coffee kiosk\nSecond line');
  assert.equal(
    tx3.importHash,
    `bank:${fnv1a(`${tx3.externalId}|2026-12-20|300|EUR`)}`,
  );

  assert.deepEqual(txHuf, {
    externalId: 'huf-1',
    occurredOn: '2026-12-17',
    amountMinor: 1500,
    currency: 'HUF',
    kind: 'expense',
    merchant: 'Shop',
    note: null,
    importHash: `bank:${fnv1a('huf-1|2026-12-17|1500|HUF')}`,
  });

  // Deterministic output across repeated syncs (token stays cached).
  const again = await provider.sync('req-1');
  assert.deepEqual(again, result);
  assert.equal(
    fake.requests.filter((request) => request.url === '/api/v2/token/new/')
      .length,
    1,
  );
});

test('sync throws bank.not_ready when requisition is not linked', async (t) => {
  const fake = await startFakeGoCardless(t, (req, res) => {
    if (tokenHandler()(req, res)) return;
    if (req.method === 'GET' && req.url === '/api/v2/requisitions/req-new/') {
      json(res, 200, { id: 'req-new', status: 'CR', accounts: [] });
      return;
    }
    json(res, 404, { detail: 'not found' });
  });

  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });

  await assert.rejects(
    () => provider.sync('req-new'),
    (error) => {
      assert.ok(error instanceof BankNotReadyError);
      assert.equal(error.code, 'bank.not_ready');
      return true;
    },
  );
  assert.equal(
    fake.requests.filter((request) =>
      request.url.startsWith('/api/v2/accounts/'),
    ).length,
    0,
  );
});

test('refreshes the access token when cached token is near expiry', async (t) => {
  const fake = await startFakeGoCardless(t, (req, res) => {
    if (req.method === 'POST' && req.url === '/api/v2/token/new/') {
      json(res, 200, {
        access: 'access-old',
        refresh: 'refresh-1',
        access_expires: 0,
      });
      return;
    }
    if (req.method === 'POST' && req.url === '/api/v2/token/refresh/') {
      json(res, 200, {
        access: 'access-new',
        refresh: 'refresh-2',
        access_expires: 3600,
      });
      return;
    }
    if (
      req.method === 'GET' &&
      req.url === '/api/v2/institutions/?country=HU'
    ) {
      json(res, 200, []);
      return;
    }
    json(res, 404, { detail: 'not found' });
  });

  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });

  await provider.getInstitutions('HU');
  await provider.getInstitutions('HU');

  assert.equal(
    fake.requests.filter((request) => request.url === '/api/v2/token/new/')
      .length,
    1,
  );
  const refreshRequest = fake.requests.find(
    (request) => request.url === '/api/v2/token/refresh/',
  );
  assert.ok(refreshRequest);
  assert.deepEqual(refreshRequest.body, { refresh: 'refresh-1' });

  const institutionRequests = fake.requests.filter(
    (request) => request.url === '/api/v2/institutions/?country=HU',
  );
  assert.deepEqual(
    institutionRequests.map((request) => request.headers.authorization),
    ['Bearer access-old', 'Bearer access-new'],
  );
});

test('401 triggers refresh and a single retry', async (t) => {
  const fake = await startFakeGoCardless(t, (req, res) => {
    if (req.method === 'POST' && req.url === '/api/v2/token/new/') {
      json(res, 200, {
        access: 'stale-token',
        refresh: 'refresh-401',
        access_expires: 3600,
      });
      return;
    }
    if (req.method === 'POST' && req.url === '/api/v2/token/refresh/') {
      if (req.body?.refresh !== 'refresh-401') {
        json(res, 400, { detail: 'invalid refresh token' });
        return;
      }
      json(res, 200, {
        access: 'renewed-token',
        access_expires: 3600,
      });
      return;
    }
    if (
      req.method === 'GET' &&
      req.url === '/api/v2/institutions/?country=HU'
    ) {
      if (req.headers.authorization !== 'Bearer renewed-token') {
        json(res, 401, { detail: 'unauthorized' });
        return;
      }
      json(res, 200, [{ id: 'b', name: 'Beta', bic: 'BICHUHB', logo: null }]);
      return;
    }
    json(res, 404, { detail: 'not found' });
  });

  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });

  const list = await provider.getInstitutions('HU');
  assert.deepEqual(list, [
    { id: 'b', name: 'Beta', bic: 'BICHUHB', logo: null },
  ]);
  assert.deepEqual(
    fake.requests.map((request) => `${request.method} ${request.url}`),
    [
      'POST /api/v2/token/new/',
      'GET /api/v2/institutions/?country=HU',
      'POST /api/v2/token/refresh/',
      'GET /api/v2/institutions/?country=HU',
    ],
  );
});

test('is configured only when both credentials are non-empty', async () => {
  for (const config of [
    {},
    { secretId: 'secret-id' },
    { secretKey: 'secret-key' },
    { secretId: '', secretKey: 'secret-key' },
    { secretId: 'secret-id', secretKey: '   ' },
  ]) {
    const provider = new GoCardlessProvider(config);
    assert.equal(provider.isConfigured(), false);
    assert.deepEqual(provider.getStatus(), {
      configured: false,
      provider: null,
    });
  }

  const configured = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
  });
  assert.equal(configured.isConfigured(), true);
  assert.deepEqual(configured.getStatus(), {
    configured: true,
    provider: 'gocardless',
  });

  const unconfigured = new GoCardlessProvider({ secretId: '', secretKey: 'k' });
  await assert.rejects(
    () => unconfigured.getInstitutions('HU'),
    (error) => {
      assert.ok(error instanceof BankNotConfiguredError);
      assert.equal(error.code, 'bank.not_configured');
      return true;
    },
  );
});

test('HTTP failures surface as BankProviderError', async (t) => {
  const fake = await startFakeGoCardless(t, (req, res) => {
    json(res, 500, { detail: 'provider down' });
  });
  const provider = new GoCardlessProvider({
    secretId: 'secret-id',
    secretKey: 'secret-key',
    baseUrl: fake.baseUrl,
  });
  await assert.rejects(
    () => provider.getInstitutions('HU'),
    (error) => {
      assert.ok(error instanceof BankProviderError);
      assert.equal(error.code, 'bank.provider_error');
      assert.equal(error.status, 500);
      return true;
    },
  );
});

const USER = { id: 'user-1', email: 'user-1@example.test', name: 'User One' };

let controllerModules;

async function loadControllerModules() {
  if (controllerModules) return controllerModules;
  process.env.DATABASE_URL ||= 'postgres://user:pass@127.0.0.1:5432/mm_test';
  process.env.BETTER_AUTH_SECRET ||=
    'bank-adapter-test-secret-at-least-32-characters';
  process.env.BETTER_AUTH_URL ||= 'http://localhost:3000';
  process.env.WEB_ORIGIN ||= 'http://localhost:5173';
  const controller = await import('../apps/api/dist/bank/bank.controller.js');
  const guard = await import('../apps/api/dist/bank/bank-session.guard.js');
  controllerModules = {
    BankController: controller.BankController,
    BankSessionGuard: guard.BankSessionGuard,
    requireBankSession: guard.requireBankSession,
  };
  return controllerModules;
}

function createControllerFixture(BankController, options = {}) {
  const calls = [];
  const configured = options.configured ?? true;
  const provider = {
    isConfigured: () => configured,
    getStatus: () => ({
      configured,
      provider: configured ? 'gocardless' : null,
    }),
    getInstitutions: async (country) => {
      calls.push({ method: 'getInstitutions', country });
      if (options.getInstitutions) return options.getInstitutions(country);
      return [{ id: 'inst-1', name: 'Test Bank', bic: null, logo: null }];
    },
    createRequisition: async (input) => {
      calls.push({ method: 'createRequisition', input });
      if (options.createRequisition) return options.createRequisition(input);
      return { id: 'req-1', link: 'https://ob.example/link', status: null };
    },
    sync: async (id) => {
      calls.push({ method: 'sync', id });
      if (options.sync) return options.sync(id);
      return { accounts: [], transactions: [] };
    },
  };
  const store = {
    record: async () => {},
    owns: async () => true,
  };
  return { controller: new BankController(provider, store), calls };
}

async function expectHttpError(promiseFactory, status, code, checkBody) {
  await assert.rejects(promiseFactory, (error) => {
    assert.equal(typeof error.getStatus, 'function');
    assert.equal(error.getStatus(), status);
    const response = error.getResponse();
    assert.equal(response.code, code);
    if (checkBody) checkBody(response);
    return true;
  });
}

test('controller maps status, validation and provider errors', async () => {
  const { BankController, BankSessionGuard, requireBankSession } =
    await loadControllerModules();

  const unconfigured = createControllerFixture(BankController, {
    configured: false,
  });
  assert.deepEqual(unconfigured.controller.status(), {
    configured: false,
    provider: null,
  });
  await expectHttpError(
    () => unconfigured.controller.institutions('HU'),
    503,
    'bank.not_configured',
  );
  await expectHttpError(
    () =>
      unconfigured.controller.createRequisition(USER, {
        institutionId: 'inst-1',
        redirectUrl: 'https://app.example/cb',
      }),
    503,
    'bank.not_configured',
  );
  await expectHttpError(
    () => unconfigured.controller.sync(USER, 'req-1'),
    503,
    'bank.not_configured',
  );

  const configured = createControllerFixture(BankController);
  assert.deepEqual(configured.controller.status(), {
    configured: true,
    provider: 'gocardless',
  });

  const institutions = await configured.controller.institutions('hu');
  assert.deepEqual(institutions, [
    { id: 'inst-1', name: 'Test Bank', bic: null, logo: null },
  ]);
  assert.equal(configured.calls.at(-1).country, 'HU');

  const defaulted = await configured.controller.institutions(undefined);
  assert.deepEqual(defaulted, institutions);
  assert.equal(configured.calls.at(-1).country, 'HU');

  await expectHttpError(
    () => configured.controller.institutions('HUNGARY'),
    400,
    'bank.invalid_country',
  );

  const allowedOrigin = process.env.WEB_ORIGIN ?? 'http://localhost:5173';
  const redirectUrl = new URL('/bank/callback', allowedOrigin).toString();
  const requisition = await configured.controller.createRequisition(USER, {
    institutionId: 'inst-1',
    redirectUrl,
    extra: 'stripped',
  });
  assert.deepEqual(requisition, {
    id: 'req-1',
    link: 'https://ob.example/link',
    status: null,
  });
  const createCall = configured.calls.find(
    (call) => call.method === 'createRequisition',
  );
  assert.deepEqual(createCall.input, {
    institutionId: 'inst-1',
    redirectUrl,
  });

  await expectHttpError(
    () =>
      configured.controller.createRequisition(USER, {
        institutionId: 'inst-1',
        redirectUrl: 'https://attacker.example/bank/callback',
      }),
    400,
    'bank.invalid_redirect',
  );

  await expectHttpError(
    () =>
      configured.controller.createRequisition(USER, {
        institutionId: '',
        redirectUrl: 'not-a-url',
      }),
    400,
    'bank.invalid_request',
    (response) => {
      assert.ok(response.fieldErrors.institutionId);
      assert.ok(response.fieldErrors.redirectUrl);
    },
  );

  const notReady = createControllerFixture(BankController, {
    sync: () => {
      throw new BankNotReadyError('req-1', 'CR');
    },
  });
  await expectHttpError(
    () => notReady.controller.sync(USER, 'req-1'),
    409,
    'bank.not_ready',
  );

  const providerError = createControllerFixture(BankController, {
    getInstitutions: () => {
      throw new BankProviderError('provider down', 503);
    },
  });
  await expectHttpError(
    () => providerError.controller.institutions('HU'),
    502,
    'bank.provider_error',
  );

  const syncError = createControllerFixture(BankController, {
    sync: () => Promise.reject(new BankProviderError('boom')),
  });
  await expectHttpError(
    () => syncError.controller.sync(USER, 'req-1'),
    502,
    'bank.provider_error',
  );

  const okSync = await configured.controller.sync(USER, 'req-1');
  assert.deepEqual(okSync, { accounts: [], transactions: [] });

  await expectHttpError(
    () => requireBankSession({ headers: {} }),
    401,
    'auth.invalid_session',
  );

  const guard = new BankSessionGuard();
  await expectHttpError(
    () =>
      guard.canActivate({
        switchToHttp: () => ({
          getRequest: () => ({ headers: {} }),
        }),
      }),
    401,
    'auth.invalid_session',
  );
});
