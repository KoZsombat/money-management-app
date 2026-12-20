import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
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

export type UserDataExport = {
  exportedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    emailVerified: boolean;
    image: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  data: {
    accounts: (typeof accounts.$inferSelect)[];
    categories: (typeof categories.$inferSelect)[];
    goals: (typeof goals.$inferSelect)[];
    incomeSources: (typeof incomeSources.$inferSelect)[];
    periods: (typeof periods.$inferSelect)[];
    recurringItems: (typeof recurringItems.$inferSelect)[];
    transactions: (typeof transactions.$inferSelect)[];
    userSettings: (typeof userSettings.$inferSelect)[];
  };
  backups: {
    id: string;
    keyVersion: number;
    byteSize: number;
    createdAt: Date;
  }[];
};

@Injectable()
export class UserService {
  constructor(@Inject(DB) private readonly db: Database) {}

  /**
   * Full plaintext export of the user's own records. Auth secrets (sessions,
   * provider tokens, password hashes), verification rows, and encryption keys
   * are intentionally excluded.
   */
  async export(userId: string): Promise<UserDataExport> {
    const [profile] = await this.db
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        image: user.image,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      })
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
      backupRows,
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
      this.db
        .select({
          id: backups.id,
          keyVersion: backups.keyVersion,
          byteSize: backups.byteSize,
          createdAt: backups.createdAt,
        })
        .from(backups)
        .where(eq(backups.userId, userId)),
    ]);

    return {
      exportedAt: new Date().toISOString(),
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
      backups: backupRows,
    };
  }

  /**
   * One DELETE; every owned row, backup, and the wrapped encryption key go
   * with it through the foreign keys declared in the schema. A trigger removes
   * verification rows, which are keyed by email rather than a foreign key.
   */
  async remove(userId: string): Promise<boolean> {
    const deleted = await this.db
      .delete(user)
      .where(eq(user.id, userId))
      .returning({ id: user.id });

    return deleted.length > 0;
  }
}
