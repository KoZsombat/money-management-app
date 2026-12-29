import { resolve } from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

function requireDatabaseUrl(): string {
  const value = process.env.DATABASE_URL;
  if (!value?.trim()) {
    throw new Error('DATABASE_URL must be set to run migrations');
  }
  return value;
}

async function main(): Promise<void> {
  const pool = new Pool({ connectionString: requireDatabaseUrl(), max: 1 });
  try {
    await migrate(drizzle(pool), {
      migrationsFolder: resolve(__dirname, '../../drizzle'),
    });
  } finally {
    await pool.end();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`migrate: ${message}`);
    process.exit(1);
  });
}
