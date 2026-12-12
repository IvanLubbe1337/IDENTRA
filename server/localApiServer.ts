import http from 'node:http';
import { loadLocalEnv } from './loadEnv';
import { isDatabaseConfigured } from './db/client';
import type { ApiRequest } from './http';
import { handleApiRequest } from './routes/router';

loadLocalEnv();

const PORT = Number(process.env.API_PORT ?? 3001);

const server = http.createServer((req, res) => {
  void handleApiRequest(req as ApiRequest, res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[IDENTRA Local API] Listening on http://127.0.0.1:${PORT}/api`);
  console.log(
    `[IDENTRA Local API] Database: ${isDatabaseConfigured() ? 'Configured' : 'NOT SET (fallback mode)'}`
  );
});
