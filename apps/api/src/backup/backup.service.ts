import {
  GoneException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { and, desc, eq } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module';
import {
  accounts,
  backups,
  categories,
  goals,
  incomeSources,
  periods,
  recurringItems,
  transactions,
  user,
  userSettings,
} from '../db/schema';
import {
  DecryptionFailedError,
  UserKeyService,
  UserKeyUnavailableError,
} from '../crypto/user-key.service';

const SNAPSHOT_VERSION = 1;

export type BackupSummary = {
  id: string;
  keyVersion: number;
  byteSize: number;
  createdAt: Date;
};

export type BackupSnapshot = {
  version: number;
  generatedAt: string;
  user: {
    name: string;
    email: string;
  };
  data: {
    accounts: unknown[];
    categories: unknown[];
    goals: unknown[];
    incomeSources: unknown[];
    periods: unknown[];
    recurringItems: unknown[];
    transactions: unknown[];
    userSettings: unknown[];
  };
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
    const snapshot = await this.capture(userId);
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
      return JSON.parse(plaintext.toString('utf8')) as BackupSnapshot;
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

  private async capture(userId: string): Promise<BackupSnapshot> {
    const [profile] = await this.db
      .select({ name: user.name, email: user.email })
      .from(user)
      .where(eq(user.id, userId))
      .limit(1);

    if (!profile) {
      throw new NotFoundException('User not found');
    }

    const [
      accountRows,
      categoryRows,
      goalRows,
      incomeSourceRows,
      periodRows,
      recurringItemRows,
      transactionRows,
      userSettingRows,
    ] = await Promise.all([
      this.db.select().from(accounts).where(eq(accounts.userId, userId)),
      this.db.select().from(categories).where(eq(categories.userId, userId)),
      this.db.select().from(goals).where(eq(goals.userId, userId)),
      this.db
        .select()
        .from(incomeSources)
        .where(eq(incomeSources.userId, userId)),
      this.db.select().from(periods).where(eq(periods.userId, userId)),
      this.db
        .select()
        .from(recurringItems)
        .where(eq(recurringItems.userId, userId)),
      this.db
        .select()
        .from(transactions)
        .where(eq(transactions.userId, userId)),
      this.db
        .select()
        .from(userSettings)
        .where(eq(userSettings.userId, userId)),
    ]);

    return {
      version: SNAPSHOT_VERSION,
      generatedAt: new Date().toISOString(),
      user: profile,
      data: {
        accounts: accountRows,
        categories: categoryRows,
        goals: goalRows,
        incomeSources: incomeSourceRows,
        periods: periodRows,
        recurringItems: recurringItemRows,
        transactions: transactionRows,
        userSettings: userSettingRows,
      },
    };
  }
}
