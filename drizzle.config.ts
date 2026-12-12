import { defineConfig } from 'drizzle-kit';
import { loadLocalEnv } from './server/loadEnv';
import { resolveDatabaseUrl } from './server/db/client';

loadLocalEnv();

const rawUrl =
  resolveDatabaseUrl({ preferUnpooled: true }) ??
  'postgresql://identra:identra@localhost:5432/identra';

// Drizzle-kit connects cleanly to Supabase Session Pooler (port 5432) with sslmode=no-verify when needed
function toDrizzleUrl(url: string): string {
  if (url.includes('pooler.supabase.com') && url.includes('sslmode=require')) {
    return url.replace('sslmode=require', 'sslmode=no-verify');
  }
  return url;
}

export default defineConfig({
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  dialect: 'postgresql',
  dbCredentials: {
    url: toDrizzleUrl(rawUrl),
  },
  strict: true,
  verbose: true,
});
