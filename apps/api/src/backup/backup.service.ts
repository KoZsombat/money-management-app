import {
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module';
import { DecryptionFailedError } from '../crypto/envelope';
import { backups } from '../db/schema';
import {
  UserKeyService,
  UserKeyUnavailableError,
} from '../crypto/user-key.service';
import {
  backupSnapshotSchema,
  captureSnapshot,
  type BackupSnapshot,
} from './snapshot';

export type BackupSummary = {
  id: string;
  keyVersion: number;
  byteSize: number;
  createdAt: Date;
};

/**
 * Creates encrypted snapshots of a user's data. Everything outside the
 * ciphertext (ids, sizes, timestamps) is metadata; the snapshot itself can
 * only be read while that user's wrapped DEK exists.
 */
@Injectable()
export class BackupService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly keys: UserKeyService,
  ) {}

  async create(userId: string): Promise<BackupSummary> {
    const snapshot = await captureSnapshot(this.db, userId);
    const plaintext = Buffer.from(JSON.stringify(snapshot), 'utf8');
    const { keyVersion, payload } = await this.keys.encryptForUser(
      userId,
      plaintext,
    );

    const [row] = await this.db
      .insert(backups)
      .values({
        userId,
        keyVersion,
        payload,
        byteSize: plaintext.byteLength,
      })
      .returning({
        id: backups.id,
        keyVersion: backups.keyVersion,
        byteSize: backups.byteSize,
        createdAt: backups.createdAt,
      });

    if (!row) {
      throw new Error('Backup insert returned no row');
    }

    return row;
  }

  async list(userId: string): Promise<BackupSummary[]> {
    return this.db
      .select({
        id: backups.id,
        keyVersion: backups.keyVersion,
        byteSize: backups.byteSize,
        createdAt: backups.createdAt,
      })
      .from(backups)
      .where(eq(backups.userId, userId))
      .orderBy(desc(backups.createdAt));
  }

  async read(userId: string, backupId: string): Promise<BackupSnapshot> {
    const [row] = await this.db
      .select({
        payload: backups.payload,
        keyVersion: backups.keyVersion,
      })
      .from(backups)
      .where(and(eq(backups.id, backupId), eq(backups.userId, userId)))
      .limit(1);

    if (!row) {
      throw new NotFoundException('Backup not found');
    }

    let plaintext: Buffer;
    try {
      plaintext = await this.keys.decryptForUser(
        userId,
        row.keyVersion,
        row.payload,
      );
    } catch (error) {
      if (error instanceof UserKeyUnavailableError) {
        throw new GoneException({
          code: 'backup.key_unavailable',
          message: 'Backup cannot be opened because its user key is gone',
        });
      }
      if (error instanceof DecryptionFailedError) {
        throw new UnprocessableEntityException({
          code: 'backup.corrupt',
          message: 'Backup payload is corrupt',
        });
      }
      throw error;
    }

    try {
      const parsed = backupSnapshotSchema.safeParse(
        JSON.parse(plaintext.toString('utf8')),
      );
      if (!parsed.success) {
        throw new Error('Snapshot shape is invalid');
      }
      return parsed.data;
    } catch {
      throw new UnprocessableEntityException({
        code: 'backup.corrupt',
        message: 'Backup payload is corrupt',
      });
    }
  }

  async remove(userId: string, backupId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(backups)
      .where(and(eq(backups.id, backupId), eq(backups.userId, userId)))
      .returning({ id: backups.id });

    return deleted.length > 0;
  }
}
