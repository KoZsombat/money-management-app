import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  DecryptionFailedError,
  deriveMasterKey,
  open,
  payloadAad,
  seal,
  wrapAad,
} from '../apps/api/dist/crypto/envelope.js';
import {
  readEncryptedSnapshot,
  snapshotFilePath,
  writeEncryptedSnapshot,
} from '../apps/api/dist/backup/backup-files.js';

const KEY = Buffer.alloc(32, 0x11);
const OTHER_KEY = Buffer.alloc(32, 0x22);
const PLAINTEXT = 'secret ledger line: rent 1450.00 EUR';
const MARKER = 'PLAINTEXT-MARKER-7f3a9c';
const PAYLOAD_AAD = 'mm:backup:user-1:3';
const USER = 'user-1';
const OTHER_USER = 'user-2';
const VERSION = 3;
const STAMP = '20261229T120000Z';
const USER_DIR_HASH_USER_1 =
  'c6c289e49e9c05b2145860387b73bcb18df43fb09a1e4a4a9713c76c88bb541b';
const USER_DIR_HASH_USER_2 =
  'd92b69cfb82cecab45c753f56002b2c0e6d01f132fe39f2c878858dc9528e10b';
const SNAPSHOT = {
  schemaVersion: 1,
  accounts: [{ id: 'acc-1', name: MARKER, balance: '1234.50' }],
  transactions: [{ id: 'tx-1', accountId: 'acc-1', amount: '-1450.00' }],
};

