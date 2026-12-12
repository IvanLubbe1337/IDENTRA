import type { ServerResponse } from 'node:http';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, isDatabaseConfigured } from '../db/client';
import {
  accessReviews,
  accounts,
  appUsers,
  auditLogs,
  governanceFindings,
  identities,
  importRuns,
  orgUnits,
  provisioningJobs,
  resourceAssignments,
  resources,
  systems,
  systemSecrets,
  tenants,
} from '../db/schema';
import { createAndMaybeExecuteProvisioningJob } from '../connectors/provisioningEngine';
import { getQueryParam, readJsonBody, sendJson, type ApiRequest } from '../http';
import {
  checkRateLimit,
  clearSession,
  createSession,
  requireAccess,
  resolveAuthContext,
  verifyPassword,
} from '../security/auth';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(200),
  tenantSlug: z.string().optional().default('demo-sandbox'),
});

const bulkReviewsSchema = z.object({
  reviewIds: z.array(z.string().uuid()).min(1).max(10_000),
  decision: z.enum(['Approved', 'Revoked', 'AI-Recommended', 'Pending', 'Reassign']),
  reason: z.string().min(2).max(500),
  skipHighRisk: z.boolean().optional().default(false),
  newReviewer: z.string().max(120).optional(),
});

const bulkFindingsSchema = z.object({
  findingIds: z.array(z.string().uuid()).min(1).max(10_000),
  action: z.enum([
    'remediate',
    'mitigate',
    'exception',
    'compensating-control',
    'risk-accepted',
    'assign-steward',
  ]),
  reason: z.string().min(2).max(500),
  exceptionDays: z.number().int().min(1).max(365).optional().default(90),
  compensatingControl: z.string().max(240).optional(),
  stewardName: z.string().max(120).optional(),
});

const adoptAccountSchema = z.object({
  accountId: z.string().uuid(),
  action: z.enum(['correlate', 'promote', 'quarantine']),
  identityId: z.string().uuid().optional(),
  displayName: z.string().max(120).optional(),
  email: z.string().email().optional(),
  department: z.string().max(120).optional(),
});

export async function handleHealth(_req: ApiRequest, res: ServerResponse): Promise<void> {
  if (!isDatabaseConfigured()) {
    sendJson(res, 200, {
      status: 'unconfigured',
      database: false,
      message: 'DATABASE_URL not set — frontend will run in local POC fallback mode.',
    });
    return;
  }
  const started = Date.now();
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    sendJson(res, 200, {
      status: 'ok',
      database: true,
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    sendJson(res, 503, {
      status: 'error',
      database: false,
      error: err instanceof Error ? err.message : 'Database connection failed',
    });
  }
}

export async function handleAuthLogin(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (!checkRateLimit(req, 'auth-login', 15, 60_000)) {
    sendJson(res, 429, { error: 'Too many sign-in attempts. Wait 60 seconds and retry.' });
    return;
  }

  const body = await readJsonBody(req);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Invalid email or password format.' });
    return;
  }

  const db = getDb();
  const [tenant] = await db
    .select()
    .from(tenants)
    .where(eq(tenants.slug, parsed.data.tenantSlug))
    .limit(1);

  if (!tenant) {
    sendJson(res, 401, { error: 'Invalid credentials.' });
    return;
  }

  const [user] = await db
    .select()
    .from(appUsers)
    .where(
      and(
        eq(appUsers.tenantId, tenant.id),
        eq(appUsers.email, parsed.data.email.toLowerCase())
      )
    )
    .limit(1);

  if (!user || !user.active || !verifyPassword(parsed.data.password, user.passwordHash)) {
    sendJson(res, 401, { error: 'Invalid credentials.' });
    return;
  }

  await createSession(user.id, tenant.id, res);
  await db
    .update(appUsers)
    .set({ lastLoginAt: new Date() })
    .where(eq(appUsers.id, user.id));

  sendJson(res, 200, {
    user: {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      role: user.role,
    },
    tenant: {
      id: tenant.id,
      slug: tenant.slug,
      name: tenant.name,
      isDemo: tenant.isDemo,
    },
  });
}

