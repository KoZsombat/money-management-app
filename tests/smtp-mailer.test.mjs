import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVerificationEmail,
  buildPasswordResetEmail,
  createMailer,
} from '../apps/api/dist/mail/mailer.js';

const FROM = 'Trellis <no-reply@money.example.test>';
const TO = 'ada@example.test';
const VERIFY_URL =
  'https://money.example.test/verify-email?token=verify-token-123&email=ada%40example.test';
const RESET_URL =
  'https://money.example.test/reset-password?token=reset-token-456&lang=en';

test('buildVerificationEmail sets exact from, to and subject', () => {
  const message = buildVerificationEmail({
    from: FROM,
    to: TO,
    name: 'Ada Lovelace',
    url: VERIFY_URL,
  });
  assert.equal(message.from, FROM);
  assert.equal(message.to, TO);
  assert.equal(message.subject, 'Verify your Trellis account email');
});

test('buildVerificationEmail text contains plain name and exact url', () => {
  const message = buildVerificationEmail({
    from: FROM,
    to: TO,
    name: 'Ada Lovelace',
    url: VERIFY_URL,
  });
  assert.ok(message.text.includes('Ada Lovelace'));
  assert.ok(message.text.includes(VERIFY_URL));
});

test('buildVerificationEmail html escapes name and encodes query ampersand', () => {
  const message = buildVerificationEmail({
    from: FROM,
    to: TO,
    name: '<script>alert(1)</script>',
    url: VERIFY_URL,
  });
  assert.ok(message.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!message.html.includes('<script>'));
  assert.ok(
    message.html.includes(
      'token=verify-token-123&amp;email=ada%40example.test',
    ),
  );
});

test('buildPasswordResetEmail sets exact from, to and subject', () => {
  const message = buildPasswordResetEmail({
    from: FROM,
    to: TO,
    name: 'Ada Lovelace',
    url: RESET_URL,
  });
  assert.equal(message.from, FROM);
  assert.equal(message.to, TO);
  assert.equal(message.subject, 'Reset your Trellis account password');
});

test('buildPasswordResetEmail text contains plain name and exact token url', () => {
  const message = buildPasswordResetEmail({
    from: FROM,
    to: TO,
    name: 'Ada Lovelace',
    url: RESET_URL,
  });
  assert.ok(message.text.includes('Ada Lovelace'));
  assert.ok(message.text.includes(RESET_URL));
});

test('buildPasswordResetEmail html escapes name and encodes query ampersand', () => {
  const message = buildPasswordResetEmail({
    from: FROM,
    to: TO,
    name: 'Ada <b>Admin</b>',
    url: RESET_URL,
  });
  assert.ok(message.html.includes('Ada &lt;b&gt;Admin&lt;/b&gt;'));
  assert.ok(!message.html.includes('<b>Admin</b>'));
  assert.ok(message.html.includes('token=reset-token-456&amp;lang=en'));
});

test('createMailer sends the verification and reset messages through an injected transport', async () => {
  const config = {
    host: 'smtp.example.test',
    port: 587,
    secure: false,
    user: 'mailer-user',
    password: 'mailer-secret',
    from: FROM,
  };
  const sent = [];
  const transport = {
    async sendMail(message) {
      sent.push(message);
    },
  };
  const mailer = createMailer(config, transport);

  await mailer.sendVerificationEmail({ email: TO, name: 'Ada' }, VERIFY_URL);
  await mailer.sendResetPassword({ email: TO, name: 'Ada' }, RESET_URL);

  assert.equal(sent.length, 2);
  assert.deepEqual(
    sent[0],
    buildVerificationEmail({
      from: FROM,
      to: TO,
      name: 'Ada',
      url: VERIFY_URL,
    }),
  );
  assert.deepEqual(
    sent[1],
    buildPasswordResetEmail({
      from: FROM,
      to: TO,
      name: 'Ada',
      url: RESET_URL,
    }),
  );
  for (const message of sent) {
    assert.deepEqual(Object.keys(message).sort(), [
      'from',
      'html',
      'subject',
      'text',
      'to',
    ]);
    assert.equal(message.from, config.from);
    assert.ok(!JSON.stringify(message).includes(config.password));
  }
});
