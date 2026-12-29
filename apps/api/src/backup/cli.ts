import { existsSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { asc, eq, getTableColumns, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { Pool } from 'pg';
import {
  DecryptionFailedError,
  deriveMasterKey,
  open,
  wrapAad,
} from '../crypto/envelope';
import type { Database } from '../db/db.module';
import * as schema from '../db/schema';
import {
  accounts,
  categories,
  goals,
  incomeSources,
  periods,
  recurringItems,
  transactions,
  user,
  userEncryptionKeys,
  userSettings,
} from '../db/schema';
import { readEncryptedSnapshot, writeEncryptedSnapshot } from './backup-files';
import {
  backupSnapshotSchema,
  captureSnapshot,
  type BackupSnapshot,
} from './snapshot';

const DEFAULT_BACKUP_DIR = '/app/backups';

const DOMAIN_TABLES = [
  { key: 'accounts', name: 'accounts', table: accounts },
  { key: 'categories', name: 'categories', table: categories },
  { key: 'goals', name: 'goals', table: goals },
  { key: 'incomeSources', name: 'income_sources', table: incomeSources },
  { key: 'periods', name: 'periods', table: periods },
  { key: 'userSettings', name: 'user_settings', table: userSettings },
  { key: 'recurringItems', name: 'recurring_items', table: recurringItems },
  { key: 'transactions', name: 'transactions', table: transactions },
] as const satisfies readonly {
  key: keyof BackupSnapshot['data'];
  name: string;
  table: PgTable;
}[];

type Executor = Pick<Database, 'execute'>;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) {
    throw new Error(`${name} must be set`);
  }
  return value;
}

function defaultStamp(date = new Date()): string {
  return date.toISOString().replace(/[-:.]/g, '');
}

function resolveSnapshotFile(rootDir: string, fileArg: string): string {
  if (isAbsolute(fileArg)) {
    return fileArg;
  }
  const underBackups = join(rootDir, fileArg);
  if (existsSync(underBackups)) {
    return underBackups;
  }
  return resolve(process.cwd(), fileArg);
}

function validateSnapshot(raw: unknown, userId: string): BackupSnapshot {
  const parsed = backupSnapshotSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error('Backup snapshot is malformed');
  }
  for (const table of DOMAIN_TABLES) {
    for (const row of parsed.data.data[table.key]) {
      if (row.id === undefined || typeof row.id !== 'string') {
        throw new Error('Backup snapshot row is missing id');
      }
      if (row.userId !== userId) {
        throw new Error('Backup snapshot row does not belong to this user');
      }
    }
  }
  return parsed.data;
}

async function insertSnapshotRows(
  executor: Executor,
  table: PgTable,
  tableName: string,
  rows: Record<string, unknown>[],
  userId: string,
): Promise<void> {
  const columns = Object.entries(getTableColumns(table))
    .filter(([key]) => key !== 'serverVersion')
    .map(([key, column]) => ({ key, name: column.name }));

  for (const row of rows) {
    const identifiers = columns.map((column) => sql.identifier(column.name));
    const values = columns.map((column) => {
      if (column.key === 'userId') {
        return sql`${userId}`;
      }
      const value = row[column.key];
      return value === undefined ? sql`null` : sql`${value}`;
    });
    await executor.execute(
      sql`insert into ${sql.identifier(tableName)} (${sql.join(identifiers, sql`, `)}) values (${sql.join(values, sql`, `)})`,
    );
  }
}

async function restoreSnapshot(
  db: Database,
  userId: string,
  snapshot: BackupSnapshot,
): Promise<void> {
  await db.transaction(async (tx) => {
    for (const table of [...DOMAIN_TABLES].reverse()) {
      await tx.execute(
        sql`delete from ${sql.identifier(table.name)} where ${sql.identifier('user_id')} = ${userId}`,
      );
    }
    for (const table of DOMAIN_TABLES) {
      await insertSnapshotRows(
        tx,
        table.table,
        table.name,
        snapshot.data[table.key],
        userId,
      );
    }
  });
}