export async function handleAuthLogout(req: ApiRequest, res: ServerResponse): Promise<void> {
  await clearSession(req, res);
  sendJson(res, 200, { ok: true });
}

export async function handleAuthMe(req: ApiRequest, res: ServerResponse): Promise<void> {
  if (!isDatabaseConfigured()) {
    sendJson(res, 200, { databaseConfigured: false, user: null, tenant: null });
    return;
  }
  const ctx = await resolveAuthContext(req);
  const db = getDb();
  const availableTenants = await db
    .select({ id: tenants.id, slug: tenants.slug, name: tenants.name, isDemo: tenants.isDemo })
    .from(tenants);

  sendJson(res, 200, {
    databaseConfigured: true,
    user: ctx?.user ?? null,
    tenant: ctx
      ? {
          id: ctx.tenantId,
          slug: ctx.tenantSlug,
          name: ctx.tenantName,
          isDemo: ctx.isDemoTenant,
        }
      : null,
    effectiveRole: ctx?.effectiveRole ?? 'demo_readonly',
    availableTenants,
  });
}

/**
 * Single fast hydration endpoint that loads the Core Spine from PostgreSQL
 * for the active tenant so all Demo views reflect live persisted records.
 */
export async function handleBootstrap(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const db = getDb();
  const tid = ctx.tenantId;

  const [
    sysRows,
    secretMetaRows,
    identityRows,
    ouRows,
    accountRows,
    resourceRows,
    assignmentRows,
    importRows,
    reviewRows,
    findingRows,
    auditRows,
    provJobRows,
  ] = await Promise.all([
    db.select().from(systems).where(eq(systems.tenantId, tid)),
    db
      .select({
        systemId: systemSecrets.systemId,
        secretKey: systemSecrets.secretKey,
        vaultRef: systemSecrets.vaultRef,
        maskedPreview: systemSecrets.maskedPreview,
        rotatedAt: systemSecrets.rotatedAt,
      })
      .from(systemSecrets)
      .where(eq(systemSecrets.tenantId, tid)),
    db.select().from(identities).where(eq(identities.tenantId, tid)).limit(500),
    db.select().from(orgUnits).where(eq(orgUnits.tenantId, tid)).limit(300),
    db.select().from(accounts).where(eq(accounts.tenantId, tid)).limit(1000),
    db.select().from(resources).where(eq(resources.tenantId, tid)).limit(1000),
    db.select().from(resourceAssignments).where(eq(resourceAssignments.tenantId, tid)).limit(1500),
    db
      .select()
      .from(importRuns)
      .where(eq(importRuns.tenantId, tid))
      .orderBy(desc(importRuns.startedAt))
      .limit(100),
    db
      .select()
      .from(accessReviews)
      .where(eq(accessReviews.tenantId, tid))
      .orderBy(desc(accessReviews.triggeredAt))
      .limit(500),
    db
      .select()
      .from(governanceFindings)
      .where(eq(governanceFindings.tenantId, tid))
      .orderBy(desc(governanceFindings.detectedAt))
      .limit(500),
    db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.tenantId, tid))
      .orderBy(desc(auditLogs.createdAt))
      .limit(100),
    db
      .select()
      .from(provisioningJobs)
      .where(eq(provisioningJobs.tenantId, tid))
      .orderBy(desc(provisioningJobs.createdAt))
      .limit(200),
  ]);

  const secretsBySys = new Map<string, typeof secretMetaRows>();
  for (const row of secretMetaRows) {
    const arr = secretsBySys.get(row.systemId) ?? [];
    arr.push(row);
    secretsBySys.set(row.systemId, arr);
  }

  sendJson(res, 200, {
    tenant: {
      id: ctx.tenantId,
      slug: ctx.tenantSlug,
      name: ctx.tenantName,
      isDemo: ctx.isDemoTenant,
    },
    user: ctx.user,
    effectiveRole: ctx.effectiveRole,
    systems: sysRows.map((s) => ({ ...s, secretsMeta: secretsBySys.get(s.id) ?? [] })),
    identities: identityRows,
    orgUnits: ouRows,
    accounts: accountRows,
    resources: resourceRows,
    assignments: assignmentRows,
    importRuns: importRows,
    accessReviews: reviewRows,
    findings: findingRows,
    auditLogs: auditRows,
    provisioningJobs: provJobRows,
  });
}

