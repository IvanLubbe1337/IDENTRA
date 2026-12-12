import crypto from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { IdentraDb } from '../db/client';
import {
  accounts,
  auditLogs,
  identities,
  provisioningJobs,
  resourceAssignments,
  resources,
  systemMappings,
  systems,
  type ProvisioningJobMappingDiff,
} from '../db/schema';
import {
  loadDecryptedSystemSecrets,
  redactSecretsInObject,
  resolveConnectorAuth,
} from './authResolver';
import { executeHttpRequest } from './httpClient';
import { getJsonPath, renderTemplateJson, renderTemplateString } from './jsonPath';
import {
  resolveApiConnectorConfig,
  type ApiProvisioningOperation,
  type ProvisioningOperationTemplate,
} from './presets';

export interface CreateProvisioningJobInput {
  tenantId: string;
  systemId: string;
  operation: ApiProvisioningOperation;
  identityId?: string | null;
  accountId?: string | null;
  resourceId?: string | null;
  /** Optional inline overrides when testing/creating accounts without a pre-existing DB row */
  identityOverride?: {
    displayName?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    upn?: string;
    employeeNumber?: string;
    department?: string;
    title?: string;
  };
  accountExternalIdOverride?: string;
  resourceExternalIdOverride?: string;
  targetObjectName?: string;
  triggeredBy: string;
  actorName: string;
  actorUserId?: string | null;
  /** Force Simulation Mode even if system is set to Live Target Write */
  forceDryRun?: boolean;
  fetchImpl?: typeof fetch;
}

export interface ProvisioningExecutionResult {
  job: typeof provisioningJobs.$inferSelect;
  executedLive: boolean;
  httpStatus?: number;
  message: string;
}

function generateCompliantInitialPassword(): string {
  const random = crypto.randomBytes(9).toString('base64url');
  return `Idt#${random}9aZ!`;
}

