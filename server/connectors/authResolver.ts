import { and, eq } from 'drizzle-orm';
import type { IdentraDb } from '../db/client';
import { systemSecrets } from '../db/schema';
import { decryptSecret } from '../security/vault';
import { executeHttpRequest } from './httpClient';

export type ApiAuthType =
  | 'oauth2_client_credentials'
  | 'bearer'
  | 'api_key_header'
  | 'api_key_query'
  | 'basic'
  | 'none';

export interface ApiAuthConfig {
  type: ApiAuthType;
  /** For Entra ID / OAuth2 */
  entraTenantId?: string;
  tokenUrl?: string;
  clientId?: string;
  scope?: string;
  /** For API Key */
  headerName?: string;
  headerPrefix?: string;
  queryParamName?: string;
  /** For Basic Auth */
  username?: string;
  /** Optional additional static non-secret headers */
  extraHeaders?: Record<string, string>;
}

export interface ResolvedAuthMaterial {
  headers: Record<string, string>;
  queryParams: Record<string, string>;
  tokenExpiresAt?: number;
  authSummary: string;
}

interface CachedOAuthToken {
  accessToken: string;
  expiresAtMs: number;
}

const oauthTokenCache = new Map<string, CachedOAuthToken>();

export function clearCachedOAuthToken(tenantId: string, systemId: string): void {
  oauthTokenCache.delete(`${tenantId}:${systemId}`);
}

export async function loadDecryptedSystemSecrets(
  db: IdentraDb,
  tenantId: string,
  systemId: string
): Promise<Record<string, string>> {
  const rows = await db
    .select()
    .from(systemSecrets)
    .where(and(eq(systemSecrets.tenantId, tenantId), eq(systemSecrets.systemId, systemId)));

  const out: Record<string, string> = {};
  for (const row of rows) {
    out[row.secretKey] = decryptSecret(row, {
      tenantId,
      systemId,
      secretKey: row.secretKey,
    });
  }
  return out;
}

export async function resolveConnectorAuth(params: {
  tenantId: string;
  systemId: string;
  authConfig: ApiAuthConfig;
  secrets: Record<string, string>;
  allowPrivateNetwork?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<ResolvedAuthMaterial> {
  const { tenantId, systemId, authConfig, secrets, allowPrivateNetwork, fetchImpl } = params;
  const headers: Record<string, string> = { ...(authConfig.extraHeaders ?? {}) };
  const queryParams: Record<string, string> = {};

  switch (authConfig.type) {
    case 'none':
      return { headers, queryParams, authSummary: 'No authentication' };

    case 'bearer': {
      const token = secrets.bearer_token || secrets.api_key || secrets.client_secret;
      if (!token) {
        throw new Error('Missing vaulted "bearer_token" secret for Bearer authentication.');
      }
      headers.Authorization = `Bearer ${token}`;
      return { headers, queryParams, authSummary: 'Bearer Token (Vault)' };
    }

    case 'api_key_header': {
      const key = secrets.api_key || secrets.bearer_token;
      if (!key) {
        throw new Error('Missing vaulted "api_key" secret for API Key Header authentication.');
      }
      const headerName = authConfig.headerName?.trim() || 'X-API-Key';
      const prefix = authConfig.headerPrefix ?? '';
      headers[headerName] = `${prefix}${key}`;
      return { headers, queryParams, authSummary: `API Key Header (${headerName})` };
    }

    case 'api_key_query': {
      const key = secrets.api_key || secrets.bearer_token;
      if (!key) {
        throw new Error('Missing vaulted "api_key" secret for API Key Query authentication.');
      }
      const paramName = authConfig.queryParamName?.trim() || 'api_key';
      queryParams[paramName] = key;
      return { headers, queryParams, authSummary: `API Key Query (?${paramName}=...)` };
    }

    case 'basic': {
      const username = authConfig.username?.trim();
      const password = secrets.basic_password || secrets.api_key;
      if (!username || !password) {
        throw new Error('Basic authentication requires both username and vaulted "basic_password".');
      }
      const encoded = Buffer.from(`${username}:${password}`, 'utf8').toString('base64');
      headers.Authorization = `Basic ${encoded}`;
      return { headers, queryParams, authSummary: `Basic Auth (${username})` };
    }

    case 'oauth2_client_credentials': {
      const cacheKey = `${tenantId}:${systemId}`;
      const cached = oauthTokenCache.get(cacheKey);
      if (cached && cached.expiresAtMs - 60_000 > Date.now()) {
        headers.Authorization = `Bearer ${cached.accessToken}`;
        return {
          headers,
          queryParams,
          tokenExpiresAt: cached.expiresAtMs,
          authSummary: 'OAuth 2.0 Client Credentials (Cached Token)',
        };
      }

      const tokenUrl =
        authConfig.tokenUrl?.trim() ||
        (authConfig.entraTenantId?.trim()
          ? `https://login.microsoftonline.com/${encodeURIComponent(
              authConfig.entraTenantId.trim()
            )}/oauth2/v2.0/token`
          : '');
      const clientId = authConfig.clientId?.trim();
      const clientSecret = secrets.client_secret;
      const scope = authConfig.scope?.trim() || 'https://graph.microsoft.com/.default';

      if (!tokenUrl || !clientId || !clientSecret) {
        throw new Error(
          'OAuth 2.0 Client Credentials requires tokenUrl (or entraTenantId), clientId, and vaulted "client_secret".'
        );
      }

      const form = new URLSearchParams();
      form.set('grant_type', 'client_credentials');
      form.set('client_id', clientId);
      form.set('client_secret', clientSecret);
      if (scope) form.set('scope', scope);

      const tokenRes = await executeHttpRequest({
        method: 'POST',
        url: tokenUrl,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
        allowPrivateNetwork,
        fetchImpl,
      });

      const payload = (tokenRes.json ?? {}) as Record<string, unknown>;
      if (!tokenRes.ok || typeof payload.access_token !== 'string') {
        const errDesc = String(
          payload.error_description ?? payload.error ?? tokenRes.rawText.slice(0, 220)
        );
        throw new Error(`OAuth 2.0 token acquisition failed (HTTP ${tokenRes.status}): ${errDesc}`);
      }

      const expiresInSecs = Number(payload.expires_in ?? 3599);
      const expiresAtMs = Date.now() + Math.max(60, expiresInSecs) * 1000;
      oauthTokenCache.set(cacheKey, {
        accessToken: payload.access_token,
        expiresAtMs,
      });

      headers.Authorization = `Bearer ${payload.access_token}`;
      return {
        headers,
        queryParams,
        tokenExpiresAt: expiresAtMs,
        authSummary: `OAuth 2.0 Client Credentials (${new URL(tokenUrl).host})`,
      };
    }
  }
}

const SENSITIVE_KEY_RE =
  /(password|secret|token|authorization|api[_-]?key|credential|private[_-]?key|access_token)/i;

/**
 * Deeply redacts sensitive properties before saving request/response snapshots to DB or logs.
 */
export function redactSecretsInObject(value: unknown, depth = 0): unknown {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 50).map((item) => redactSecretsInObject(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_RE.test(k) && (typeof v !== 'object' || v === null)) {
        out[k] = '••••••••(redacted)';
      } else {
        out[k] = redactSecretsInObject(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}
