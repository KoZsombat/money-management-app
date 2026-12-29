import test from 'node:test';
import assert from 'node:assert/strict';

const USER = { id: 'user-1', email: 'user-1@example.test', name: 'User One' };

let controllerModule;

async function loadBankController() {
  if (controllerModule) return controllerModule.BankController;
  process.env.DATABASE_URL ||= 'postgres://user:pass@127.0.0.1:5432/mm_test';
  process.env.BETTER_AUTH_SECRET ||=
    'bank-ownership-test-secret-at-least-32-characters';
  process.env.BETTER_AUTH_URL ||= 'http://localhost:3000';
  process.env.WEB_ORIGIN ||= 'http://localhost:5173';
  controllerModule = await import('../apps/api/dist/bank/bank.controller.js');
  return controllerModule.BankController;
}

function allowedRedirectUrl() {
  return new URL('/bank/callback', process.env.WEB_ORIGIN).toString();
}

function createFakeProvider({ configured = true } = {}) {
  const calls = [];
  return {
    calls,
    isConfigured: () => configured,
    getStatus: () => ({
      configured,
      provider: configured ? 'gocardless' : null,
    }),
    getInstitutions: async () => [],
    createRequisition: async (input) => {
      calls.push({ method: 'createRequisition', input });
      return { id: 'req-1', link: 'https://ob.example/link', status: 'CR' };
    },
    sync: async (id) => {
      calls.push({ method: 'sync', id });
      return { accounts: [], transactions: [] };
    },
  };
}

function createFakeStore({ owns = true } = {}) {
  const calls = [];
  return {
    calls,
    record: async (userId, requisitionId, institutionId) => {
      calls.push({ method: 'record', userId, requisitionId, institutionId });
    },
    owns: async (userId, requisitionId) => {
      calls.push({ method: 'owns', userId, requisitionId });
      return owns;
    },
  };
}

async function expectHttpError(promiseFactory, status, code) {
  await assert.rejects(promiseFactory, (error) => {
    assert.equal(typeof error.getStatus, 'function');
    assert.equal(error.getStatus(), status);
    assert.equal(error.getResponse().code, code);
    return true;
  });
}

test('create records ownership for the signed-in user and returns the requisition', async () => {
  const BankController = await loadBankController();
  const provider = createFakeProvider();
  const store = createFakeStore();
  const controller = new BankController(provider, store);

  const requisition = await controller.createRequisition(USER, {
    institutionId: 'inst-1',
    redirectUrl: allowedRedirectUrl(),
  });

  assert.deepEqual(requisition, {
    id: 'req-1',
    link: 'https://ob.example/link',
    status: 'CR',
  });
  assert.deepEqual(provider.calls, [
    {
      method: 'createRequisition',
      input: { institutionId: 'inst-1', redirectUrl: allowedRedirectUrl() },
    },
  ]);
  assert.deepEqual(store.calls, [
    {
      method: 'record',
      userId: USER.id,
      requisitionId: 'req-1',
      institutionId: 'inst-1',
    },
  ]);
});

test('sync of an owned requisition calls the provider and returns its result', async () => {
  const BankController = await loadBankController();
  const provider = createFakeProvider();
  const store = createFakeStore({ owns: true });
  const controller = new BankController(provider, store);

  const result = await controller.sync(USER, 'req-1');

  assert.deepEqual(result, { accounts: [], transactions: [] });
  assert.deepEqual(store.calls, [
    { method: 'owns', userId: USER.id, requisitionId: 'req-1' },
  ]);
  assert.deepEqual(provider.calls, [{ method: 'sync', id: 'req-1' }]);
});

test('sync of an unknown or foreign requisition is 404 and never reaches the provider', async () => {
  const BankController = await loadBankController();
  const provider = createFakeProvider();
  const store = createFakeStore({ owns: false });
  const controller = new BankController(provider, store);

  await expectHttpError(
    () => controller.sync(USER, 'req-foreign'),
    404,
    'bank.requisition_not_found',
  );
  assert.deepEqual(store.calls, [
    { method: 'owns', userId: USER.id, requisitionId: 'req-foreign' },
  ]);
  assert.deepEqual(provider.calls, []);
});

test('unconfigured bank still rejects sync with 503 before ownership or provider', async () => {
  const BankController = await loadBankController();
  const provider = createFakeProvider({ configured: false });
  const store = createFakeStore({ owns: false });
  const controller = new BankController(provider, store);

  await expectHttpError(
    () => controller.sync(USER, 'req-1'),
    503,
    'bank.not_configured',
  );
  assert.deepEqual(store.calls, []);
  assert.deepEqual(provider.calls, []);
});
