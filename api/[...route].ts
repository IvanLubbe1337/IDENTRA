import type { ServerResponse } from 'node:http';
import type { ApiRequest } from '../server/http';
import { handleApiRequest } from '../server/routes/router';

/**
 * Single catch-all Vercel Serverless Function handling all /api/* routes.
 * Keeps deployment within 1 serverless function (works on Hobby & Pro plans)
 * and reuses the PostgreSQL pool across warm invocations.
 */
export default async function handler(req: ApiRequest, res: ServerResponse): Promise<void> {
  await handleApiRequest(req, res);
}
