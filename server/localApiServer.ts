import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { ApiRequest } from './http';
import { handleApiRequest } from './routes/router';

// Load .env.local or .env automatically for local development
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

loadEnvFile('.env.local');
loadEnvFile('.env');

const PORT = Number(process.env.API_PORT ?? 3001);

const server = http.createServer((req, res) => {
  void handleApiRequest(req as ApiRequest, res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[IDENTRA Local API] Listening on http://127.0.0.1:${PORT}/api`);
  console.log(
    `[IDENTRA Local API] Database: ${process.env.DATABASE_URL ? 'Configured' : 'NOT SET (fallback mode)'}`
  );
});
