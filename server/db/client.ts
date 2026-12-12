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

/**
 * Resolves the PostgreSQL connection string from standard `DATABASE_URL` or
 * Vercel-Supabase Marketplace integration variables (`IDENTRA_POSTGRES_URL`, etc.).
 */
export function resolveDatabaseUrl(options?: { preferUnpooled?: boolean }): string | undefined {
  const candidates = options?.preferUnpooled
    ? [
        process.env.DATABASE_URL_UNPOOLED,
        process.env.IDENTRA_POSTGRES_URL_NON_POOLING,
        process.env.POSTGRES_URL_NON_POOLING,
        process.env.DATABASE_URL,
        process.env.IDENTRA_POSTGRES_URL,
        process.env.POSTGRES_URL,
      ]
    : [
        process.env.DATABASE_URL,
        process.env.IDENTRA_POSTGRES_URL,
        process.env.POSTGRES_URL,
        process.env.IDENTRA_POSTGRES_URL_NON_POOLING,
        process.env.POSTGRES_URL_NON_POOLING,
      ];

  for (const candidate of candidates) {
    if (candidate && candidate.trim().length > 0) {
      return candidate.trim();
    }
  }
  return undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(resolveDatabaseUrl());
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

/**
 * Strips `sslmode` and Supabase-specific query parameters (`supa`, `pgbouncer`) before
 * handing the URI to `pg.Pool` so `pg-connection-string` does not override our explicit `ssl` config.
 */
function sanitizePgConnectionString(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('supa');
    parsed.searchParams.delete('pgbouncer');
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

export function getPgPool(): Pool {
  if (!globalThis.__identraPgPool) {
    const rawConnectionString = resolveDatabaseUrl();
    if (!rawConnectionString) {
      throw new Error(
        'PostgreSQL URL is not configured. Set DATABASE_URL or IDENTRA_POSTGRES_URL in .env.local or Vercel Project Settings.'
      );
    }

    const useSsl = shouldUseSsl(rawConnectionString);
    const isSupabasePooler = rawConnectionString.includes('pooler.supabase.com');
    const explicitReject = process.env.DATABASE_SSL_REJECT_UNAUTHORIZED;
    const rejectUnauthorized =
      explicitReject === 'true'
        ? true
        : explicitReject === 'false'
          ? false
          : !isSupabasePooler;

    const connectionString = useSsl
      ? sanitizePgConnectionString(rawConnectionString)
      : rawConnectionString;

    globalThis.__identraPgPool = new Pool({
      connectionString,
      // Serverless-safe small pool; works cleanly with Supabase Transaction Pooler (port 6543) & local Postgres
      max: process.env.VERCEL ? 5 : 15,
      idleTimeoutMillis: 20_000,
      connectionTimeoutMillis: 10_000,
      statement_timeout: 20_000,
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
