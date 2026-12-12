import dns from 'node:dns/promises';
import net from 'node:net';

export interface OutboundHttpRequest {
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  maxRetries?: number;
  allowPrivateNetwork?: boolean;
  /** Optional custom fetch implementation for unit testing */
  fetchImpl?: typeof fetch;
}

export interface OutboundHttpResponse {
  ok: boolean;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  json: unknown;
  rawText: string;
  durationMs: number;
  attempts: number;
}

const MAX_RESPONSE_BYTES = 10 * 1024 * 1024; // 10 MB safety cap
const MAX_REDIRECTS = 3;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number.parseInt(p, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateIpv6(ip: string): boolean {
  const lower = ip.toLowerCase();
  if (lower === '::1' || lower === '::') return true;
  if (lower.startsWith('fe80:') || lower.startsWith('fc') || lower.startsWith('fd')) return true;
  // IPv4-mapped IPv6 ::ffff:127.0.0.1
  if (lower.startsWith('::ffff:')) {
    const v4 = lower.slice('::ffff:'.length);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
  }
  return false;
}

export function isPrivateIpAddress(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateIpv4(ip);
  if (net.isIPv6(ip)) return isPrivateIpv6(ip);
  return true;
}

/**
 * Enforces HTTPS and blocks SSRF targets (cloud metadata 169.254.169.254, loopback, RFC 1918)
 * unless `IDENTRA_ALLOW_PRIVATE_CONNECTORS=true` is explicitly configured for on-prem hosting.
 */
export async function assertSafeOutboundUrl(
  rawUrl: string,
  options?: { allowPrivateNetwork?: boolean; skipDnsLookup?: boolean }
): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid connector URL: "${rawUrl}"`);
  }

  const envAllowsPrivate = process.env.IDENTRA_ALLOW_PRIVATE_CONNECTORS === 'true';
  const allowPrivate = Boolean(options?.allowPrivateNetwork && envAllowsPrivate);

  if (parsed.protocol !== 'https:') {
    if (parsed.protocol === 'http:' && allowPrivate) {
      // Permitted only when both env & system explicitly allow private on-prem HTTP
    } else {
      throw new Error(
        `Connector URL must use HTTPS (received "${parsed.protocol}"). Set IDENTRA_ALLOW_PRIVATE_CONNECTORS=true on-prem to allow internal HTTP.`
      );
    }
  }

  if (parsed.username || parsed.password) {
    throw new Error('Connector URL must not embed credentials directly in the URL.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!host) {
    throw new Error('Connector URL hostname is empty.');
  }

  if (!allowPrivate) {
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.internal') ||
      host === 'metadata.google.internal'
    ) {
      throw new Error(
        `SSRF Guard blocked private/internal host "${host}". Set IDENTRA_ALLOW_PRIVATE_CONNECTORS=true for on-prem internal APIs.`
      );
    }

    if (net.isIP(host)) {
      if (isPrivateIpAddress(host)) {
        throw new Error(`SSRF Guard blocked private/reserved IP address "${host}".`);
      }
      return parsed;
    }

    if (!options?.skipDnsLookup) {
      const addresses = await dns.lookup(host, { all: true }).catch(() => {
        throw new Error(`DNS resolution failed for connector host "${host}".`);
      });
      if (addresses.length === 0) {
        throw new Error(`No DNS records found for connector host "${host}".`);
      }
      for (const addr of addresses) {
        if (isPrivateIpAddress(addr.address)) {
          throw new Error(
            `SSRF Guard blocked host "${host}" resolving to private IP "${addr.address}".`
          );
        }
      }
    }
  }

  return parsed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfterMs(headerValue: string | null): number | null {
  if (!headerValue) return null;
  const secs = Number(headerValue);
  if (!Number.isNaN(secs) && secs >= 0) {
    return Math.min(secs * 1000, 10_000);
  }
  const dateMs = Date.parse(headerValue);
  if (!Number.isNaN(dateMs)) {
    return Math.min(Math.max(0, dateMs - Date.now()), 10_000);
  }
  return null;
}

export async function executeHttpRequest(
  req: OutboundHttpRequest
): Promise<OutboundHttpResponse> {
  const fetchFn = req.fetchImpl ?? globalThis.fetch;
  const skipDnsLookup = Boolean(req.fetchImpl);
  const timeoutMs = req.timeoutMs ?? 15_000;
  const maxRetries = req.maxRetries ?? 2;
  const startedAt = Date.now();

  let currentUrl = (
    await assertSafeOutboundUrl(req.url, {
      allowPrivateNetwork: req.allowPrivateNetwork,
      skipDnsLookup,
    })
  ).toString();

  const headers: Record<string, string> = {
    Accept: 'application/json, application/scim+json;q=0.9, */*;q=0.5',
    'User-Agent': 'IDENTRA-IGA-Connector/1.0',
    ...(req.headers ?? {}),
  };

  let serializedBody: string | undefined;
  if (req.body !== undefined && req.method !== 'GET') {
    if (typeof req.body === 'string') {
      serializedBody = req.body;
    } else {
      serializedBody = JSON.stringify(req.body);
      if (!Object.keys(headers).some((k) => k.toLowerCase() === 'content-type')) {
        headers['Content-Type'] = 'application/json';
      }
    }
  }

  let attempts = 0;
  let redirects = 0;

  while (true) {
    attempts += 1;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetchFn(currentUrl, {
        method: req.method,
        headers,
        body: serializedBody,
        redirect: 'manual',
        signal: controller.signal,
      });

      clearTimeout(timer);

      // Re-validate redirect locations through SSRF guard
      if (
        response.status >= 300 &&
        response.status < 400 &&
        response.headers.get('location') &&
        redirects < MAX_REDIRECTS
      ) {
        redirects += 1;
        const nextResolved = new URL(response.headers.get('location')!, currentUrl).toString();
        currentUrl = (
          await assertSafeOutboundUrl(nextResolved, {
            allowPrivateNetwork: req.allowPrivateNetwork,
            skipDnsLookup,
          })
        ).toString();
        continue;
      }

      // Retry transient 429 / 502 / 503 / 504 with exponential backoff
      if (
        (response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504) &&
        attempts <= maxRetries
      ) {
        const retryMs =
          parseRetryAfterMs(response.headers.get('retry-after')) ??
          Math.min(400 * 2 ** (attempts - 1), 5_000);
        await sleep(retryMs);
        continue;
      }

      const contentLength = Number(response.headers.get('content-length') ?? '0');
      if (contentLength > MAX_RESPONSE_BYTES) {
        throw new Error(`Connector response exceeded 10MB safety cap (${contentLength} bytes).`);
      }

      const rawText = await response.text();
      if (Buffer.byteLength(rawText, 'utf8') > MAX_RESPONSE_BYTES) {
        throw new Error('Connector response body exceeded 10MB safety cap.');
      }

      let json: unknown = null;
      if (rawText.trim().length > 0) {
        try {
          json = JSON.parse(rawText);
        } catch {
          json = null;
        }
      }

      const responseHeaders: Record<string, string> = {};
      response.headers.forEach((value, key) => {
        responseHeaders[key.toLowerCase()] = value;
      });

      return {
        ok: response.ok,
        status: response.status,
        statusText: response.statusText,
        headers: responseHeaders,
        json,
        rawText,
        durationMs: Date.now() - startedAt,
        attempts,
      };
    } catch (err) {
      clearTimeout(timer);
      if (attempts <= maxRetries && err instanceof Error && err.name !== 'AbortError') {
        // Only retry network errors, not SSRF / validation errors
        if (err.message.includes('SSRF Guard') || err.message.includes('must use HTTPS')) {
          throw err;
        }
        await sleep(300 * attempts);
        continue;
      }
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(`Connector request timed out after ${timeoutMs}ms (${req.method} ${currentUrl}).`);
      }
      throw err;
    }
  }
}
