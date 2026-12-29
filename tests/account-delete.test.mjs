import test from 'node:test';
import assert from 'node:assert/strict';

const USER = { id: 'user-1', email: 'user-1@example.test', name: 'User One' };
const REQUEST = { headers: {} };
const PASSWORD = 'correct-password';

const INVALID_BODIES = [
  ['missing', undefined],
  ['empty object', {}],
  ['empty password', { password: '' }],
  ['non-string password', { password: 123 }],
];

let controllerModule;

async function loadUserController() {
  if (controllerModule) return controllerModule.UserController;
  process.env.DATABASE_URL ||= 'postgres://user:pass@127.0.0.1:5432/mm_test';
  process.env.BETTER_AUTH_SECRET ||=
    'account-delete-test-secret-at-least-32-characters';
  process.env.BETTER_AUTH_URL ||= 'http://localhost:3000';
  process.env.WEB_ORIGIN ||= 'http://localhost:5173';
  controllerModule = await import('../apps/api/dist/user/user.controller.js');
  return controllerModule.UserController;
}

function createFakeUserService() {
  const calls = [];
  return {
    calls,
    remove: async (userId) => {
      calls.push({ method: 'remove', userId });
      return true;
    },
  };
}

function createFakeAuth({ result = { status: true }, error } = {}) {
  const calls = [];
  return {
    calls,
    api: {
      verifyPassword: async (input) => {
        calls.push({
          method: 'verifyPassword',
          body: input.body,
          headers: input.headers,
        });
        if (error !== undefined) throw error;
        return result;
      },
    },
  };
}

async function expectHttpError(promiseFactory, status, code, fieldError) {
  await assert.rejects(promiseFactory, (error) => {
    assert.equal(typeof error.getStatus, 'function');
    assert.equal(error.getStatus(), status);
    const response = error.getResponse();
    assert.equal(response.code, code);
    if (fieldError !== undefined) {
      assert.equal(typeof response.fieldErrors?.[fieldError], 'string');
    }
    return true;
  });
}

for (const [label, body] of INVALID_BODIES) {
  test(`account deletion with ${label} body is 400 and neither verifies nor deletes`, async () => {
    const UserController = await loadUserController();
    const userService = createFakeUserService();
    const auth = createFakeAuth();
    const controller = new UserController(userService, auth);

    await expectHttpError(
      () => controller.remove(USER, body, REQUEST),
      400,
      'auth.invalid_request',
      'password',
    );
    assert.deepEqual(auth.calls, []);
    assert.deepEqual(userService.calls, []);
  });
}

test('account deletion with a wrong password is 401 and deletes nothing', async () => {
  const UserController = await loadUserController();
  const userService = createFakeUserService();
  const auth = createFakeAuth({
    error: { statusCode: 400, body: { code: 'INVALID_PASSWORD' } },
  });
  const controller = new UserController(userService, auth);

  await expectHttpError(
    () => controller.remove(USER, { password: 'wrong-password' }, REQUEST),
    401,
    'auth.invalid_credentials',
  );
  assert.equal(auth.calls.length, 1);
  assert.equal(auth.calls[0].body.password, 'wrong-password');
  assert.deepEqual(userService.calls, []);
});

test('account deletion when password verification throws is 401 and deletes nothing', async () => {
  const UserController = await loadUserController();
  const userService = createFakeUserService();
  const auth = createFakeAuth({ error: new Error('verification unavailable') });
  const controller = new UserController(userService, auth);

  await expectHttpError(
    () => controller.remove(USER, { password: PASSWORD }, REQUEST),
    401,
    'auth.invalid_credentials',
  );
  assert.deepEqual(userService.calls, []);
});

test('account deletion when verification does not report success is 401 and deletes nothing', async () => {
  const UserController = await loadUserController();
  const userService = createFakeUserService();
  const auth = createFakeAuth({ result: { status: false } });
  const controller = new UserController(userService, auth);

  await expectHttpError(
    () => controller.remove(USER, { password: PASSWORD }, REQUEST),
    401,
    'auth.invalid_credentials',
  );
  assert.deepEqual(userService.calls, []);
});

test('account deletion with the correct password verifies once and deletes the signed-in user', async () => {
  const UserController = await loadUserController();
  const userService = createFakeUserService();
  const auth = createFakeAuth({ result: { status: true } });
  const controller = new UserController(userService, auth);

  await controller.remove(USER, { password: PASSWORD }, REQUEST);

  assert.equal(auth.calls.length, 1);
  assert.deepEqual(auth.calls[0].body, { password: PASSWORD });
  assert.equal(typeof auth.calls[0].headers, 'object');
  assert.notEqual(auth.calls[0].headers, null);
  assert.deepEqual(userService.calls, [{ method: 'remove', userId: USER.id }]);
});