function joinApiUrl(baseUrl: string, pathTemplate: string): string {
  if (/^https?:\/\//i.test(pathTemplate)) return pathTemplate;
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = pathTemplate.startsWith('/') ? pathTemplate : `/${pathTemplate}`;
  return `${cleanBase}${cleanPath}`;
}

function buildJobCode(): string {
  const year = new Date().getFullYear();
  const suffix = String(Math.floor(1000 + Math.random() * 9000));
  return `PRV-${year}-${suffix}`;
}

function buildRenderedOperation(params: {
  baseUrl: string;
  template: ProvisioningOperationTemplate;
  operation: ApiProvisioningOperation;
  identity: Record<string, unknown>;
  account: Record<string, unknown>;
  resource: Record<string, unknown>;
  outboundMappings: {
    sourceAttribute: string;
    targetField: string;
    transformExpr: string;
  }[];
}): {
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers: Record<string, string>;
  body: Record<string, unknown> | null;
  diffs: ProvisioningJobMappingDiff[];
} {
  const { baseUrl, template, operation, identity, account, resource, outboundMappings } = params;

  const emailStr = String(identity.email ?? account.upn ?? '');
  const mailNickname =
    (emailStr.includes('@') ? emailStr.split('@')[0] : String(account.accountName ?? 'user'))
      .replace(/[^a-zA-Z0-9._-]/g, '') || 'identra.user';

  const mapped: Record<string, unknown> = {
    mailNickname,
    displayName: identity.displayName ?? account.accountName ?? 'Unknown User',
    email: emailStr,
    upn: identity.upn ?? emailStr,
    department: identity.department ?? '',
    title: identity.title ?? '',
    employeeNumber: identity.employeeNumber ?? '',
  };

  const diffs: ProvisioningJobMappingDiff[] = [];

  for (const rule of outboundMappings) {
    // In bidirectional/outbound rules, `targetField` is IDENTRA's canonical field and `sourceAttribute` is the target system's attribute
    const rawVal = identity[rule.targetField] ?? mapped[rule.targetField];
    if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
      let val = String(rawVal);
      if (rule.transformExpr === 'lowercase') val = val.toLowerCase();
      if (rule.transformExpr === 'uppercase') val = val.toUpperCase();
      mapped[rule.sourceAttribute] = val;

      const beforeRaw = (account.rawAttributesJson as Record<string, unknown> | undefined)?.[
        rule.sourceAttribute
      ];
      diffs.push({
        attribute: rule.sourceAttribute,
        before: beforeRaw !== undefined && beforeRaw !== null ? String(beforeRaw) : null,
        after: val,
        sourceRule: `Mapping (${rule.targetField} → ${rule.sourceAttribute})`,
      });
    }
  }

  // Add explicit operational diffs for lifecycle status / entitlement changes
  if (operation === 'Disable Account') {
    diffs.unshift({
      attribute: 'accountStatus',
      before: String(account.status ?? 'active'),
      after: 'disabled',
      sourceRule: 'Provisioning Operation: Disable Account',
    });
  } else if (operation === 'Enable Account') {
    diffs.unshift({
      attribute: 'accountStatus',
      before: String(account.status ?? 'disabled'),
      after: 'active',
      sourceRule: 'Provisioning Operation: Enable Account',
    });
  } else if (operation === 'Grant Entitlement') {
    diffs.unshift({
      attribute: 'membership',
      before: null,
      after: String(resource.name ?? resource.externalId ?? 'Entitlement'),
      sourceRule: 'Provisioning Operation: Grant Entitlement',
    });
  } else if (operation === 'Revoke Entitlement') {
    diffs.unshift({
      attribute: 'membership',
      before: String(resource.name ?? resource.externalId ?? 'Entitlement'),
      after: null,
      sourceRule: 'Provisioning Operation: Revoke Entitlement',
    });
  }

  const context: Record<string, unknown> = {
    identity,
    account,
    resource,
    mapped,
    generatedPassword: generateCompliantInitialPassword(),
  };

  const renderedPath = renderTemplateString(template.pathTemplate, context, {
    encodeUriComponent: true,
  });
  const url = joinApiUrl(baseUrl, renderedPath);

  const renderedBody =
    template.bodyTemplate && template.method !== 'DELETE'
      ? (renderTemplateJson(template.bodyTemplate, context) as Record<string, unknown>)
      : null;

  return {
    method: template.method,
    url,
    headers: { ...(template.headers ?? {}) },
    body: renderedBody,
    diffs: diffs.slice(0, 12),
  };
}

async function applyPostExecutionDbSync(params: {
  db: IdentraDb;
  tenantId: string;
  systemId: string;
  operation: ApiProvisioningOperation;
  identityId: string | null;
  accountId: string | null;
  resourceId: string | null;
  identityName: string;
  identityEmail: string;
  responseJson: unknown;
  responseExternalIdPath?: string;
}): Promise<void> {
  const {
    db,
    tenantId,
    systemId,
    operation,
    identityId,
    accountId,
    resourceId,
    identityName,
    identityEmail,
    responseJson,
    responseExternalIdPath,
  } = params;

  if (operation === 'Create Account') {
    const extId = String(
      getJsonPath(responseJson, responseExternalIdPath || 'id') ??
        `prov-${Date.now()}`
    );
    await db
      .insert(accounts)
      .values({
        tenantId,
        systemId,
        identityId,
        externalId: extId,
        accountName: identityEmail || identityName.toLowerCase().replace(/\s+/g, '.'),
        upn: identityEmail || null,
        accountCategory: 'human_user',
        status: 'active',
        correlationState: identityId ? 'correlated' : 'orphaned',
        privileged: false,
        riskScore: 15,
      })
      .onConflictDoNothing({
        target: [accounts.tenantId, accounts.systemId, accounts.externalId],
      });
  } else if (accountId && operation === 'Disable Account') {
    await db
      .update(accounts)
      .set({ status: 'disabled', updatedAt: new Date() })
      .where(and(eq(accounts.id, accountId), eq(accounts.tenantId, tenantId)));
  } else if (accountId && operation === 'Enable Account') {
    await db
      .update(accounts)
      .set({ status: 'active', updatedAt: new Date() })
      .where(and(eq(accounts.id, accountId), eq(accounts.tenantId, tenantId)));
  } else if (accountId && operation === 'Delete Account') {
    await db
      .update(accounts)
      .set({ status: 'deleted', updatedAt: new Date() })
      .where(and(eq(accounts.id, accountId), eq(accounts.tenantId, tenantId)));
  } else if (accountId && resourceId && operation === 'Grant Entitlement') {
    await db
      .insert(resourceAssignments)
      .values({
        tenantId,
        systemId,
        accountId,
        resourceId,
        identityId,
        source: 'Provisioned (IDENTRA)',
        reconciledState: 'reconciled',
      })
      .onConflictDoUpdate({
        target: [
          resourceAssignments.tenantId,
          resourceAssignments.systemId,
          resourceAssignments.accountId,
          resourceAssignments.resourceId,
        ],
        set: {
          reconciledState: 'reconciled',
          source: 'Provisioned (IDENTRA)',
          updatedAt: new Date(),
        },
      });
  } else if (accountId && resourceId && operation === 'Revoke Entitlement') {
    await db
      .update(resourceAssignments)
      .set({ reconciledState: 'revoked', updatedAt: new Date() })
      .where(
        and(
          eq(resourceAssignments.tenantId, tenantId),
          eq(resourceAssignments.systemId, systemId),
          eq(resourceAssignments.accountId, accountId),
          eq(resourceAssignments.resourceId, resourceId)
        )
      );
  }
}

