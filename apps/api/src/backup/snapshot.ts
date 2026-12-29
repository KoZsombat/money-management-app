import { NotFoundException } from '@nestjs/common';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/db.module';
import {
  accounts,
  categories,
  goals,
  incomeSources,
  periods,
  recurringItems,
  transactions,
  user,
  userSettings,
} from '../db/schema';

export const SNAPSHOT_VERSION = 1;

const snapshotRowSchema = z.record(z.string(), z.unknown());
export const backupSnapshotSchema = z.object({
  version: z.literal(SNAPSHOT_VERSION),
  generatedAt: z.string(),
  user: z.object({ name: z.string(), email: z.string() }),
  data: z.object({
    accounts: z.array(snapshotRowSchema),
    categories: z.array(snapshotRowSchema),
    goals: z.array(snapshotRowSchema),
    incomeSources: z.array(snapshotRowSchema),
    periods: z.array(snapshotRowSchema),
    recurringItems: z.array(snapshotRowSchema),
    transactions: z.array(snapshotRowSchema),
    userSettings: z.array(snapshotRowSchema),
  }),
});

export type BackupSnapshot = z.infer<typeof backupSnapshotSchema>;

/** Reads one user's profile and domain rows for an encrypted snapshot. */
export async function captureSnapshot(
  db: Database,
  userId: string,
): Promise<BackupSnapshot> {
  const [profile] = await db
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
    db.select().from(accounts).where(eq(accounts.userId, userId)),
    db.select().from(categories).where(eq(categories.userId, userId)),
    db.select().from(goals).where(eq(goals.userId, userId)),
    db.select().from(incomeSources).where(eq(incomeSources.userId, userId)),
    db.select().from(periods).where(eq(periods.userId, userId)),
    db.select().from(recurringItems).where(eq(recurringItems.userId, userId)),
    db.select().from(transactions).where(eq(transactions.userId, userId)),
    db.select().from(userSettings).where(eq(userSettings.userId, userId)),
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
