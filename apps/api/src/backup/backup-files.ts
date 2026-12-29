import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import {
  DecryptionFailedError,
  open,
  payloadAad,
  seal,
} from '../crypto/envelope';

const STAMP_PATTERN = /^[A-Za-z0-9._-]+$/;

/** `backups/users/<sha256(userId)>/<stamp>.json.enc`; never leaks the user id. */
export function snapshotFilePath(
  rootDir: string,
  userId: string,
  stamp: string,
): string {
  if (!STAMP_PATTERN.test(stamp) || stamp === '.' || stamp === '..') {
    throw new Error('Invalid snapshot timestamp');
  }
  const userHash = createHash('sha256').update(userId, 'utf8').digest('hex');
  return join(rootDir, 'users', userHash, `${stamp}.json.enc`);
}

export async function writeEncryptedSnapshot(input: {
  rootDir: string;
  userId: string;
  keyVersion: number;
  key: Buffer;
  snapshot: unknown;
  stamp: string;
}): Promise<string> {
  const filePath = snapshotFilePath(input.rootDir, input.userId, input.stamp);
  await mkdir(dirname(filePath), { recursive: true, mode: 0o700 });
  const envelope = seal(
    input.key,
    Buffer.from(JSON.stringify(input.snapshot), 'utf8'),
    payloadAad(input.userId, input.keyVersion),
  );
  await writeFile(filePath, envelope, { encoding: 'utf8', mode: 0o600 });
  return filePath;
}

export async function readEncryptedSnapshot(input: {
  filePath: string;
  userId: string;
  keyVersion: number;
  key: Buffer;
}): Promise<unknown> {
  const envelope = (await readFile(input.filePath, 'utf8')).trim();
  const plaintext = open(
    input.key,
    envelope,
    payloadAad(input.userId, input.keyVersion),
  );
  try {
    return JSON.parse(plaintext.toString('utf8')) as unknown;
  } catch {
    throw new DecryptionFailedError();
  }
}
