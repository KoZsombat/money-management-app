import test from 'node:test';
import assert from 'node:assert/strict';

const USER = { id: 'user-1', email: 'user-1@example.test', name: 'User One' };

let guardModule;

async function loadBankSessionGuard() {
  if (guardModule) return guardModule.BankSessionGuard;
  process.env.DATABASE_URL ||= 'postgres://user:pass@127.0.0.1:5432/mm_test';
  process.env.BETTER_AUTH_SECRET ||=
    'bank-session-guard-test-secret-at-least-32-characters';
  process.env.BETTER_AUTH_URL ||= 'http://localhost:3000';
  process.env.WEB_ORIGIN ||= 'http://localhost:5173';
  guardModule = await import('../apps/api/dist/bank/bank-session.guard.js');
  return guardModule.BankSessionGuard;
}

function createFakeAuth(session) {
  return {
    api: {
      getSession: async () => session,
    },
  };
}

function createContext(request) {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  };
}

function assertUnauthorized(err) {
  assert.equal(typeof err.getStatus, 'function');
  assert.equal(err.getStatus(), 401);
  assert.equal(err.getResponse().code, 'auth.invalid_session');
  return true;
}

test('authenticated request resolves true and attaches authUser', async () => {
  const BankSessionGuard = await loadBankSessionGuard();
  const fakeAuth = createFakeAuth({
    user: { ...USER },
    session: {
      id: 'session-1',
      userId: USER.id,
      expiresAt: new Date(Date.now() + 60_000),
    },
  });
  const request = { headers: { cookie: 'x' } };
  const guard = new BankSessionGuard(fakeAuth);

  const result = await guard.canActivate(createContext(request));

  assert.equal(result, true);
  assert.deepEqual(request.authUser, USER);
});

test('missing session rejects with 401 auth.invalid_session', async () => {
  const BankSessionGuard = await loadBankSessionGuard();
  const request = { headers: { cookie: 'x' } };
  const guard = new BankSessionGuard(createFakeAuth(null));

  await assert.rejects(
    guard.canActivate(createContext(request)),
    assertUnauthorized,
  );
});

test('missing auth service rejects with 401 auth.invalid_session', async () => {
  const BankSessionGuard = await loadBankSessionGuard();
  const request = { headers: { cookie: 'x' } };
  const guard = new BankSessionGuard();

  await assert.rejects(
    guard.canActivate(createContext(request)),
    assertUnauthorized,
  );
});
