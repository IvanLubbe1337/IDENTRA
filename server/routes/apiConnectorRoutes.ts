import type { ServerResponse } from 'node:http';
import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '../db/client';
import {
  auditLogs,
  provisioningJobs,
  systemMappings,
  systemObjectCategories,
  systems,
  systemSecrets,
} from '../db/schema';
import { getQueryParam, readJsonBody, sendJson, type ApiRequest } from '../http';
import { checkRateLimit, requireAccess } from '../security/auth';
import { encryptSecret } from '../security/vault';
import {
  clearCachedOAuthToken,
  loadDecryptedSystemSecrets,
  resolveConnectorAuth,
} from '../connectors/authResolver';
import { executeHttpRequest } from '../connectors/httpClient';
import { discoverJsonPaths } from '../connectors/jsonPath';
import { fetchPaginatedCollection } from '../connectors/paginator';
import {
  API_CONNECTOR_PRESETS,
  getPresetForConnectorType,
  resolveApiConnectorConfig,
} from '../connectors/presets';
import { runApiImportPipeline } from '../connectors/apiImportPipeline';
import {
  createAndMaybeExecuteProvisioningJob,
  discardProvisioningJob,
  executeExistingProvisioningJob,
} from '../connectors/provisioningEngine';

const categoryRuleSchema = z.object({
  priority: z.number().int().min(1).max(9999),
  name: z.string().min(1).max(160),
  description: z.string().max(400).optional().default(''),
  ldapObjectClass: z.string().min(1).max(100),
  predicatesJson: z
    .array(
      z.object({
        attribute: z.string().min(1).max(140),
        operator: z.enum([
          'equals',
          'not_equals',
          'contains',
          'starts_with',
          'ends_with',
          'exists',
          'not_exists',
          'bitmask_set',
          'bitmask_clear',
          'dn_under_ou',
          'regex',
        ]),
        value: z.string().max(300).optional(),
      })
    )
    .default([]),
  targetEntity: z.enum(['account', 'resource', 'org_unit', 'ignore']),
  categoryCode: z.string().min(1).max(64),
  defaultSensitivity: z.string().max(32).default('Standard'),
  autoCreateIdentity: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

const mappingRuleSchema = z.object({
  mappingScope: z.enum(['account', 'resource', 'assignment', 'org_unit', 'correlation']),
  sourceAttribute: z.string().min(1).max(160),
  targetField: z.string().min(1).max(120),
  direction: z.enum(['inbound', 'outbound', 'bidirectional']).default('inbound'),
  transformExpr: z.string().max(120).default('direct'),
  priority: z.number().int().min(1).max(9999).default(100),
  isAnchor: z.boolean().default(false),
  isSensitive: z.boolean().default(false),
  required: z.boolean().default(false),
});

const apiConfigPutSchema = z.object({
  configJson: z.record(z.unknown()),
  provisioningMode: z
    .enum(['Live Target Write', 'Simulation Mode (Dry-Run)', 'Read-Only Import'])
    .optional(),
  authoritativeSource: z.boolean().optional(),
  secrets: z
    .array(z.object({ key: z.string().min(1).max(64), value: z.string().min(1).max(4096) }))
    .optional()
    .default([]),
  categories: z.array(categoryRuleSchema).min(1).max(100),
  mappings: z.array(mappingRuleSchema).min(1).max(200),
});

const createProvJobSchema = z.object({
  systemId: z.string().uuid(),
  operation: z.enum([
    'Create Account',
    'Update Account',
    'Disable Account',
    'Enable Account',
    'Delete Account',
    'Grant Entitlement',
    'Revoke Entitlement',
  ]),
  identityId: z.string().uuid().optional().nullable(),
  accountId: z.string().uuid().optional().nullable(),
  resourceId: z.string().uuid().optional().nullable(),
  identityOverride: z
    .object({
      displayName: z.string().max(160).optional(),
      firstName: z.string().max(80).optional(),
      lastName: z.string().max(80).optional(),
      email: z.string().max(160).optional(),
      upn: z.string().max(160).optional(),
      employeeNumber: z.string().max(64).optional(),
      department: z.string().max(120).optional(),
      title: z.string().max(120).optional(),
    })
    .optional(),
  accountExternalIdOverride: z.string().max(256).optional(),
  resourceExternalIdOverride: z.string().max(256).optional(),
  targetObjectName: z.string().max(200).optional(),
  triggeredBy: z.string().max(160).optional().default('Provisioning Engine UI'),
  forceDryRun: z.boolean().optional().default(false),
});

export async function handleListApiPresets(req: ApiRequest, res: ServerResponse): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;
  sendJson(res, 200, { presets: Object.values(API_CONNECTOR_PRESETS) });
}

export async function handleGetApiConfig(
  req: ApiRequest,
  res: ServerResponse,
  systemId: string
): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const db = getDb();
  const [sysRows, cats, maps, secretsMeta] = await Promise.all([
    db
      .select()
      .from(systems)
      .where(and(eq(systems.id, systemId), eq(systems.tenantId, ctx.tenantId)))
      .limit(1),
    db
      .select()
      .from(systemObjectCategories)
      .where(
        and(
          eq(systemObjectCategories.systemId, systemId),
          eq(systemObjectCategories.tenantId, ctx.tenantId)
        )
      )
      .orderBy(asc(systemObjectCategories.priority)),
    db
      .select()
      .from(systemMappings)
      .where(
        and(eq(systemMappings.systemId, systemId), eq(systemMappings.tenantId, ctx.tenantId))
      )
      .orderBy(asc(systemMappings.priority)),
    db
      .select({
        secretKey: systemSecrets.secretKey,
        vaultRef: systemSecrets.vaultRef,
        maskedPreview: systemSecrets.maskedPreview,
        rotatedAt: systemSecrets.rotatedAt,
      })
      .from(systemSecrets)
      .where(
        and(eq(systemSecrets.systemId, systemId), eq(systemSecrets.tenantId, ctx.tenantId))
      ),
  ]);

  const sys = sysRows[0];
  if (!sys) {
    sendJson(res, 404, { error: 'System not found.' });
    return;
  }

  const preset = getPresetForConnectorType(sys.connectorType);
  const resolvedConfig = resolveApiConnectorConfig(sys.connectorType, sys.configJson);

  sendJson(res, 200, {
    system: sys,
    resolvedConfig,
    secretsMeta,
    categories: cats.length > 0 ? cats : preset.categories,
    mappings: maps.length > 0 ? maps : preset.mappings,
  });
}

