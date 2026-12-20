import { Inject, Injectable } from '@nestjs/common';
import {
  localAccountSchema,
  localCategorySchema,
  localGoalSchema,
  localIncomeSourceSchema,
  localPeriodSchema,
  localRecurringItemSchema,
  localTransactionSchema,
  localUserSettingsSchema,
  type CategoryKind,
  type SyncEntity,
  type SyncPullQuery,
  type SyncPullResponse,
  type SyncPushChange,
  type SyncPushRequest,
  type SyncPushResponse,
  type SyncRejection,
  type SyncTable,
} from '@mm/shared';
import {
  and,
  asc,
  eq,
  gt,
  max,
  sql,
  type ExtractTablesWithRelations,
} from 'drizzle-orm';
import type { NodePgQueryResultHKT } from 'drizzle-orm/node-postgres';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import { DB, type Database } from '../db/db.module';
import * as schema from '../db/schema';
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
import { SYNC_TABLES, SYNC_TABLE_DEFS } from './sync-tables';

/** Upper bound for a client clock that is ahead of the server. */
const MAX_FUTURE_SKEW_MS = 60_000;

type SyncTx = PgTransaction<
  NodePgQueryResultHKT,
  typeof schema,
  ExtractTablesWithRelations<typeof schema>
>;

type PullRow = {
  version: number;
  entity: SyncEntity;
};

type ApplyResult = {
  rejected?: SyncRejection;
};

@Injectable()
export class SyncService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async pull(userId: string, input: SyncPullQuery): Promise<SyncPullResponse> {
    const tables = input.tables ?? SYNC_TABLES;
    const limit = input.limit;