async function getUserKey(
  db: Database,
  masterKey: Buffer,
  userId: string,
  mode: 'export' | 'restore',
): Promise<{ key: Buffer; keyVersion: number }> {
  const keyRow = await selectUserKey(db, userId);
  if (!keyRow) {
    throw new Error(
      mode === 'export'
        ? `User key unavailable for user ${userId}; export aborted`
        : "User key is unavailable; a deleted user's backups cannot be restored",
    );
  }

  try {
    return {
      key: open(
        masterKey,
        keyRow.wrappedKey,
        wrapAad(userId, keyRow.keyVersion),
      ),
      keyVersion: keyRow.keyVersion,
    };
  } catch (error) {
    if (error instanceof DecryptionFailedError) {
      throw new Error(
        mode === 'export'
          ? `User key unavailable for user ${userId}; export aborted`
          : "User key is unavailable; a deleted user's backups cannot be restored",
      );
    }
    throw error;
  }
}

async function selectUserKey(
  db: Database,
  userId: string,
): Promise<{ keyVersion: number; wrappedKey: string } | undefined> {
  const [row] = await db
    .select({
      keyVersion: userEncryptionKeys.keyVersion,
      wrappedKey: userEncryptionKeys.wrappedKey,
    })
    .from(userEncryptionKeys)
    .where(eq(userEncryptionKeys.userId, userId))
    .limit(1);
  return row;
}

async function runExport(db: Database, masterKey: Buffer): Promise<void> {
  const rootDir = process.env.BACKUP_DIR?.trim() || DEFAULT_BACKUP_DIR;
  const stamp = defaultStamp();
  const users = await db
    .select({ id: user.id })
    .from(user)
    .orderBy(asc(user.id));

  let exported = 0;
  for (const current of users) {
    const snapshot = await captureSnapshot(db, current.id);
    const { key, keyVersion } = await getUserKey(
      db,
      masterKey,
      current.id,
      'export',
    );
    await writeEncryptedSnapshot({
      rootDir,
      userId: current.id,
      keyVersion,
      key,
      snapshot,
      stamp,
    });
    exported += 1;
  }

  console.log(
    `backup-users: exported ${exported} encrypted user snapshot(s) to ${rootDir}`,
  );
}

async function runRestore(
  db: Database,
  masterKey: Buffer,
  args: string[],
): Promise<void> {
  const [userId, fileArg, confirm] = args;
  if (!userId || !fileArg || args.length !== 3 || confirm !== '--yes') {
    throw new Error('Usage: restore <userId> <file> --yes');
  }

  const [target] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!target) {
    throw new Error('User does not exist');
  }

  const { key: dek, keyVersion } = await getUserKey(
    db,
    masterKey,
    userId,
    'restore',
  );

  const rootDir = process.env.BACKUP_DIR?.trim() || DEFAULT_BACKUP_DIR;
  const filePath = resolveSnapshotFile(rootDir, fileArg);
  const raw = await readEncryptedSnapshot({
    filePath,
    userId,
    keyVersion,
    key: dek,
  });
  const snapshot = validateSnapshot(raw, userId);
  await restoreSnapshot(db, userId, snapshot);
  console.log(`backup-users: restored user ${userId} from ${filePath}`);
}

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (command !== 'export' && command !== 'restore') {
    throw new Error(
      'Usage: backup-users export | restore <userId> <file> --yes',
    );
  }

  const pool = new Pool({
    connectionString: requireEnv('DATABASE_URL'),
    max: 2,
  });
  const db = drizzle(pool, { schema }) as Database;
  const masterKey = deriveMasterKey(requireEnv('BACKUP_MASTER_KEY'));

  try {
    if (command === 'export') {
      await runExport(db, masterKey);
    } else {
      await runRestore(db, masterKey, args);
    }
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`backup-users: ${message}`);
    process.exit(1);
  });
}
