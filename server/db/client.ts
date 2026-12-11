import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

export type IdentraDb = NodePgDatabase<typeof schema>;

declare global {
  // Reuse connection pool across warm Vercel serverless invocations & HMR
  // eslint-disable-next-line no-var
  var __identraPgPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __identraDb: IdentraDb | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim().length > 0);
}

function shouldUseSsl(connectionString: string): boolean {
  if (connectionString.includes('sslmode=disable')) return false;
  if (
    connectionString.includes('sslmode=require') ||
    connectionString.includes('supabase.co') ||
    connectionString.includes('supabase.com') ||
    connectionString.includes('neon.tech')
  ) {
    return true;
  }
  return false;
}

export function getPgPool(): Pool {
  if (!globalThis.__identraPgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error(
        'DATABASE_URL is not configured. Set DATABASE_URL in .env.local or Vercel Project Settings.'
      );
    }

    const useSsl = shouldUseSsl(connectionString);
    const rejectUnauthorized = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== 'false';

    globalThis.__identraPgPool = new Pool({
      connectionString,
      // Serverless-safe small pool; works cleanly with Supabase Transaction Pooler (port 6543) & local Postgres
      max: process.env.VERCEL ? 5 : 15,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 8_000,
      statement_timeout: 15_000,
      ssl: useSsl ? { rejectUnauthorized } : undefined,
    });
  }
  return globalThis.__identraPgPool;
}

export function getDb(): IdentraDb {
  if (!globalThis.__identraDb) {
    globalThis.__identraDb = drizzle(getPgPool(), { schema });
  }
  return globalThis.__identraDb;
}
