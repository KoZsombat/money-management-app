import test from 'node:test';
import assert from 'node:assert/strict';
import {
  languageSchema,
  localUserSettingsSchema,
  userSettingsInputSchema,
} from '../packages/shared/dist/index.js';

test('legacy hu locale normalizes to en', () => {
  assert.equal(languageSchema.parse('hu'), 'en');
  assert.equal(languageSchema.parse('en'), 'en');
});

test('user settings normalize legacy locale while keeping defaults', () => {
  const settings = userSettingsInputSchema.parse({ locale: 'hu' });
  assert.equal(settings.locale, 'en');
  assert.equal(settings.currency, 'HUF');
  assert.equal(settings.timezone, 'Europe/Budapest');
});

test('stored local settings record normalizes legacy locale', () => {
  const record = localUserSettingsSchema.parse({
    id: '11111111-1111-4111-8111-111111111111',
    updatedAt: '2026-12-29T10:00:00.000Z',
    deletedAt: null,
    syncState: 'pending',
    locale: 'hu',
  });
  assert.equal(record.locale, 'en');
  assert.equal(record.currency, 'HUF');
});

test('unsupported locales are rejected', () => {
  assert.throws(() => languageSchema.parse('de'));
});