export async function createAndMaybeExecuteProvisioningJob(
  db: IdentraDb,
  input: CreateProvisioningJobInput
): Promise<ProvisioningExecutionResult> {
  const [sysRow] = await db
    .select()
    .from(systems)
    .where(and(eq(systems.id, input.systemId), eq(systems.tenantId, input.tenantId)))
    .limit(1);

  if (!sysRow) {
    throw new Error(`Target system ${input.systemId} not found.`);
  }

  if (sysRow.provisioningMode === 'Read-Only Import') {
    throw new Error(
      `System "${sysRow.name}" is configured as Read-Only Import. Switch its Provisioning Mode to "Simulation Mode (Dry-Run)" or "Live Target Write" to enable provisioning.`
    );
  }

  const config = resolveApiConnectorConfig(sysRow.connectorType, sysRow.configJson);
  const opTemplate = config.provisioning.operations[input.operation];
  if (!opTemplate || !opTemplate.enabled) {
    throw new Error(
      `Provisioning operation "${input.operation}" is disabled or not configured on "${sysRow.name}".`
    );
  }

  const [idRows, accRows, resRows, mapRows] = await Promise.all([
    input.identityId
      ? db
          .select()
          .from(identities)
          .where(and(eq(identities.id, input.identityId), eq(identities.tenantId, input.tenantId)))
          .limit(1)
      : Promise.resolve([]),
    input.accountId
      ? db
          .select()
          .from(accounts)
          .where(and(eq(accounts.id, input.accountId), eq(accounts.tenantId, input.tenantId)))
          .limit(1)
      : Promise.resolve([]),
    input.resourceId
      ? db
          .select()
          .from(resources)
          .where(and(eq(resources.id, input.resourceId), eq(resources.tenantId, input.tenantId)))
          .limit(1)
      : Promise.resolve([]),
    db
      .select()
      .from(systemMappings)
      .where(
        and(eq(systemMappings.systemId, input.systemId), eq(systemMappings.tenantId, input.tenantId))
      ),
  ]);

  const idRow = idRows[0];
  const accRow = accRows[0];
  const resRow = resRows[0];

  const identityCtx: Record<string, unknown> = {
    id: idRow?.id ?? '',
    displayName: input.identityOverride?.displayName ?? idRow?.displayName ?? accRow?.accountName ?? 'Target User',
    firstName:
      input.identityOverride?.firstName ??
      idRow?.firstName ??
      (idRow?.displayName?.split(' ')[0] ?? 'User'),
    lastName:
      input.identityOverride?.lastName ??
      idRow?.lastName ??
      (idRow?.displayName?.split(' ').slice(1).join(' ') || 'Account'),
    email: input.identityOverride?.email ?? idRow?.email ?? accRow?.upn ?? '',
    upn: input.identityOverride?.upn ?? idRow?.upn ?? idRow?.email ?? accRow?.upn ?? '',
    employeeNumber: input.identityOverride?.employeeNumber ?? idRow?.employeeNumber ?? '',
    department: input.identityOverride?.department ?? idRow?.department ?? '',
    title: input.identityOverride?.title ?? idRow?.title ?? '',
  };

  const accountCtx: Record<string, unknown> = {
    id: accRow?.id ?? '',
    externalId: input.accountExternalIdOverride ?? accRow?.externalId ?? '',
    accountName: accRow?.accountName ?? String(identityCtx.email || identityCtx.displayName),
    upn: accRow?.upn ?? String(identityCtx.upn ?? ''),
    status: accRow?.status ?? 'active',
    rawAttributesJson: accRow?.rawAttributesJson ?? {},
  };

  const resourceCtx: Record<string, unknown> = {
    id: resRow?.id ?? '',
    externalId: input.resourceExternalIdOverride ?? resRow?.externalId ?? '',
    name: resRow?.name ?? input.targetObjectName ?? '',
    technicalId: resRow?.technicalId ?? '',
  };

  const outboundMappings = mapRows.filter(
    (m) => m.mappingScope === 'account' && (m.direction === 'outbound' || m.direction === 'bidirectional')
  );

  const rendered = buildRenderedOperation({
    baseUrl: config.baseUrl,
    template: opTemplate,
    operation: input.operation,
    identity: identityCtx,
    account: accountCtx,
    resource: resourceCtx,
    outboundMappings,
  });

  const isDryRun = input.forceDryRun || sysRow.provisioningMode !== 'Live Target Write';
  const jobCode = buildJobCode();
  const targetObjectName =
    input.targetObjectName ||
    (resRow?.name ? `${resRow.name}` : String(accountCtx.accountName || identityCtx.displayName));

  const safePayloadForStorage = rendered.body
    ? (redactSecretsInObject(rendered.body) as Record<string, unknown>)
    : null;

  const [createdJob] = await db
    .insert(provisioningJobs)
    .values({
      tenantId: input.tenantId,
      systemId: input.systemId,
      jobCode,
      identityId: idRow?.id ?? null,
      accountId: accRow?.id ?? null,
      resourceId: resRow?.id ?? null,
      identityName: String(identityCtx.displayName),
      identityEmail: String(identityCtx.email),
      targetObjectName,
      operation: input.operation,
      status: isDryRun ? 'Simulation Mode' : 'Queued',
      executionMode: isDryRun ? 'dry_run' : 'live',
      triggeredBy: input.triggeredBy,
      requestMethod: rendered.method,
      requestUrl: rendered.url,
      requestPayloadJson: safePayloadForStorage,
      mappingsJson: rendered.diffs,
      attemptCount: 0,
    })
    .returning();

  if (isDryRun) {
    await db.insert(auditLogs).values({
      tenantId: input.tenantId,
      actor: input.actorName,
      actorUserId: input.actorUserId ?? null,
      processTag: 'PROV-SIM',
      tone: 'amber',
      action: `Queued simulated ${input.operation} (${jobCode}) for ${identityCtx.displayName} → ${rendered.method} ${rendered.url}.`,
      target: sysRow.name,
      batchCode: jobCode,
    });

    return {
      job: createdJob,
      executedLive: false,
      message: `Job ${jobCode} staged in Simulation Mode (Dry-Run). Inspect payload in Provisioning Engine or Release to Live.`,
    };
  }

  // Execute live HTTP request
  return executeProvisioningHttpCall({
    db,
    tenantId: input.tenantId,
    system: sysRow,
    job: createdJob,
    rawBodyToSend: rendered.body,
    extraHeaders: rendered.headers,
    responseExternalIdPath: opTemplate.responseExternalIdPath,
    actorName: input.actorName,
    actorUserId: input.actorUserId,
    fetchImpl: input.fetchImpl,
  });
}