export async function handleListReviews(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const page = Math.max(1, Number.parseInt(getQueryParam(req, 'page') ?? '1', 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(getQueryParam(req, 'pageSize') ?? '25', 10) || 25)
  );
  const decision = getQueryParam(req, 'decision');
  const risk = getQueryParam(req, 'risk');

  const conditions = [eq(accessReviews.tenantId, ctx.tenantId)];
  if (decision && ['Pending', 'Approved', 'Revoked'].includes(decision)) {
    conditions.push(eq(accessReviews.decision, decision as 'Pending' | 'Approved' | 'Revoked'));
  }
  if (risk && ['High', 'Medium', 'Low'].includes(risk)) {
    conditions.push(eq(accessReviews.risk, risk));
  }

  const db = getDb();
  const whereClause = and(...conditions);

  const [rows, [{ count }]] = await Promise.all([
    db
      .select()
      .from(accessReviews)
      .where(whereClause)
      .orderBy(desc(accessReviews.triggeredAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(accessReviews)
      .where(whereClause),
  ]);

  sendJson(res, 200, { page, pageSize, total: count, items: rows });
}

export async function handleBulkReviews(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'reviewer', allowDemoWrite: true });
  if (!ctx) return;

  const parsed = bulkReviewsSchema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Invalid bulk review payload', details: parsed.error.flatten() });
    return;
  }

  const { reviewIds, decision, reason, skipHighRisk, newReviewer } = parsed.data;
  const db = getDb();
  const batchCode = `BATCH-ATTEST-${String(Date.now()).slice(-4)}`;
  const actor = ctx.user?.displayName ?? 'Demo Reviewer';

  let updatedCount = 0;

  if (decision === 'Reassign') {
    if (!newReviewer) {
      sendJson(res, 400, { error: 'newReviewer is required for Reassign.' });
      return;
    }
    const resRows = await db
      .update(accessReviews)
      .set({ reviewer: newReviewer })
      .where(and(eq(accessReviews.tenantId, ctx.tenantId), inArray(accessReviews.id, reviewIds)))
      .returning({ id: accessReviews.id });
    updatedCount = resRows.length;
  } else if (decision === 'AI-Recommended') {
    const resRows = await db
      .update(accessReviews)
      .set({
        decision: sql`CASE WHEN ${accessReviews.aiRecommendation} = 'Approve' THEN 'Approved'::review_decision ELSE 'Revoked'::review_decision END`,
        decidedBy: `${actor} (${batchCode})`,
        decidedAt: new Date(),
        decisionReason: `${reason} [${batchCode}]`,
      })
      .where(and(eq(accessReviews.tenantId, ctx.tenantId), inArray(accessReviews.id, reviewIds)))
      .returning({ id: accessReviews.id });
    updatedCount = resRows.length;
  } else {
    const conds = [
      eq(accessReviews.tenantId, ctx.tenantId),
      inArray(accessReviews.id, reviewIds),
    ];
    if (skipHighRisk && decision === 'Approved') {
      conds.push(sql`${accessReviews.risk} <> 'High'`);
    }
    const resRows = await db
      .update(accessReviews)
      .set({
        decision,
        decidedBy: decision === 'Pending' ? null : `${actor} (${batchCode})`,
        decidedAt: decision === 'Pending' ? null : new Date(),
        decisionReason: decision === 'Pending' ? null : `${reason} [${batchCode}]`,
      })
      .where(and(...conds))
      .returning({
        id: accessReviews.id,
        identityId: accessReviews.identityId,
        identityName: accessReviews.identityName,
        application: accessReviews.application,
        roleOrEntitlement: accessReviews.roleOrEntitlement,
        technicalId: accessReviews.technicalId,
      });
    updatedCount = resRows.length;

    // Auto-enqueue Revoke Entitlement provisioning jobs for onboarded API / Entra / SCIM systems
    if (decision === 'Revoked' && resRows.length > 0) {
      const apiSystems = await db
        .select()
        .from(systems)
        .where(eq(systems.tenantId, ctx.tenantId));
      const apiSysByName = new Map(
        apiSystems
          .filter(
            (s) =>
              (s.connectorType === 'entra-id' ||
                s.connectorType === 'scim' ||
                s.connectorType === 'rest-api') &&
              s.provisioningMode !== 'Read-Only Import'
          )
          .map((s) => [s.name.toLowerCase(), s])
      );

      for (const rev of resRows.slice(0, 25)) {
        const matchedSys = apiSysByName.get(rev.application.toLowerCase());
        if (!matchedSys) continue;
        try {
          const [matchedAcc] = rev.identityId
            ? await db
                .select()
                .from(accounts)
                .where(
                  and(
                    eq(accounts.tenantId, ctx.tenantId),
                    eq(accounts.systemId, matchedSys.id),
                    eq(accounts.identityId, rev.identityId)
                  )
                )
                .limit(1)
            : [];
          const [matchedRes] = await db
            .select()
            .from(resources)
            .where(
              and(
                eq(resources.tenantId, ctx.tenantId),
                eq(resources.systemId, matchedSys.id),
                eq(resources.name, rev.roleOrEntitlement)
              )
            )
            .limit(1);

          await createAndMaybeExecuteProvisioningJob(db, {
            tenantId: ctx.tenantId,
            systemId: matchedSys.id,
            operation: 'Revoke Entitlement',
            identityId: rev.identityId,
            accountId: matchedAcc?.id ?? null,
            resourceId: matchedRes?.id ?? null,
            identityOverride: { displayName: rev.identityName },
            resourceExternalIdOverride: matchedRes?.externalId ?? rev.technicalId,
            targetObjectName: rev.roleOrEntitlement,
            triggeredBy: `Access Review Revocation (${batchCode})`,
            actorName: actor,
            actorUserId: ctx.user?.id ?? null,
          });
        } catch {
          // Best-effort enqueue so review certification batch never fails on downstream connector error
        }
      }
    }
  }

  await db.insert(auditLogs).values({
    tenantId: ctx.tenantId,
    actor,
    actorUserId: ctx.user?.id ?? null,
    processTag: 'ATTEST-BATCH',
    tone: decision === 'Revoked' ? 'amber' : 'emerald',
    action: `${batchCode}: ${decision} applied to ${updatedCount} access review(s) in PostgreSQL. Reason: ${reason}`,
    target: `${updatedCount} Attestations`,
    batchCode,
  });

  sendJson(res, 200, { batchCode, updatedCount });
}

