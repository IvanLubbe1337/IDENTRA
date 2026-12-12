import fs from 'node:fs';
import path from 'node:path';

let loaded = false;

function loadEnvFile(filename: string) {
  const fullPath = path.resolve(process.cwd(), filename);
  if (!fs.existsSync(fullPath)) return;
  const content = fs.readFileSync(fullPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line
      .slice(eqIdx + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

/**
 * Loads `.env.local` and `.env` into `process.env` once for local CLI/server commands
 * without overwriting already-set environment variables (such as Vercel runtime vars).
 */
export function loadLocalEnv(): void {
  if (loaded || process.env.VERCEL) return;
  loaded = true;
  loadEnvFile('.env.local');
  loadEnvFile('.env');
}
