import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from 'node:crypto';
import { DB, type Database } from '../db/db.module';
import { userEncryptionKeys } from '../db/schema';

const ENVELOPE_VERSION = 'v1';
const IV_BYTES = 12;
const TAG_BYTES = 16;
const DEK_BYTES = 32;

export class UserKeyUnavailableError extends Error {
  constructor(readonly userId: string) {
    super('The user encryption key is no longer available');
    this.name = 'UserKeyUnavailableError';
  }
}

export class DecryptionFailedError extends Error {
  constructor() {
    super('Encrypted payload could not be decrypted');
    this.name = 'DecryptionFailedError';
  }
}

/**
 * Owns one randomly generated AES-256 data-encryption key per user. The DEK is
 * stored wrapped by a server master key and is bound to the user id with GCM
 * AAD, so moving a wrapped key to another user fails authentication.
 *
 * There is deliberately no API to export a DEK. When the user row (and its
 * cascade) is deleted the wrapped key disappears, making every ciphertext
 * produced for that user permanently undecryptable.
 */
@Injectable()
export class UserKeyService {
  /** Master key-encryption key, derived once from the configured secret. */
  private readonly masterKey: Buffer;

  constructor(
    @Inject(DB) private readonly db: Database,
    config: ConfigService,
  ) {
    this.masterKey = createHash('sha256')
      .update(config.getOrThrow<string>('BACKUP_MASTER_KEY'), 'utf8')
      .digest();
  }

  async getOrCreateKey(userId: string): Promise<{ key: Buffer; version: number }> {
    const existing = await this.findKey(userId);
    if (existing) {
      return existing;
    }

    const dek = randomBytes(DEK_BYTES);
    const version = 1;
    await this.db
      .insert(userEncryptionKeys)
      .values({
        userId,
        keyVersion: version,
        wrappedKey: seal(
          this.masterKey,
          dek,
          this.wrapAad(userId, version),
        ),
      })
      .onConflictDoNothing();

    const created = await this.findKey(userId);
    if (!created) {
      throw new UserKeyUnavailableError(userId);
    }

    return created;
  }

  async encryptForUser(
    userId: string,
    plaintext: Buffer,
  ): Promise<{ keyVersion: number; payload: string }> {
    const { key, version } = await this.getOrCreateKey(userId);

    return {
      keyVersion: version,
      payload: seal(key, plaintext, this.payloadAad(userId, version)),
    };
  }

  async decryptForUser(
    userId: string,
    keyVersion: number,
    payload: string,
  ): Promise<Buffer> {
    const stored = await this.findKey(userId);
    if (!stored || stored.version !== keyVersion) {
      throw new UserKeyUnavailableError(userId);
    }

    return open(
      stored.key,
      payload,
      this.payloadAad(userId, keyVersion),
    );
  }

  private async findKey(
    userId: string,
  ): Promise<{ key: Buffer; version: number } | undefined> {
    const [row] = await this.db
      .select({
        wrappedKey: userEncryptionKeys.wrappedKey,
        keyVersion: userEncryptionKeys.keyVersion,
      })
      .from(userEncryptionKeys)
      .where(eq(userEncryptionKeys.userId, userId))
      .limit(1);

    if (!row) {
      return undefined;
    }

    let key: Buffer;
    try {
      key = open(
        this.masterKey,
        row.wrappedKey,
        this.wrapAad(userId, row.keyVersion),
      );
    } catch {
      // Wrong master key or tampered wrapped key: treat as unavailable.
      throw new UserKeyUnavailableError(userId);
    }

    return {
      key,
      version: row.keyVersion,
    };
  }

  private wrapAad(userId: string, version: number): string {
    return `mm:user-key:${userId}:${version}`;
  }

  private payloadAad(userId: string, version: number): string {
    return `mm:backup:${userId}:${version}`;
  }
}

/** Format: `v1.<iv>.<tag>.<ciphertext>`, every part base64url. */
function seal(key: Buffer, plaintext: Buffer, aad: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);

  return [
    ENVELOPE_VERSION,
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    ciphertext.toString('base64url'),
  ].join('.');
}

function open(key: Buffer, envelope: string, aad: string): Buffer {
  const parts = envelope.split('.');
  if (parts.length !== 4 || parts[0] !== ENVELOPE_VERSION) {
    throw new DecryptionFailedError();
  }

  const iv = Buffer.from(parts[1] ?? '', 'base64url');
  const tag = Buffer.from(parts[2] ?? '', 'base64url');
  const ciphertext = Buffer.from(parts[3] ?? '', 'base64url');
  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new DecryptionFailedError();
  }

  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAAD(Buffer.from(aad, 'utf8'));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new DecryptionFailedError();
  }
}