export async function handleListFindings(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const page = Math.max(1, Number.parseInt(getQueryParam(req, 'page') ?? '1', 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(getQueryParam(req, 'pageSize') ?? '25', 10) || 25)
  );
  const kind = getQueryParam(req, 'kind');
  const status = getQueryParam(req, 'status');

  const conds = [eq(governanceFindings.tenantId, ctx.tenantId)];
  if (kind === 'assurance' || kind === 'sod') {
    conds.push(eq(governanceFindings.findingKind, kind));
  }
  if (
    status &&
    ['Open', 'Resolved', 'Mitigated', 'Compensating Control', 'Risk Accepted', 'Exception Approved'].includes(
      status
    )
  ) {
    conds.push(
      eq(
        governanceFindings.status,
        status as
          | 'Open'
          | 'Resolved'
          | 'Mitigated'
          | 'Compensating Control'
          | 'Risk Accepted'
          | 'Exception Approved'
      )
    );
  }

  const db = getDb();
  const whereClause = and(...conds);
  const [rows, [{ count }]] = await Promise.all([
    db
      .select()
      .from(governanceFindings)
      .where(whereClause)
      .orderBy(desc(governanceFindings.detectedAt))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(governanceFindings)
      .where(whereClause),
  ]);

  sendJson(res, 200, { page, pageSize, total: count, items: rows });
}

