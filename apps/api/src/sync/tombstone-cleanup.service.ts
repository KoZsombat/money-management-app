import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, eq, lt, notExists } from 'drizzle-orm';
import { DB, type Database } from '../db/db.module';
import {
  accounts,
  categories,
  goals,
  incomeSources,
  periods,
  recurringItems,
  transactions,
  userSettings,
} from '../db/schema';

const DAY_MS = 86_400_000;

/**
 * Hard-deletes tombstones that have been visible to sync clients for longer
 * than the retention window. Parents are only purged when no child row still
 * references them, so a live transaction never disappears with an old deleted
 * account.
 */
@Injectable()
export class TombstoneCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TombstoneCleanupService.name);
  private readonly retentionDays: number;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    @Inject(DB) private readonly db: Database,
    config: ConfigService,
  ) {
    this.retentionDays =
      config.get<number>('SYNC_TOMBSTONE_RETENTION_DAYS') ?? 30;
  }

  onModuleInit(): void {
    this.timer = setInterval(() => void this.purge(), DAY_MS);
    this.timer.unref();
    void this.purge();
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  async purge(): Promise<void> {
    const cutoff = new Date(Date.now() - this.retentionDays * DAY_MS);

    try {
      await this.db.transaction(async (tx) => {
        await tx.delete(transactions).where(lt(transactions.deletedAt, cutoff));
        await tx
          .delete(recurringItems)
          .where(lt(recurringItems.deletedAt, cutoff));
        await tx
          .delete(accounts)
          .where(
            and(
              lt(accounts.deletedAt, cutoff),
              notExists(
                tx
                  .select({ id: transactions.id })
                  .from(transactions)
                  .where(eq(transactions.accountId, accounts.id)),
              ),
              notExists(
                tx
                  .select({ id: recurringItems.id })
                  .from(recurringItems)
                  .where(eq(recurringItems.accountId, accounts.id)),
              ),
            ),
          );
        await tx.delete(categories).where(
          and(
            lt(categories.deletedAt, cutoff),
            notExists(
              tx
                .select({ id: transactions.id })
                .from(transactions)
                .where(
                  and(
                    eq(transactions.userId, categories.userId),
                    eq(transactions.categoryKey, categories.key),
                  ),
                ),
            ),
            notExists(
              tx
                .select({ id: recurringItems.id })
                .from(recurringItems)
                .where(
                  and(
                    eq(recurringItems.userId, categories.userId),
                    eq(recurringItems.categoryKey, categories.key),
                  ),
                ),
            ),
          ),
        );
        await tx.delete(goals).where(lt(goals.deletedAt, cutoff));
        await tx
          .delete(incomeSources)
          .where(lt(incomeSources.deletedAt, cutoff));
        await tx.delete(periods).where(lt(periods.deletedAt, cutoff));
        await tx.delete(userSettings).where(lt(userSettings.deletedAt, cutoff));
      });
    } catch (error) {
      this.logger.error(
        `Tombstone cleanup failed: ${error instanceof Error ? error.stack : String(error)}`,
      );
    }
  }
}
