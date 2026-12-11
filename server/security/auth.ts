import crypto from 'node:crypto';
import type { ServerResponse } from 'node:http';
import { and, eq, gt } from 'drizzle-orm';
import { getDb } from '../db/client';
import { appUsers, sessions, tenants } from '../db/schema';
import { getClientIp, parseCookies, sendJson, type ApiRequest } from '../http';

export type AppRole = 'admin' | 'reviewer' | 'auditor' | 'demo_readonly';

export interface AuthContext {
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  isDemoTenant: boolean;
  user: {
    id: string;
    email: string;
    displayName: string;
    role: AppRole;
  } | null;
  effectiveRole: AppRole;
}

const SESSION_COOKIE_NAME = 'identra_session';
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const ROLE_WEIGHT: Record<AppRole, number> = {
  demo_readonly: 1,
  auditor: 2,
  reviewer: 3,
  admin: 4,
};

/* -------------------------------------------------------------------------- */
/* Password Hashing (Node built-in scrypt — zero native binary build issues)  */
/* -------------------------------------------------------------------------- */

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashSessionToken(rawToken: string): string {
  const secret = process.env.IDENTRA_SESSION_SECRET ?? 'identra-dev-session-secret';
  return crypto.createHmac('sha256', secret).update(rawToken).digest('hex');
}

export async function createSession(
  userId: string,
  tenantId: string,
  res: ServerResponse
): Promise<string> {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await db.insert(sessions).values({
    userId,
    tenantId,
    tokenHash,
    expiresAt,
  });

  const secureFlag = process.env.NODE_ENV === 'production' || process.env.VERCEL ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}${secureFlag}`
  );
  return rawToken;
}

export async function clearSession(req: ApiRequest, res: ServerResponse): Promise<void> {
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken) {
    const db = getDb();
    await db.delete(sessions).where(eq(sessions.tokenHash, hashSessionToken(rawToken)));
  }
  const secureFlag = process.env.NODE_ENV === 'production' || process.env.VERCEL ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secureFlag}`
  );
}

/* -------------------------------------------------------------------------- */
/* Sliding-Window Rate Limiter (protects Auth, Test Connection & Ingest)      */
/* -------------------------------------------------------------------------- */

const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  req: ApiRequest,
  bucketName: string,
  maxRequests = 60,
  windowMs = 60_000
): boolean {
  const key = `${bucketName}:${getClientIp(req)}`;
  const now = Date.now();
  const prev = rateBuckets.get(key) ?? [];
  const recent = prev.filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    rateBuckets.set(key, recent);
    return false;
  }
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Tenant & Session Resolution                                                */
/* -------------------------------------------------------------------------- */

export async function resolveAuthContext(req: ApiRequest): Promise<AuthContext | null> {
  const db = getDb();
  const cookies = parseCookies(req);
  const rawToken = cookies[SESSION_COOKIE_NAME];

  if (rawToken) {
    const tokenHash = hashSessionToken(rawToken);
    const rows = await db
      .select({
        sessionId: sessions.id,
        userId: appUsers.id,
        email: appUsers.email,
        displayName: appUsers.displayName,
        role: appUsers.role,
        active: appUsers.active,
        tenantId: tenants.id,
        tenantSlug: tenants.slug,
        tenantName: tenants.name,
        isDemoTenant: tenants.isDemo,
      })
      .from(sessions)
      .innerJoin(appUsers, eq(sessions.userId, appUsers.id))
      .innerJoin(tenants, eq(sessions.tenantId, tenants.id))
      .where(and(eq(sessions.tokenHash, tokenHash), gt(sessions.expiresAt, new Date())))
      .limit(1);

    if (rows[0] && rows[0].active) {
      return {
        tenantId: rows[0].tenantId,
        tenantSlug: rows[0].tenantSlug,
        tenantName: rows[0].tenantName,
        isDemoTenant: rows[0].isDemoTenant,
        user: {
          id: rows[0].userId,
          email: rows[0].email,
          displayName: rows[0].displayName,
          role: rows[0].role,
        },
        effectiveRole: rows[0].role,
      };
    }
  }

  // Fallback to public Demo Sandbox tenant if seeded
  const requestedSlug =
    typeof req.headers['x-identra-tenant'] === 'string'
      ? req.headers['x-identra-tenant'].trim()
      : 'demo-sandbox';

  const demoRows = await db
    .select()
    .from(tenants)
    .where(and(eq(tenants.slug, requestedSlug), eq(tenants.isDemo, true)))
    .limit(1);

  if (!demoRows[0]) {
    const anyDemo = await db.select().from(tenants).where(eq(tenants.isDemo, true)).limit(1);
    if (!anyDemo[0]) return null;
    return {
      tenantId: anyDemo[0].id,
      tenantSlug: anyDemo[0].slug,
      tenantName: anyDemo[0].name,
      isDemoTenant: true,
      user: null,
      // Demo sandbox allows interactive POC exploration; production/non-demo tenants require login
      effectiveRole: 'demo_readonly',
    };
  }

  return {
    tenantId: demoRows[0].id,
    tenantSlug: demoRows[0].slug,
    tenantName: demoRows[0].name,
    isDemoTenant: true,
    user: null,
    effectiveRole: 'demo_readonly',
  };
}

export async function requireAccess(
  req: ApiRequest,
  res: ServerResponse,
  options: {
    minRole?: AppRole;
    allowDemoWrite?: boolean;
  } = {}
): Promise<AuthContext | null> {
  const ctx = await resolveAuthContext(req);
  if (!ctx) {
    sendJson(res, 503, {
      error: 'Database is not seeded yet. Run `pnpm db:migrate && pnpm db:seed` first.',
    });
    return null;
  }

  const minRole = options.minRole ?? 'demo_readonly';

  // In the explicit Demo Sandbox tenant, allow interactive POC testing when allowDemoWrite=true
  if (ctx.isDemoTenant && options.allowDemoWrite && ctx.user === null) {
    return ctx;
  }

  if (ROLE_WEIGHT[ctx.effectiveRole] < ROLE_WEIGHT[minRole]) {
    sendJson(res, ctx.user ? 403 : 401, {
      error: ctx.user
        ? `Insufficient role (${ctx.effectiveRole}). Requires ${minRole} or higher.`
        : 'Authentication required. Sign in with an Admin account to perform this action.',
    });
    return null;
  }

  return ctx;
}