export async function handleBulkFindings(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'reviewer', allowDemoWrite: true });
  if (!ctx) return;

  const parsed = bulkFindingsSchema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Invalid bulk findings payload', details: parsed.error.flatten() });
    return;
  }

  const { findingIds, action, reason, exceptionDays, compensatingControl, stewardName } =
    parsed.data;
  const db = getDb();
  const batchCode = `GOV-BATCH-${String(Date.now()).slice(-4)}`;
  const expiryIso = new Date(Date.now() + exceptionDays * 86_400_000).toISOString().slice(0, 10);
  const actor = ctx.user?.displayName ?? 'Demo Administrator';

  const statusMap = {
    remediate: 'Resolved' as const,
    mitigate: 'Mitigated' as const,
    exception: 'Exception Approved' as const,
    'compensating-control': 'Compensating Control' as const,
    'risk-accepted': 'Risk Accepted' as const,
  };

  const patch =
    action === 'assign-steward'
      ? {
          assignedSteward: stewardName ?? actor,
          resolutionNote: `Assigned to ${stewardName ?? actor} (${batchCode}) — ${reason}`,
        }
      : {
          status: statusMap[action],
          compensatingControl:
            action === 'compensating-control' ? compensatingControl ?? null : undefined,
          exceptionExpiry:
            action === 'exception' || action === 'risk-accepted' ? expiryIso : undefined,
          resolutionNote: `${reason} [${batchCode}]`,
          resolvedAt: new Date(),
        };

  const updated = await db
    .update(governanceFindings)
    .set(patch)
    .where(
      and(eq(governanceFindings.tenantId, ctx.tenantId), inArray(governanceFindings.id, findingIds))
    )
    .returning({ id: governanceFindings.id });

  await db.insert(auditLogs).values({
    tenantId: ctx.tenantId,
    actor,
    actorUserId: ctx.user?.id ?? null,
    processTag: 'GOV-BATCH',
    tone: action === 'remediate' || action === 'mitigate' ? 'emerald' : 'sky',
    action: `${batchCode}: Applied "${action}" to ${updated.length} governance finding(s). Reason: ${reason}`,
    target: `${updated.length} Governance Findings`,
    batchCode,
  });

  sendJson(res, 200, { batchCode, updatedCount: updated.length });
}

export async function handleAdoptAccount(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const parsed = adoptAccountSchema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    sendJson(res, 400, { error: 'Invalid adoption payload', details: parsed.error.flatten() });
    return;
  }

  const db = getDb();
  const [acc] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.id, parsed.data.accountId), eq(accounts.tenantId, ctx.tenantId)))
    .limit(1);

  if (!acc) {
    sendJson(res, 404, { error: 'Account not found.' });
    return;
  }

  if (parsed.data.action === 'quarantine') {
    await db
      .update(accounts)
      .set({ status: 'quarantined', riskScore: 10, updatedAt: new Date() })
      .where(eq(accounts.id, acc.id));
  } else if (parsed.data.action === 'correlate' && parsed.data.identityId) {
    await db
      .update(accounts)
      .set({
        identityId: parsed.data.identityId,
        correlationState: 'correlated',
        orphanReason: null,
        riskScore: 15,
        updatedAt: new Date(),
      })
      .where(eq(accounts.id, acc.id));
  } else if (parsed.data.action === 'promote') {
    const [newIdentity] = await db
      .insert(identities)
      .values({
        tenantId: ctx.tenantId,
        identityKind: acc.accountCategory === 'service_account' ? 'non_human' : 'employee',
        externalKey: `adopted:${acc.accountName.toLowerCase()}:${Date.now()}`,
        displayName: parsed.data.displayName ?? acc.accountName,
        email: parsed.data.email ?? acc.upn,
        upn: acc.upn,
        department: parsed.data.department ?? 'Adopted Accounts',
        title: 'Adopted Identity',
        jmlStatus: 'Active',
        riskScore: 18,
      })
      .returning();

    await db
      .update(accounts)
      .set({
        identityId: newIdentity.id,
        correlationState: 'correlated',
        orphanReason: null,
        riskScore: 15,
        updatedAt: new Date(),
      })
      .where(eq(accounts.id, acc.id));
  }

  await db.insert(auditLogs).values({
    tenantId: ctx.tenantId,
    actor: ctx.user?.displayName ?? 'Demo Administrator',
    actorUserId: ctx.user?.id ?? null,
    processTag: 'ORPHAN-ADOPT',
    tone: 'emerald',
    action: `Executed "${parsed.data.action}" on orphaned account ${acc.accountName}.`,
    target: acc.accountName,
  });

  sendJson(res, 200, { ok: true });
}

