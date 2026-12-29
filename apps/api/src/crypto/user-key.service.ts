import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { DB, type Database } from '../db/db.module';
import { userEncryptionKeys } from '../db/schema';
import { deriveMasterKey, open, payloadAad, seal, wrapAad } from './envelope';

export { DecryptionFailedError } from './envelope';

const DEK_BYTES = 32;

export class UserKeyUnavailableError extends Error {
  constructor(readonly userId: string) {
    super('The user encryption key is no longer available');
    this.name = 'UserKeyUnavailableError';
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
    this.masterKey = deriveMasterKey(
      config.getOrThrow<string>('BACKUP_MASTER_KEY'),
    );
  }

  async getOrCreateKey(
    userId: string,
  ): Promise<{ key: Buffer; version: number }> {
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
        wrappedKey: seal(this.masterKey, dek, wrapAad(userId, version)),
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
      payload: seal(key, plaintext, payloadAad(userId, version)),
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

    return open(stored.key, payload, payloadAad(userId, keyVersion));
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
        wrapAad(userId, row.keyVersion),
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
}