export async function handlePutApiConfig(
  req: ApiRequest,
  res: ServerResponse,
  systemId: string
): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const parsed = apiConfigPutSchema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid API connector configuration payload',
      details: parsed.error.flatten(),
    });
    return;
  }

  const db = getDb();
  const [sys] = await db
    .select()
    .from(systems)
    .where(and(eq(systems.id, systemId), eq(systems.tenantId, ctx.tenantId)))
    .limit(1);

  if (!sys) {
    sendJson(res, 404, { error: 'System not found.' });
    return;
  }

  await db.transaction(async (tx) => {
    await tx
      .update(systems)
      .set({
        configJson: parsed.data.configJson,
        ...(parsed.data.provisioningMode ? { provisioningMode: parsed.data.provisioningMode } : {}),
        ...(parsed.data.authoritativeSource !== undefined
          ? { authoritativeSource: parsed.data.authoritativeSource }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(systems.id, systemId));

    // Upsert any newly provided vault secrets (AES-256-GCM encrypted with AAD)
    for (const sec of parsed.data.secrets) {
      const envelope = encryptSecret(sec.value, {
        tenantId: ctx.tenantId,
        systemId,
        secretKey: sec.key,
      });
      await tx
        .insert(systemSecrets)
        .values({
          tenantId: ctx.tenantId,
          systemId,
          secretKey: sec.key,
          vaultRef: `vault://${ctx.tenantSlug}/${sys.code.toLowerCase()}/${sec.key}`,
          ...envelope,
        })
        .onConflictDoUpdate({
          target: [systemSecrets.systemId, systemSecrets.secretKey],
          set: {
            ...envelope,
            rotatedAt: new Date(),
          },
        });
    }

    await tx
      .delete(systemObjectCategories)
      .where(eq(systemObjectCategories.systemId, systemId));
    await tx.insert(systemObjectCategories).values(
      parsed.data.categories.map((c) => ({
        tenantId: ctx.tenantId,
        systemId,
        ...c,
      }))
    );

    await tx.delete(systemMappings).where(eq(systemMappings.systemId, systemId));
    await tx.insert(systemMappings).values(
      parsed.data.mappings.map((m) => ({
        tenantId: ctx.tenantId,
        systemId,
        ...m,
      }))
    );

    await tx.insert(auditLogs).values({
      tenantId: ctx.tenantId,
      actor: ctx.user?.displayName ?? 'Demo Administrator',
      actorUserId: ctx.user?.id ?? null,
      processTag: 'API-CONFIG',
      tone: 'sky',
      action: `Saved ${sys.connectorType.toUpperCase()} configuration (${parsed.data.categories.length} categories, ${parsed.data.mappings.length} mappings, ${parsed.data.secrets.length} vaulted secret updates).`,
      target: sys.name,
    });
  });

  clearCachedOAuthToken(ctx.tenantId, systemId);
  sendJson(res, 200, { saved: true });
}

export async function testApiConnectorConnection(params: {
  tenantId: string;
  system: typeof systems.$inferSelect;
  overrideConfig?: Record<string, unknown>;
  overrideSecrets?: Record<string, string>;
}): Promise<{
  success: boolean;
  latencyMs: number;
  httpStatus?: number;
  authSummary?: string;
  endpointTested: string;
  samplePreview?: string;
  error?: string;
}> {
  const startedAt = Date.now();
  const db = getDb();
  const merged = { ...(params.system.configJson ?? {}), ...(params.overrideConfig ?? {}) };
  const cfg = resolveApiConnectorConfig(params.system.connectorType, merged);

  const cleanBase = cfg.baseUrl.replace(/\/+$/, '');
  const cleanTestPath = cfg.testEndpointPath.startsWith('/')
    ? cfg.testEndpointPath
    : `/${cfg.testEndpointPath}`;
  let testUrl = /^https?:\/\//i.test(cfg.testEndpointPath)
    ? cfg.testEndpointPath
    : `${cleanBase}${cleanTestPath}`;

  try {
    const dbSecrets = await loadDecryptedSystemSecrets(db, params.tenantId, params.system.id);
    const mergedSecrets = { ...dbSecrets, ...(params.overrideSecrets ?? {}) };

    // Always force a fresh token during explicit Test Connection
    clearCachedOAuthToken(params.tenantId, params.system.id);

    const auth = await resolveConnectorAuth({
      tenantId: params.tenantId,
      systemId: params.system.id,
      authConfig: cfg.auth,
      secrets: mergedSecrets,
      allowPrivateNetwork: cfg.allowPrivateNetwork,
    });

    if (Object.keys(auth.queryParams).length > 0) {
      const u = new URL(testUrl);
      for (const [k, v] of Object.entries(auth.queryParams)) {
        u.searchParams.set(k, v);
      }
      testUrl = u.toString();
    }

    const res = await executeHttpRequest({
      method: 'GET',
      url: testUrl,
      headers: auth.headers,
      timeoutMs: 12_000,
      maxRetries: 1,
      allowPrivateNetwork: cfg.allowPrivateNetwork,
    });

    if (!res.ok) {
      return {
        success: false,
        latencyMs: Date.now() - startedAt,
        httpStatus: res.status,
        authSummary: auth.authSummary,
        endpointTested: testUrl,
        error: `HTTP ${res.status} ${res.statusText}: ${res.rawText.slice(0, 260)}`,
      };
    }

    return {
      success: true,
      latencyMs: Date.now() - startedAt,
      httpStatus: res.status,
      authSummary: auth.authSummary,
      endpointTested: testUrl,
      samplePreview: res.rawText.slice(0, 240),
    };
  } catch (err) {
    return {
      success: false,
      latencyMs: Date.now() - startedAt,
      endpointTested: testUrl,
      error: err instanceof Error ? err.message : 'Connection test failed',
    };
  }
}

export async function handleDiscoverApiSchema(
  req: ApiRequest,
  res: ServerResponse,
  systemId: string
): Promise<void> {
  if (!checkRateLimit(req, 'api-discover', 20, 60_000)) {
    sendJson(res, 429, { error: 'Rate limit exceeded for schema discovery.' });
    return;
  }
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const db = getDb();
  const [sys] = await db
    .select()
    .from(systems)
    .where(and(eq(systems.id, systemId), eq(systems.tenantId, ctx.tenantId)))
    .limit(1);

  if (!sys) {
    sendJson(res, 404, { error: 'System not found.' });
    return;
  }

  const body = await readJsonBody<{
    sourceMode?: 'live_api' | 'sample_snapshot' | 'json_upload';
    overrideConfig?: Record<string, unknown>;
    uploadedPayload?: {
      accounts?: Record<string, unknown>[];
      resources?: Record<string, unknown>[];
    };
  }>(req);

  const sourceMode = body.sourceMode ?? 'sample_snapshot';
  const preset = getPresetForConnectorType(sys.connectorType);
  const cfg = resolveApiConnectorConfig(sys.connectorType, {
    ...(sys.configJson ?? {}),
    ...(body.overrideConfig ?? {}),
  });

  let sampleAccounts: Record<string, unknown>[] = [];
  let sampleResources: Record<string, unknown>[] = [];

  if (sourceMode === 'sample_snapshot') {
    sampleAccounts = preset.sampleSnapshot.accounts.slice(0, 5);
    sampleResources = preset.sampleSnapshot.resources.slice(0, 5);
  } else if (sourceMode === 'json_upload') {
    sampleAccounts = (body.uploadedPayload?.accounts ?? []).slice(0, 5);
    sampleResources = (body.uploadedPayload?.resources ?? []).slice(0, 5);
  } else {
    const secrets = await loadDecryptedSystemSecrets(db, ctx.tenantId, systemId);
    const auth = await resolveConnectorAuth({
      tenantId: ctx.tenantId,
      systemId,
      authConfig: cfg.auth,
      secrets,
      allowPrivateNetwork: cfg.allowPrivateNetwork,
    });

    if (cfg.importEndpoints.accounts.enabled) {
      const accRes = await fetchPaginatedCollection({
        baseUrl: cfg.baseUrl,
        endpointPath: cfg.importEndpoints.accounts.path,
        itemsPath: cfg.importEndpoints.accounts.itemsPath,
        pagination: 'none',
        pageSize: 5,
        maxPages: 1,
        maxRecords: 5,
        headers: auth.headers,
        queryParams: auth.queryParams,
        allowPrivateNetwork: cfg.allowPrivateNetwork,
      });
      sampleAccounts = accRes.items;
    }

    if (cfg.importEndpoints.resources.enabled) {
      const resRes = await fetchPaginatedCollection({
        baseUrl: cfg.baseUrl,
        endpointPath: cfg.importEndpoints.resources.path,
        itemsPath: cfg.importEndpoints.resources.itemsPath,
        pagination: 'none',
        pageSize: 5,
        maxPages: 1,
        maxRecords: 5,
        headers: auth.headers,
        queryParams: auth.queryParams,
        allowPrivateNetwork: cfg.allowPrivateNetwork,
      });
      sampleResources = resRes.items;
    }
  }

  sendJson(res, 200, {
    sourceMode,
    accountFields: discoverJsonPaths(sampleAccounts),
    resourceFields: discoverJsonPaths(sampleResources),
    sampleAccounts,
    sampleResources,
  });
}

export async function handleApiPreviewOrImport(
  req: ApiRequest,
  res: ServerResponse,
  systemId: string,
  dryRun: boolean
): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const body = await readJsonBody<{
    sourceMode?: 'live_api' | 'json_upload' | 'sample_snapshot';
    uploadedPayload?: {
      accounts?: Record<string, unknown>[];
      resources?: Record<string, unknown>[];
      assignments?: Record<string, unknown>[];
    };
    overrideConfig?: Record<string, unknown>;
    overrideCategories?: z.infer<typeof categoryRuleSchema>[];
    overrideMappings?: z.infer<typeof mappingRuleSchema>[];
  }>(req);

  const db = getDb();
  const result = await runApiImportPipeline(db, {
    tenantId: ctx.tenantId,
    systemId,
    sourceMode: body.sourceMode ?? 'sample_snapshot',
    actorName: ctx.user?.displayName ?? 'Demo Administrator',
    actorUserId: ctx.user?.id ?? null,
    dryRun,
    uploadedPayload: body.uploadedPayload,
    overrideConfig: body.overrideConfig,
    overrideCategories: body.overrideCategories,
    overrideMappings: body.overrideMappings,
  });

  sendJson(res, 200, result);
}