    return this.db.transaction(async (tx) => {
      await this.lockUser(tx, userId);

      const categoryKinds = tables.includes('transactions')
        ? new Map<string, CategoryKind>(
            (
              await tx
                .select({ key: categories.key, kind: categories.kind })
                .from(categories)
                .where(eq(categories.userId, userId))
            ).map((row) => [row.key, row.kind]),
          )
        : new Map<string, CategoryKind>();

      const rows: PullRow[] = [];
      for (const table of tables) {
        rows.push(
          ...(await this.pullTable(
            tx,
            table,
            userId,
            input.cursor,
            limit,
            categoryKinds,
          )),
        );
      }

      rows.sort((a, b) => a.version - b.version);
      const page = rows.slice(0, limit);
      const cursor =
        page.length > 0 ? page[page.length - 1]!.version : input.cursor;

      return {
        changes: page.map((row) => row.entity),
        cursor,
        hasMore: rows.length > limit,
      };
    });
  }

  async push(
    userId: string,
    input: SyncPushRequest,
  ): Promise<SyncPushResponse> {
    return this.db.transaction(async (tx) => {
      await this.lockUser(tx, userId);

      let applied = 0;
      const rejected: SyncRejection[] = [];

      for (const [index, change] of input.changes.entries()) {
        const result = await this.applyChange(tx, userId, index, change);
        if (result.rejected) {
          rejected.push(result.rejected);
        } else {
          applied += 1;
        }
      }

      return {
        cursor: await this.currentCursor(tx, userId),
        applied,
        rejected,
      };
    });
  }

  /**
   * Serializes pushes and pulls for one user. Without it, a pull could advance
   * its cursor past a push that has not committed yet and skip those rows.
   */
  private async lockUser(tx: SyncTx, userId: string): Promise<void> {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
  }

  private async applyChange(
    tx: SyncTx,
    userId: string,
    index: number,
    change: SyncPushChange,
  ): Promise<ApplyResult> {
    const def = SYNC_TABLE_DEFS[change.table];
    const parsed = def.schema.safeParse(change.record);

    if (!parsed.success) {
      return this.reject(
        index,
        change.table,
        undefined,
        'invalid',
        'Malformed record',
      );
    }

    const record = parsed.data as Record<string, unknown>;
    const id = record.id;
    if (typeof id !== 'string') {
      return this.reject(
        index,
        change.table,
        undefined,
        'invalid',
        'Missing id',
      );
    }

    const now = Date.now();
    const updatedAt = this.clampTimestamp(String(record.updatedAt), now);
    const incomingDeletedAt =
      record.deletedAt === null || record.deletedAt === undefined
        ? null
        : this.clampTimestamp(String(record.deletedAt), now);
    const deletedAt =
      change.op === 'delete'
        ? (incomingDeletedAt ?? new Date(now))
        : incomingDeletedAt;

    const existing = await tx.execute(
      sql`select user_id, updated_at from ${sql.identifier(def.dbName)} where id = ${id} limit 1`,
    );
    const current = existing.rows[0] as
      { user_id: string; updated_at: Date } | undefined;

    if (current && current.user_id !== userId) {
      return this.reject(
        index,
        change.table,
        id,
        'forbidden',
        'Row belongs to another user',
      );
    }

    if (
      current &&
      updatedAt.getTime() <= new Date(current.updated_at).getTime()
    ) {
      return this.reject(
        index,
        change.table,
        id,
        'stale',
        'Record is not newer',
      );
    }

    if (def.accountIdField) {
      const accountId = String(record[def.accountIdField]);
      const [parent] = await tx
        .select({ userId: accounts.userId })
        .from(accounts)
        .where(eq(accounts.id, accountId))
        .limit(1);

      if (parent && parent.userId !== userId) {
        return this.reject(
          index,
          change.table,
          id,
          'forbidden',
          'Referenced account belongs to another user',
        );
      }
    }

    await tx.execute(sql`savepoint sync_change`);
    try {
      await this.upsert(
        tx,
        def.dbName,
        def.fields,
        userId,
        id,
        updatedAt,
        deletedAt,
        record,
      );
    } catch (error) {
      const code = pgCode(error);
      if (code === '23505' || code === '23503') {
        await tx.execute(sql`rollback to savepoint sync_change`);
        await tx.execute(sql`release savepoint sync_change`);
        return code === '23505'
          ? this.reject(
              index,
              change.table,
              id,
              'conflict',
              'Unique constraint violated',
            )
          : this.reject(
              index,
              change.table,
              id,
              'missing',
              'Referenced row is missing',
            );
      }
      throw error;
    }
    await tx.execute(sql`release savepoint sync_change`);

    return {};
  }

  private async upsert(
    tx: SyncTx,
    dbName: string,
    fields: readonly { local: string; column: string }[],
    userId: string,
    id: string,
    updatedAt: Date,
    deletedAt: Date | null,
    record: Record<string, unknown>,
  ): Promise<void> {
    const columns = [
      sql.identifier('id'),
      sql.identifier('user_id'),
      sql.identifier('updated_at'),
      sql.identifier('deleted_at'),
      ...fields.map((field) => sql.identifier(field.column)),
    ];
    const values = [
      sql`${id}`,
      sql`${userId}`,
      sql`${updatedAt}`,
      deletedAt ? sql`${deletedAt}` : sql`null`,
      ...fields.map((field) => {
        const value = record[field.local];
        return value === null || value === undefined
          ? sql`null`
          : sql`${value}`;
      }),
    ];
    const updates = [
      sql`${sql.identifier('updated_at')} = excluded.${sql.identifier('updated_at')}`,
      sql`${sql.identifier('deleted_at')} = excluded.${sql.identifier('deleted_at')}`,
      ...fields.map(
        (field) =>
          sql`${sql.identifier(field.column)} = excluded.${sql.identifier(field.column)}`,
      ),
    ];

    await tx.execute(
      sql`insert into ${sql.identifier(dbName)} (${sql.join(columns, sql`, `)}) values (${sql.join(values, sql`, `)}) on conflict (${sql.identifier('id')}) do update set ${sql.join(updates, sql`, `)}`,
    );
  }

  private async currentCursor(tx: SyncTx, userId: string): Promise<number> {
    const rows = await Promise.all([
      tx
        .select({ value: max(accounts.serverVersion) })
        .from(accounts)
        .where(eq(accounts.userId, userId)),
      tx
        .select({ value: max(categories.serverVersion) })
        .from(categories)
        .where(eq(categories.userId, userId)),
      tx
        .select({ value: max(goals.serverVersion) })
        .from(goals)
        .where(eq(goals.userId, userId)),
      tx
        .select({ value: max(incomeSources.serverVersion) })
        .from(incomeSources)
        .where(eq(incomeSources.userId, userId)),
      tx
        .select({ value: max(periods.serverVersion) })
        .from(periods)
        .where(eq(periods.userId, userId)),
      tx
        .select({ value: max(recurringItems.serverVersion) })
        .from(recurringItems)
        .where(eq(recurringItems.userId, userId)),
      tx
        .select({ value: max(transactions.serverVersion) })
        .from(transactions)
        .where(eq(transactions.userId, userId)),
      tx
        .select({ value: max(userSettings.serverVersion) })
        .from(userSettings)
        .where(eq(userSettings.userId, userId)),
    ]);

    return rows.reduce(
      (cursor, row) => Math.max(cursor, row[0]?.value ?? 0),
      0,
    );
  }

  private pullTable(
    tx: SyncTx,
    table: SyncTable,
    userId: string,
    cursor: number,
    limit: number,
    categoryKinds: Map<string, CategoryKind>,
  ): Promise<PullRow[]> {
    const pageSize = limit + 1;

    switch (table) {
      case 'accounts':
        return tx
          .select()
          .from(accounts)
          .where(
            and(
              eq(accounts.userId, userId),
              gt(accounts.serverVersion, cursor),
            ),
          )
          .orderBy(asc(accounts.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'accounts',
                record: localAccountSchema.parse({
                  ...this.baseRecord(row),
                  name: row.name,
                  type: row.type,
                  currency: row.currency,
                  openingBalanceMinor: row.openingBalanceMinor,
                  isArchived: row.isArchived,
                }),
              },
            })),
          );
      case 'categories':
        return tx
          .select()
          .from(categories)
          .where(
            and(
              eq(categories.userId, userId),
              gt(categories.serverVersion, cursor),
            ),
          )
          .orderBy(asc(categories.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'categories',
                record: localCategorySchema.parse({
                  ...this.baseRecord(row),
                  key: row.key,
                  name: row.name,
                  kind: row.kind,
                  icon: row.icon,
                  color: row.color,
                  sortOrder: row.sortOrder,
                  isArchived: row.isArchived,
                }),
              },
            })),
          );
      case 'transactions':
        return tx
          .select()
          .from(transactions)
          .where(
            and(
              eq(transactions.userId, userId),
              gt(transactions.serverVersion, cursor),
            ),
          )
          .orderBy(asc(transactions.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'transactions',
                record: localTransactionSchema.parse({
                  ...this.baseRecord(row),
                  accountId: row.accountId,
                  categoryKey: row.categoryKey,
                  kind: categoryKinds.get(row.categoryKey) ?? 'expense',
                  amountMinor: row.amountMinor,
                  currency: row.currency,
                  occurredOn: row.occurredOn,
                  merchant: row.merchant,
                  note: row.note,
                  source: row.source,
                  importHash: row.importHash,
                }),
              },
            })),
          );
      case 'incomeSources':
        return tx
          .select()
          .from(incomeSources)
          .where(
            and(
              eq(incomeSources.userId, userId),
              gt(incomeSources.serverVersion, cursor),
            ),
          )
          .orderBy(asc(incomeSources.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'incomeSources',
                record: localIncomeSourceSchema.parse({
                  ...this.baseRecord(row),
                  name: row.name,
                  amountMinor: row.amountMinor,
                  currency: row.currency,
                  cadence: row.cadence,
                  isActive: row.isActive,
                }),
              },
            })),
          );
      case 'recurringItems':
        return tx
          .select()
          .from(recurringItems)
          .where(
            and(
              eq(recurringItems.userId, userId),
              gt(recurringItems.serverVersion, cursor),
            ),
          )
          .orderBy(asc(recurringItems.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'recurringItems',
                record: localRecurringItemSchema.parse({
                  ...this.baseRecord(row),
                  name: row.name,
                  kind: row.kind,
                  accountId: row.accountId,
                  categoryKey: row.categoryKey,
                  amountMinor: row.amountMinor,
                  currency: row.currency,
                  cadence: row.cadence,
                  startsOn: row.startsOn,
                  endsOn: row.endsOn,
                  nextDueOn: row.nextDueOn,
                  isActive: row.isActive,
                }),
              },
            })),
          );
      case 'periods':
        return tx
          .select()
          .from(periods)
          .where(
            and(eq(periods.userId, userId), gt(periods.serverVersion, cursor)),
          )
          .orderBy(asc(periods.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'periods',
                record: localPeriodSchema.parse({
                  ...this.baseRecord(row),
                  label: row.label,
                  startsOn: row.startsOn,
                  endsOn: row.endsOn,
                  isClosed: row.isClosed,
                }),
              },
            })),
          );
      case 'goals':
        return tx
          .select()
          .from(goals)
          .where(and(eq(goals.userId, userId), gt(goals.serverVersion, cursor)))
          .orderBy(asc(goals.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'goals',
                record: localGoalSchema.parse({
                  ...this.baseRecord(row),
                  name: row.name,
                  targetAmountMinor: row.targetAmountMinor,
                  currentAmountMinor: row.currentAmountMinor,
                  currency: row.currency,
                  targetDate: row.targetDate,
                  status: row.status,
                }),
              },
            })),
          );
      case 'userSettings':
        return tx
          .select()
          .from(userSettings)
          .where(
            and(
              eq(userSettings.userId, userId),
              gt(userSettings.serverVersion, cursor),
            ),
          )
          .orderBy(asc(userSettings.serverVersion))
          .limit(pageSize)
          .then((rows) =>
            rows.map((row) => ({
              version: row.serverVersion,
              entity: {
                table: 'userSettings',
                record: localUserSettingsSchema.parse({
                  ...this.baseRecord(row),
                  currency: row.currency,
                  locale: row.locale,
                  timezone: row.timezone,
                  weekStartsOn: row.weekStartsOn,
                  monthStartsOn: row.monthStartsOn,
                }),
              },
            })),
          );
    }
  }

  private baseRecord(row: {
    id: string;
    updatedAt: Date;
    deletedAt: Date | null;
  }): {
    id: string;
    updatedAt: string;
    deletedAt: string | null;
    syncState: 'synced';
  } {
    return {
      id: row.id,
      updatedAt: row.updatedAt.toISOString(),
      deletedAt: row.deletedAt?.toISOString() ?? null,
      syncState: 'synced',
    };
  }

  private clampTimestamp(value: string, now: number): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return new Date(now);
    }

    return date.getTime() > now + MAX_FUTURE_SKEW_MS ? new Date(now) : date;
  }

  private reject(
    index: number,
    table: string,
    id: string | undefined,
    reason: SyncRejection['reason'],
    message: string,
  ): ApplyResult {
    return {
      rejected: {
        index,
        table,
        id: id ?? null,
        reason,
        message,
      },
    };
  }
}

function pgCode(error: unknown): string | undefined {
  let current: unknown = error;

  for (let depth = 0; depth < 5 && current; depth += 1) {
    const candidate = current as { code?: unknown; cause?: unknown };
    if (typeof candidate.code === 'string') {
      return candidate.code;
    }
    current = candidate.cause;
  }

  return undefined;
}