export async function handleRevokeAssignment(
  req: ApiRequest,
  res: ServerResponse,
  assignmentId: string
): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const db = getDb();
  const [updated] = await db
    .update(resourceAssignments)
    .set({ reconciledState: 'revoked', updatedAt: new Date() })
    .where(
      and(
        eq(resourceAssignments.id, assignmentId),
        eq(resourceAssignments.tenantId, ctx.tenantId)
      )
    )
    .returning();

  if (!updated) {
    sendJson(res, 404, { error: 'Assignment not found.' });
    return;
  }

  let provisioningJobId: string | null = null;
  const [sys] = await db
    .select()
    .from(systems)
    .where(and(eq(systems.id, updated.systemId), eq(systems.tenantId, ctx.tenantId)))
    .limit(1);

  if (
    sys &&
    (sys.connectorType === 'entra-id' ||
      sys.connectorType === 'scim' ||
      sys.connectorType === 'rest-api') &&
    sys.provisioningMode !== 'Read-Only Import'
  ) {
    try {
      const provRes = await createAndMaybeExecuteProvisioningJob(db, {
        tenantId: ctx.tenantId,
        systemId: sys.id,
        operation: 'Revoke Entitlement',
        identityId: updated.identityId,
        accountId: updated.accountId,
        resourceId: updated.resourceId,
        triggeredBy: 'Direct Assignment Revocation',
        actorName: ctx.user?.displayName ?? 'Demo Administrator',
        actorUserId: ctx.user?.id ?? null,
      });
      provisioningJobId = provRes.job.id;
    } catch {
      // Keep local assignment revocation even if outbound provisioning fails
    }
  }

  await db.insert(auditLogs).values({
    tenantId: ctx.tenantId,
    actor: ctx.user?.displayName ?? 'Demo Administrator',
    actorUserId: ctx.user?.id ?? null,
    processTag: 'DRIFT-REVOKE',
    tone: 'amber',
    action: `Revoked direct resource assignment (${assignmentId}).`,
    target: assignmentId,
  });

  sendJson(res, 200, { assignment: updated, provisioningJobId });
}

export async function handleListImports(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const db = getDb();
  const rows = await db
    .select({
      run: importRuns,
      systemName: systems.name,
      connectorType: systems.connectorType,
    })
    .from(importRuns)
    .innerJoin(systems, eq(importRuns.systemId, systems.id))
    .where(eq(importRuns.tenantId, ctx.tenantId))
    .orderBy(desc(importRuns.startedAt))
    .limit(100);

  sendJson(res, 200, {
    imports: rows.map((r) => ({
      ...r.run,
      systemName: r.systemName,
      connectorType: r.connectorType,
    })),
  });
}

export async function handleListAuditLogs(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const db = getDb();
  const rows = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.tenantId, ctx.tenantId))
    .orderBy(desc(auditLogs.createdAt))
    .limit(200);

  sendJson(res, 200, { auditLogs: rows });
}