async function executeProvisioningHttpCall(params: {
  db: IdentraDb;
  tenantId: string;
  system: typeof systems.$inferSelect;
  job: typeof provisioningJobs.$inferSelect;
  rawBodyToSend: Record<string, unknown> | null;
  extraHeaders?: Record<string, string>;
  responseExternalIdPath?: string;
  actorName: string;
  actorUserId?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<ProvisioningExecutionResult> {
  const {
    db,
    tenantId,
    system,
    job,
    rawBodyToSend,
    extraHeaders,
    responseExternalIdPath,
    actorName,
    actorUserId,
    fetchImpl,
  } = params;

  const config = resolveApiConnectorConfig(system.connectorType, system.configJson);
  const startedAt = Date.now();

  await db
    .update(provisioningJobs)
    .set({
      status: 'In Progress',
      executionMode: 'live',
      attemptCount: job.attemptCount + 1,
    })
    .where(eq(provisioningJobs.id, job.id));

  try {
    const secrets = await loadDecryptedSystemSecrets(db, tenantId, system.id);
    const auth = await resolveConnectorAuth({
      tenantId,
      systemId: system.id,
      authConfig: config.auth,
      secrets,
      allowPrivateNetwork: config.allowPrivateNetwork,
      fetchImpl,
    });

    let targetUrl = job.requestUrl;
    if (Object.keys(auth.queryParams).length > 0) {
      const u = new URL(targetUrl);
      for (const [k, v] of Object.entries(auth.queryParams)) {
        u.searchParams.set(k, v);
      }
      targetUrl = u.toString();
    }

    const res = await executeHttpRequest({
      method: job.requestMethod as 'POST' | 'PUT' | 'PATCH' | 'DELETE',
      url: targetUrl,
      headers: {
        ...(extraHeaders ?? {}),
        ...auth.headers,
      },
      body: rawBodyToSend ?? undefined,
      allowPrivateNetwork: config.allowPrivateNetwork,
      fetchImpl,
    });

    const durationMs = Date.now() - startedAt;
    const safeResp =
      res.json && typeof res.json === 'object'
        ? (redactSecretsInObject(res.json) as Record<string, unknown>)
        : res.rawText
          ? { preview: res.rawText.slice(0, 500) }
          : null;

    if (!res.ok) {
      const errMsg = `Target API returned HTTP ${res.status} (${res.statusText}): ${res.rawText.slice(0, 300)}`;
      const [failedJob] = await db
        .update(provisioningJobs)
        .set({
          status: 'Failed',
          responseStatus: res.status,
          responseBodyJson: safeResp,
          durationMs,
          errorMessage: errMsg,
          executedAt: new Date(),
        })
        .where(eq(provisioningJobs.id, job.id))
        .returning();

      await db.insert(auditLogs).values({
        tenantId,
        actor: actorName,
        actorUserId: actorUserId ?? null,
        processTag: 'PROV-FAIL',
        tone: 'rose',
        action: `Live ${job.operation} (${job.jobCode}) failed on ${system.name}: HTTP ${res.status}.`,
        target: job.identityName,
        batchCode: job.jobCode,
      });

      return {
        job: failedJob,
        executedLive: true,
        httpStatus: res.status,
        message: errMsg,
      };
    }

    await applyPostExecutionDbSync({
      db,
      tenantId,
      systemId: system.id,
      operation: job.operation,
      identityId: job.identityId,
      accountId: job.accountId,
      resourceId: job.resourceId,
      identityName: job.identityName,
      identityEmail: job.identityEmail,
      responseJson: res.json,
      responseExternalIdPath,
    });

    const [completedJob] = await db
      .update(provisioningJobs)
      .set({
        status: 'Completed',
        responseStatus: res.status,
        responseBodyJson: safeResp,
        durationMs,
        errorMessage: null,
        executedAt: new Date(),
      })
      .where(eq(provisioningJobs.id, job.id))
      .returning();

    await db.insert(auditLogs).values({
      tenantId,
      actor: actorName,
      actorUserId: actorUserId ?? null,
      processTag: 'PROV-LIVE',
      tone: 'emerald',
      action: `Executed live ${job.operation} (${job.jobCode}) on ${system.name} (HTTP ${res.status} in ${durationMs}ms).`,
      target: job.identityName,
      batchCode: job.jobCode,
    });

    return {
      job: completedJob,
      executedLive: true,
      httpStatus: res.status,
      message: `Live ${job.operation} completed on ${system.name} (HTTP ${res.status}).`,
    };
  } catch (err) {
    const durationMs = Date.now() - startedAt;
    const errMsg = err instanceof Error ? err.message : 'Provisioning execution failed';
    const [failedJob] = await db
      .update(provisioningJobs)
      .set({
        status: 'Failed',
        durationMs,
        errorMessage: errMsg,
        executedAt: new Date(),
      })
      .where(eq(provisioningJobs.id, job.id))
      .returning();

    await db.insert(auditLogs).values({
      tenantId,
      actor: actorName,
      actorUserId: actorUserId ?? null,
      processTag: 'PROV-FAIL',
      tone: 'rose',
      action: `Live ${job.operation} (${job.jobCode}) failed: ${errMsg}`,
      target: job.identityName,
      batchCode: job.jobCode,
    });

    return {
      job: failedJob,
      executedLive: true,
      message: errMsg,
    };
  }
}

export async function executeExistingProvisioningJob(
  db: IdentraDb,
  params: {
    tenantId: string;
    jobId: string;
    actorName: string;
    actorUserId?: string | null;
    fetchImpl?: typeof fetch;
  }
): Promise<ProvisioningExecutionResult> {
  const [job] = await db
    .select()
    .from(provisioningJobs)
    .where(and(eq(provisioningJobs.id, params.jobId), eq(provisioningJobs.tenantId, params.tenantId)))
    .limit(1);

  if (!job) {
    throw new Error('Provisioning job not found.');
  }

  const [system] = await db
    .select()
    .from(systems)
    .where(and(eq(systems.id, job.systemId), eq(systems.tenantId, params.tenantId)))
    .limit(1);

  if (!system) {
    throw new Error('Target system not found for provisioning job.');
  }

  if (system.provisioningMode === 'Read-Only Import') {
    throw new Error(
      `System "${system.name}" is Read-Only Import. Enable Simulation or Live Target Write first.`
    );
  }

  const config = resolveApiConnectorConfig(system.connectorType, system.configJson);
  const opTemplate = config.provisioning.operations[job.operation];

  // If payload had a generated password redacted, regenerate a fresh compliant password for Create Account
  let payloadToSend = job.requestPayloadJson ? { ...job.requestPayloadJson } : null;
  if (
    job.operation === 'Create Account' &&
    payloadToSend &&
    typeof payloadToSend.passwordProfile === 'object' &&
    payloadToSend.passwordProfile !== null
  ) {
    payloadToSend = {
      ...payloadToSend,
      passwordProfile: {
        ...(payloadToSend.passwordProfile as Record<string, unknown>),
        password: generateCompliantInitialPassword(),
      },
    };
  }

  return executeProvisioningHttpCall({
    db,
    tenantId: params.tenantId,
    system,
    job,
    rawBodyToSend: payloadToSend,
    extraHeaders: opTemplate?.headers,
    responseExternalIdPath: opTemplate?.responseExternalIdPath,
    actorName: params.actorName,
    actorUserId: params.actorUserId,
    fetchImpl: params.fetchImpl,
  });
}

export async function discardProvisioningJob(
  db: IdentraDb,
  params: {
    tenantId: string;
    jobId: string;
    actorName: string;
    actorUserId?: string | null;
  }
): Promise<typeof provisioningJobs.$inferSelect> {
  const [updated] = await db
    .update(provisioningJobs)
    .set({ status: 'Discarded', executedAt: new Date() })
    .where(and(eq(provisioningJobs.id, params.jobId), eq(provisioningJobs.tenantId, params.tenantId)))
    .returning();

  if (!updated) {
    throw new Error('Provisioning job not found.');
  }

  await db.insert(auditLogs).values({
    tenantId: params.tenantId,
    actor: params.actorName,
    actorUserId: params.actorUserId ?? null,
    processTag: 'PROV-DISCARD',
    tone: 'slate',
    action: `Discarded provisioning job ${updated.jobCode} (${updated.operation} on ${updated.identityName}).`,
    target: updated.identityName,
    batchCode: updated.jobCode,
  });

  return updated;
}
