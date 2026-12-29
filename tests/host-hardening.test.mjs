import test from 'node:test';
import assert from 'node:assert/strict';
import { environmentSchema } from '../apps/api/dist/config/env.schema.js';

const RANDOM_SECRET =
  'c7e1a9d3f0b64e8a2d5c9f1b7e3a0d6c8f2b4e9a1d7c3f5b0e6a2d8c4f9b1e7a';
const RANDOM_KEY =
  '5a0d9e3c7b1f8a46d2e0c9b5f7a3d1e8c4b6f0a2d9e7c3b1f5a8d4e6c0b2f9a7';
const PLACEHOLDER_SECRET = 'change-me-run-openssl-rand-hex-32';
const LOCAL_DEV_SECRET = `local-dev-secret-${RANDOM_SECRET.slice(0, 40)}`;
const SMTP_REQUIRED = ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM'];

const development = {
  NODE_ENV: 'development',
  PORT: '5240',
  DATABASE_URL: 'postgres://postgres:postgres@localhost:5432/money_management',
  BETTER_AUTH_SECRET: RANDOM_SECRET,
  BACKUP_MASTER_KEY: RANDOM_KEY,
  BETTER_AUTH_URL: 'http://localhost:5240',
  WEB_ORIGINS: 'http://localhost:5240,http://127.0.0.1:5240',
  TRUST_PROXY: '1',
  LOG_LEVEL: 'info',
};

const production = {
  NODE_ENV: 'production',
  PORT: '3000',
  DATABASE_URL: 'postgres://app:strong-db-password@db:5432/money_management',
  BETTER_AUTH_SECRET: RANDOM_SECRET,
  BACKUP_MASTER_KEY: RANDOM_KEY,
  BETTER_AUTH_URL: 'https://money.example.com',
  WEB_ORIGINS: 'https://money.example.com',
  TRUST_PROXY: '1',
  SMTP_HOST: 'smtp.example.com',
  SMTP_PORT: '587',
  SMTP_USER: 'mailer',
  SMTP_PASSWORD: 'secret',
  SMTP_FROM: 'no-reply@money.example.com',
};

function assertAccepted(env) {
  const result = environmentSchema.safeParse(env);
  assert.equal(result.success, true, JSON.stringify(result.error?.issues));
}

function assertRejectedAt(env, path) {
  const result = environmentSchema.safeParse(env);
  assert.equal(result.success, false, `expected rejection at ${path}`);
  const paths = result.error.issues.map((issue) => issue.path.join('.'));
  assert.ok(
    paths.includes(path),
    `expected issue at ${path}, got ${paths.join(', ')}`,
  );
}

test('development baseline parses without SMTP settings', () => {
  assertAccepted(development);
});

test('valid production env parses with public HTTPS origins and SMTP', () => {
  assertAccepted(production);
  assertAccepted({
    ...production,
    WEB_ORIGINS: 'https://money.example.com,https://app.example.com',
  });
});

test('production rejects non-HTTPS or local BETTER_AUTH_URL', () => {
  for (const url of [
    'http://money.example.com',
    'https://localhost:5240',
    'https://127.0.0.1:5240',
    'https://[::1]:5240',
  ]) {
    assertRejectedAt(
      { ...production, BETTER_AUTH_URL: url },
      'BETTER_AUTH_URL',
    );
  }
});

test('production rejects WEB_ORIGINS with http or local origins', () => {
  for (const origins of [
    'https://money.example.com,http://money.example.com',
    'https://money.example.com,https://localhost:5240',
    'https://money.example.com,https://127.0.0.1:5240',
    'https://money.example.com,https://[::1]:5240',
  ]) {
    assertRejectedAt({ ...production, WEB_ORIGINS: origins }, 'WEB_ORIGINS');
  }
});

test('production rejects placeholder secrets', () => {
  for (const placeholder of [PLACEHOLDER_SECRET, LOCAL_DEV_SECRET]) {
    assertRejectedAt(
      { ...production, BETTER_AUTH_SECRET: placeholder },
      'BETTER_AUTH_SECRET',
    );
    assertRejectedAt(
      { ...production, BACKUP_MASTER_KEY: placeholder },
      'BACKUP_MASTER_KEY',
    );
  }
});

test('production rejects the default database password', () => {
  assertRejectedAt(
    {
      ...production,
      DATABASE_URL: 'postgres://postgres:postgres@db:5432/money_management',
    },
    'DATABASE_URL',
  );
});

test('production rejects each missing or empty required SMTP setting', () => {
  for (const key of SMTP_REQUIRED) {
    for (const value of [undefined, '']) {
      assertRejectedAt({ ...production, [key]: value }, key);
    }
  }
});