export async function handleListProvisioningJobs(
  req: ApiRequest,
  res: ServerResponse
): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'demo_readonly' });
  if (!ctx) return;

  const statusFilter = getQueryParam(req, 'status');
  const systemIdFilter = getQueryParam(req, 'systemId');

  const conds = [eq(provisioningJobs.tenantId, ctx.tenantId)];
  if (systemIdFilter) {
    conds.push(eq(provisioningJobs.systemId, systemIdFilter));
  }
  if (
    statusFilter &&
    ['Simulation Mode', 'Queued', 'In Progress', 'Completed', 'Failed', 'Discarded'].includes(
      statusFilter
    )
  ) {
    conds.push(
      eq(
        provisioningJobs.status,
        statusFilter as
          | 'Simulation Mode'
          | 'Queued'
          | 'In Progress'
          | 'Completed'
          | 'Failed'
          | 'Discarded'
      )
    );
  }

  const db = getDb();
  const rows = await db
    .select({
      job: provisioningJobs,
      systemName: systems.name,
      connectorType: systems.connectorType,
      provisioningMode: systems.provisioningMode,
    })
    .from(provisioningJobs)
    .innerJoin(systems, eq(provisioningJobs.systemId, systems.id))
    .where(and(...conds))
    .orderBy(desc(provisioningJobs.createdAt))
    .limit(200);

  sendJson(res, 200, {
    jobs: rows.map((r) => ({
      ...r.job,
      systemName: r.systemName,
      connectorType: r.connectorType,
      systemProvisioningMode: r.provisioningMode,
    })),
  });
}