async function makeRoot(t) {
  const root = await mkdtemp(join(tmpdir(), 'backup-crypto-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  return root;
}

function flipFirstChar(part) {
  return (part[0] === 'A' ? 'B' : 'A') + part.slice(1);
}

test('seal emits a v1 envelope of four base64url parts without plaintext', () => {
  const envelope = seal(KEY, PLAINTEXT, PAYLOAD_AAD);
  const parts = envelope.split('.');

  assert.equal(parts.length, 4);
  assert.equal(parts[0], 'v1');
  for (const part of parts.slice(1)) {
    assert.match(part, /^[A-Za-z0-9_-]+$/);
    assert.equal(
      Buffer.from(part, 'base64url').includes(Buffer.from(PLAINTEXT)),
      false,
    );
  }
  assert.equal(envelope.includes(PLAINTEXT), false);
});

test('seal uses fresh randomness for each call', () => {
  assert.notEqual(
    seal(KEY, PLAINTEXT, PAYLOAD_AAD),
    seal(KEY, PLAINTEXT, PAYLOAD_AAD),
  );
});

test('open round-trips the sealed plaintext', () => {
  const envelope = seal(KEY, PLAINTEXT, PAYLOAD_AAD);

  assert.equal(open(KEY, envelope, PAYLOAD_AAD).toString('utf8'), PLAINTEXT);
});

test('open rejects a wrong key with DecryptionFailedError', () => {
  const envelope = seal(KEY, PLAINTEXT, PAYLOAD_AAD);

  assert.throws(
    () => open(OTHER_KEY, envelope, PAYLOAD_AAD),
    DecryptionFailedError,
  );
});

test('open rejects empty and wrong-length keys with DecryptionFailedError', () => {
  const envelope = seal(KEY, PLAINTEXT, PAYLOAD_AAD);

  assert.throws(
    () => open(Buffer.alloc(0), envelope, PAYLOAD_AAD),
    DecryptionFailedError,
  );
  assert.throws(
    () => open(Buffer.alloc(16, 0x11), envelope, PAYLOAD_AAD),
    DecryptionFailedError,
  );
});

test('open rejects a different user id in AAD with DecryptionFailedError', () => {
  const envelope = seal(KEY, PLAINTEXT, PAYLOAD_AAD);

  assert.throws(
    () => open(KEY, envelope, 'mm:backup:user-2:3'),
    DecryptionFailedError,
  );
});

test('open rejects a different version in AAD with DecryptionFailedError', () => {
  const envelope = seal(KEY, PLAINTEXT, PAYLOAD_AAD);

  assert.throws(
    () => open(KEY, envelope, 'mm:backup:user-1:4'),
    DecryptionFailedError,
  );
});

test('open rejects malformed envelopes with DecryptionFailedError', () => {
  const valid = seal(KEY, PLAINTEXT, PAYLOAD_AAD);
  const parts = valid.split('.');
  const malformed = [
    '',
    'garbage',
    'v1',
    `v1.${parts[1]}.${parts[2]}`,
    `${valid}.extra`,
    'v1.!!!.!!!.!!!',
  ];

  for (const envelope of malformed) {
    assert.throws(
      () => open(KEY, envelope, PAYLOAD_AAD),
      DecryptionFailedError,
      `envelope ${JSON.stringify(envelope)} should be rejected`,
    );
  }
});

test('open rejects tampered envelope parts with DecryptionFailedError', () => {
  const parts = seal(KEY, PLAINTEXT, PAYLOAD_AAD).split('.');

  for (const index of [1, 2, 3]) {
    const tampered = parts.map((part, i) =>
      i === index ? flipFirstChar(part) : part,
    );
    assert.throws(
      () => open(KEY, tampered.join('.'), PAYLOAD_AAD),
      DecryptionFailedError,
      `tampered part ${index} should be rejected`,
    );
  }
});

test('deriveMasterKey returns the SHA-256 digest of the secret', () => {
  const key = deriveMasterKey('test-master-secret');

  assert.equal(key.length, 32);
  assert.deepEqual(
    key,
    Buffer.from(
      '649a001f4aef7ccd6ab9e81b6c527c0c50639f55b87a3f9d78b73a769f1d67b7',
      'hex',
    ),
  );
});

test('deriveMasterKey is deterministic and secret-specific', () => {
  assert.deepEqual(
    deriveMasterKey('test-master-secret'),
    deriveMasterKey('test-master-secret'),
  );
  assert.notDeepEqual(
    deriveMasterKey('test-master-secret'),
    deriveMasterKey('another-master-secret'),
  );
});

test('a key derived from one secret cannot open data sealed with another', () => {
  const envelope = seal(
    deriveMasterKey('test-master-secret'),
    PLAINTEXT,
    PAYLOAD_AAD,
  );

  assert.throws(
    () => open(deriveMasterKey('another-master-secret'), envelope, PAYLOAD_AAD),
    DecryptionFailedError,
  );
});

test('wrapAad and payloadAad produce the documented literals', () => {
  assert.equal(wrapAad('user-1', 3), 'mm:user-key:user-1:3');
  assert.equal(payloadAad('user-1', 3), 'mm:backup:user-1:3');
});

test('snapshotFilePath nests the snapshot under the hashed user id', () => {
  const rootDir = join(tmpdir(), 'backup-root');

  assert.equal(
    snapshotFilePath(rootDir, USER, STAMP),
    join(rootDir, 'users', USER_DIR_HASH_USER_1, `${STAMP}.json.enc`),
  );
  assert.equal(
    snapshotFilePath(rootDir, OTHER_USER, STAMP),
    join(rootDir, 'users', USER_DIR_HASH_USER_2, `${STAMP}.json.enc`),
  );
});

test('writeEncryptedSnapshot creates the directory and returns the snapshot path', async (t) => {
  const rootDir = await makeRoot(t);

  const filePath = await writeEncryptedSnapshot({
    rootDir,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
    snapshot: SNAPSHOT,
    stamp: STAMP,
  });

  assert.equal(filePath, snapshotFilePath(rootDir, USER, STAMP));
  assert.equal(
    filePath,
    join(rootDir, 'users', USER_DIR_HASH_USER_1, `${STAMP}.json.enc`),
  );
  assert.ok((await readFile(filePath)).length > 0);
});

test('writeEncryptedSnapshot stores only a sealed envelope of the JSON snapshot', async (t) => {
  const rootDir = await makeRoot(t);

  const filePath = await writeEncryptedSnapshot({
    rootDir,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
    snapshot: SNAPSHOT,
    stamp: STAMP,
  });
  const content = await readFile(filePath, 'utf8');
  const envelope = content.trimEnd();

  assert.match(envelope, /^v1\./);
  assert.equal(content.includes(MARKER), false);
  assert.equal(content.includes('"accounts"'), false);
  assert.deepEqual(
    open(KEY, envelope, PAYLOAD_AAD),
    Buffer.from(JSON.stringify(SNAPSHOT)),
  );
});

test('readEncryptedSnapshot returns the snapshot written for the same user and version', async (t) => {
  const rootDir = await makeRoot(t);
  const filePath = await writeEncryptedSnapshot({
    rootDir,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
    snapshot: SNAPSHOT,
    stamp: STAMP,
  });

  const snapshot = await readEncryptedSnapshot({
    filePath,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
  });

  assert.deepEqual(snapshot, SNAPSHOT);
});

test('readEncryptedSnapshot rejects a wrong key with DecryptionFailedError', async (t) => {
  const rootDir = await makeRoot(t);
  const filePath = await writeEncryptedSnapshot({
    rootDir,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
    snapshot: SNAPSHOT,
    stamp: STAMP,
  });

  await assert.rejects(
    async () =>
      readEncryptedSnapshot({
        filePath,
        userId: USER,
        keyVersion: VERSION,
        key: OTHER_KEY,
      }),
    DecryptionFailedError,
  );
});

test('readEncryptedSnapshot rejects another user id with the same key and version', async (t) => {
  const rootDir = await makeRoot(t);
  const filePath = await writeEncryptedSnapshot({
    rootDir,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
    snapshot: SNAPSHOT,
    stamp: STAMP,
  });

  await assert.rejects(
    async () =>
      readEncryptedSnapshot({
        filePath,
        userId: OTHER_USER,
        keyVersion: VERSION,
        key: KEY,
      }),
    DecryptionFailedError,
  );
});

test('readEncryptedSnapshot rejects a different key version with DecryptionFailedError', async (t) => {
  const rootDir = await makeRoot(t);
  const filePath = await writeEncryptedSnapshot({
    rootDir,
    userId: USER,
    keyVersion: VERSION,
    key: KEY,
    snapshot: SNAPSHOT,
    stamp: STAMP,
  });

  await assert.rejects(
    async () =>
      readEncryptedSnapshot({
        filePath,
        userId: USER,
        keyVersion: VERSION + 1,
        key: KEY,
      }),
    DecryptionFailedError,
  );
});