export async function handleCreateProvisioningJob(
  req: ApiRequest,
  res: ServerResponse
): Promise<void> {
  if (!checkRateLimit(req, 'prov-create', 40, 60_000)) {
    sendJson(res, 429, { error: 'Rate limit exceeded for provisioning operations.' });
    return;
  }
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const parsed = createProvJobSchema.safeParse(await readJsonBody(req));
  if (!parsed.success) {
    sendJson(res, 400, {
      error: 'Invalid provisioning job request',
      details: parsed.error.flatten(),
    });
    return;
  }

  const db = getDb();
  const result = await createAndMaybeExecuteProvisioningJob(db, {
    tenantId: ctx.tenantId,
    ...parsed.data,
    actorName: ctx.user?.displayName ?? 'Demo Administrator',
    actorUserId: ctx.user?.id ?? null,
  });

  sendJson(res, 201, result);
}

export async function handleExecuteProvisioningJob(
  req: ApiRequest,
  res: ServerResponse,
  jobId: string
): Promise<void> {
  if (!checkRateLimit(req, 'prov-exec', 30, 60_000)) {
    sendJson(res, 429, { error: 'Rate limit exceeded for provisioning execution.' });
    return;
  }
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const db = getDb();
  const result = await executeExistingProvisioningJob(db, {
    tenantId: ctx.tenantId,
    jobId,
    actorName: ctx.user?.displayName ?? 'Demo Administrator',
    actorUserId: ctx.user?.id ?? null,
  });

  sendJson(res, 200, result);
}

export async function handleDiscardProvisioningJob(
  req: ApiRequest,
  res: ServerResponse,
  jobId: string
): Promise<void> {
  const ctx = await requireAccess(req, res, { minRole: 'admin', allowDemoWrite: true });
  if (!ctx) return;

  const db = getDb();
  const job = await discardProvisioningJob(db, {
    tenantId: ctx.tenantId,
    jobId,
    actorName: ctx.user?.displayName ?? 'Demo Administrator',
    actorUserId: ctx.user?.id ?? null,
  });

  sendJson(res, 200, { job });
}
