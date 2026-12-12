import { and, eq, sql } from 'drizzle-orm';
import type { IdentraDb } from '../db/client';
import {
  accounts,
  auditLogs,
  governanceFindings,
  identities,
  importRuns,
  resourceAssignments,
  resources,
  systemMappings,
  systemObjectCategories,
  systems,
} from '../db/schema';
import type { ObjectCategoryRuleInput, SystemMappingRuleInput } from '../ad/categorizer';
import { loadDecryptedSystemSecrets, resolveConnectorAuth } from './authResolver';
import { renderTemplateString } from './jsonPath';
import { fetchPaginatedCollection } from './paginator';
import {
  getPresetForConnectorType,
  resolveApiConnectorConfig,
  type ApiConnectorConfig,
  type ApiEndpointConfig,
} from './presets';
import { mapApiSnapshot, type MappedApiAccount, type MappedApiSnapshot } from './apiMapper';

const BATCH_SIZE = 500;

export interface ApiImportPipelineOptions {
  tenantId: string;
  systemId: string;
  sourceMode: 'live_api' | 'json_upload' | 'sample_snapshot';
  actorName: string;
  actorUserId?: string | null;
  dryRun?: boolean;
  /** Optional uploaded JSON payload when sourceMode === 'json_upload' */
  uploadedPayload?: {
    accounts?: Record<string, unknown>[];
    resources?: Record<string, unknown>[];
    assignments?: Record<string, unknown>[];
  };
  overrideConfig?: Record<string, unknown>;
  overrideCategories?: ObjectCategoryRuleInput[];
  overrideMappings?: SystemMappingRuleInput[];
  fetchImpl?: typeof fetch;
}

export interface ApiImportResult {
  dryRun: boolean;
  sourceMode: string;
  importRunId?: string;
  runCode?: string;
  durationMs: number;
  recordsRead: number;
  warnings: string[];
  categoryCounts: Record<string, number>;
  summary: {
    accounts: number;
    correlatedAccounts: number;
    orphanedAccounts: number;
    identitiesUpserted: number;
    resources: number;
    emptyResources: number;
    assignments: number;
    driftDetected: number;
    ignored: number;
  };
  sampleAccounts: (MappedApiAccount & {
    correlationState: 'correlated' | 'orphaned';
    matchedIdentityName?: string;
  })[];
  sampleResources: MappedApiSnapshot['resources'];
  sampleAssignments: MappedApiSnapshot['assignments'];
  ignoredObjects: MappedApiSnapshot['ignored'];
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

async function fetchEndpointWithMembers(
  endpoint: ApiEndpointConfig,
  config: ApiConnectorConfig,
  headers: Record<string, string>,
  queryParams: Record<string, string>,
  fetchImpl?: typeof fetch
): Promise<{ items: Record<string, unknown>[]; warnings: string[] }> {
  if (!endpoint.enabled || !endpoint.path.trim()) {
    return { items: [], warnings: [] };
  }

  const res = await fetchPaginatedCollection({
    baseUrl: config.baseUrl,
    endpointPath: endpoint.path,
    itemsPath: endpoint.itemsPath,
    pagination: endpoint.pagination,
    pageSize: endpoint.pageSize,
    maxPages: endpoint.maxPages,
    cursorResponsePath: endpoint.cursorResponsePath,
    cursorQueryParam: endpoint.cursorQueryParam,
    pageQueryParam: endpoint.pageQueryParam,
    limitQueryParam: endpoint.limitQueryParam,
    headers,
    queryParams,
    allowPrivateNetwork: config.allowPrivateNetwork,
    fetchImpl,
  });

  const tagged = res.items.map((item) => ({
    ...item,
    _objectType: endpoint.sourceObjectType,
  }));

  const warnings = [...res.warnings];

  // Fetch per-resource membership sub-endpoint (e.g., Entra ID /groups/{id}/members)
  // Capped at 60 resources per serverless invocation to prevent timeouts
  if (endpoint.membersSubEndpointPath) {
    const membershipLimit = Math.min(tagged.length, 60);
    if (tagged.length > membershipLimit) {
      warnings.push(
        `Membership expansion capped at ${membershipLimit} of ${tagged.length} ${endpoint.sourceObjectType} objects for serverless runtime safety.`
      );
    }

    for (let i = 0; i < membershipLimit; i += 1) {
      const resourceObj = tagged[i] as Record<string, unknown>;
      const resId = resourceObj.id;
      if (!resId) continue;

      const subPath = renderTemplateString(
        endpoint.membersSubEndpointPath,
        { id: String(resId), resource: resourceObj },
        { encodeUriComponent: true }
      );

      try {
        const memRes = await fetchPaginatedCollection({
          baseUrl: config.baseUrl,
          endpointPath: subPath,
          itemsPath: endpoint.membersItemsPath || 'value',
          pagination: endpoint.pagination,
          pageSize: 100,
          maxPages: 10,
          headers,
          queryParams,
          allowPrivateNetwork: config.allowPrivateNetwork,
          fetchImpl,
        });
        resourceObj._members = memRes.items;
      } catch (err) {
        warnings.push(
          `Skipped members for ${String(resourceObj.displayName ?? resId)}: ${
            err instanceof Error ? err.message : 'fetch error'
          }`
        );
      }
    }
  }

  return { items: tagged, warnings };
}

export async function runApiImportPipeline(
  db: IdentraDb,
  opts: ApiImportPipelineOptions
): Promise<ApiImportResult> {
  const startedAt = Date.now();

  const [sysRows, dbCats, dbMaps, existingIdentities] = await Promise.all([
    db
      .select()
      .from(systems)
      .where(and(eq(systems.id, opts.systemId), eq(systems.tenantId, opts.tenantId)))
      .limit(1),
    opts.overrideCategories
      ? Promise.resolve(null)
      : db
          .select()
          .from(systemObjectCategories)
          .where(eq(systemObjectCategories.systemId, opts.systemId)),
    opts.overrideMappings
      ? Promise.resolve(null)
      : db
          .select()
          .from(systemMappings)
          .where(eq(systemMappings.systemId, opts.systemId)),
    db.select().from(identities).where(eq(identities.tenantId, opts.tenantId)),
  ]);

  const system = sysRows[0];
  if (!system) {
    throw new Error(`System ${opts.systemId} not found in tenant.`);
  }

  const preset = getPresetForConnectorType(system.connectorType);
  const mergedConfigJson = {
    ...(system.configJson ?? {}),
    ...(opts.overrideConfig ?? {}),
  };
  const config = resolveApiConnectorConfig(system.connectorType, mergedConfigJson);

  const categoryRules: ObjectCategoryRuleInput[] =
    opts.overrideCategories ?? (dbCats && dbCats.length > 0 ? dbCats : preset.categories);
  const mappingRules: SystemMappingRuleInput[] =
    opts.overrideMappings ?? (dbMaps && dbMaps.length > 0 ? dbMaps : preset.mappings);

  let rawAccounts: Record<string, unknown>[] = [];
  let rawResources: Record<string, unknown>[] = [];
  let rawAssignments: Record<string, unknown>[] = [];
  const warnings: string[] = [];

  if (opts.sourceMode === 'sample_snapshot') {
    rawAccounts = preset.sampleSnapshot.accounts;
    rawResources = preset.sampleSnapshot.resources;
    rawAssignments = preset.sampleSnapshot.assignments ?? [];
  } else if (opts.sourceMode === 'json_upload') {
    rawAccounts = opts.uploadedPayload?.accounts ?? [];
    rawResources = opts.uploadedPayload?.resources ?? [];
    rawAssignments = opts.uploadedPayload?.assignments ?? [];
  } else {
    // Live API fetch via SSRF-safe HTTP client + vaulted credentials
    const secrets = await loadDecryptedSystemSecrets(db, opts.tenantId, opts.systemId);
    const auth = await resolveConnectorAuth({
      tenantId: opts.tenantId,
      systemId: opts.systemId,
      authConfig: config.auth,
      secrets,
      allowPrivateNetwork: config.allowPrivateNetwork,
      fetchImpl: opts.fetchImpl,
    });

    const accFetch = await fetchEndpointWithMembers(
      config.importEndpoints.accounts,
      config,
      auth.headers,
      auth.queryParams,
      opts.fetchImpl
    );
    rawAccounts = accFetch.items;
    warnings.push(...accFetch.warnings);

    const resFetch = await fetchEndpointWithMembers(
      config.importEndpoints.resources,
      config,
      auth.headers,
      auth.queryParams,
      opts.fetchImpl
    );
    rawResources = [...resFetch.items];
    warnings.push(...resFetch.warnings);

    for (const extra of config.importEndpoints.extraResources ?? []) {
      if (!extra.enabled) continue;
      try {
        const extraFetch = await fetchEndpointWithMembers(
          extra,
          config,
          auth.headers,
          auth.queryParams,
          opts.fetchImpl
        );
        rawResources.push(...extraFetch.items);
        warnings.push(...extraFetch.warnings);
      } catch (err) {
        warnings.push(
          `Optional endpoint ${extra.path} skipped: ${
            err instanceof Error ? err.message : 'fetch error'
          }`
        );
      }
    }

    if (config.importEndpoints.assignments?.enabled) {
      const assignFetch = await fetchEndpointWithMembers(
        config.importEndpoints.assignments,
        config,
        auth.headers,
        auth.queryParams,
        opts.fetchImpl
      );
      rawAssignments = assignFetch.items;
      warnings.push(...assignFetch.warnings);
    }
  }

  const mapped = mapApiSnapshot({
    rawAccounts,
    rawResources,
    rawAssignments,
    config,
    categoryRules,
    mappingRules,
  });

  // Correlation lookup maps
  const byEmpNum = new Map<string, (typeof existingIdentities)[number]>();
  const byEmail = new Map<string, (typeof existingIdentities)[number]>();
  const byUpn = new Map<string, (typeof existingIdentities)[number]>();

  for (const idRow of existingIdentities) {
    if (idRow.employeeNumber) byEmpNum.set(idRow.employeeNumber.toLowerCase(), idRow);
    if (idRow.email) byEmail.set(idRow.email.toLowerCase(), idRow);
    if (idRow.upn) byUpn.set(idRow.upn.toLowerCase(), idRow);
  }

  const correlate = (acc: MappedApiAccount) => {
    const emp = (acc.correlationHints.employeeNumber ?? acc.employeeNumber)?.toLowerCase();
    if (emp && byEmpNum.has(emp)) return byEmpNum.get(emp)!;
    const mail = (acc.correlationHints.email ?? acc.email)?.toLowerCase();
    if (mail && byEmail.has(mail)) return byEmail.get(mail)!;
    const upn = (acc.correlationHints.upn ?? acc.upn ?? acc.accountName)?.toLowerCase();
    if (upn && byUpn.has(upn)) return byUpn.get(upn)!;
    if (upn && byEmail.has(upn)) return byEmail.get(upn)!;
    return null;
  };

  let correlatedCount = 0;
  let orphanedCount = 0;
  const annotatedAccounts = mapped.accounts.map((acc) => {
    const matched = correlate(acc);
    if (matched || acc.autoCreateIdentity || system.authoritativeSource) {
      correlatedCount += 1;
      return {
        ...acc,
        correlationState: 'correlated' as const,
        matchedIdentityId: matched?.id ?? null,
        matchedIdentityName: matched?.displayName ?? acc.displayName,
      };
    }
    orphanedCount += 1;
    return {
      ...acc,
      correlationState: 'orphaned' as const,
      matchedIdentityId: null,
      matchedIdentityName: undefined,
    };
  });

  const emptyResources = mapped.resources.filter((r) => r.memberCount === 0).length;
  const recordsRead = rawAccounts.length + rawResources.length + rawAssignments.length;

  if (opts.dryRun) {
    return {
      dryRun: true,
      sourceMode: opts.sourceMode,
      durationMs: Date.now() - startedAt,
      recordsRead,
      warnings,
      categoryCounts: mapped.categoryCounts,
      summary: {
        accounts: mapped.accounts.length,
        correlatedAccounts: correlatedCount,
        orphanedAccounts: orphanedCount,
        identitiesUpserted: system.authoritativeSource ? mapped.accounts.length : 0,
        resources: mapped.resources.length,
        emptyResources,
        assignments: mapped.assignments.length,
        driftDetected: mapped.assignments.length,
        ignored: mapped.ignored.length,
      },
      sampleAccounts: annotatedAccounts.slice(0, 25),
      sampleResources: mapped.resources.slice(0, 25),
      sampleAssignments: mapped.assignments.slice(0, 30),
      ignoredObjects: mapped.ignored.slice(0, 20),
    };
  }

  // COMMIT TO POSTGRESQL
  const runCode = `IMP-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
  const [importRun] = await db
    .insert(importRuns)
    .values({
      tenantId: opts.tenantId,
      systemId: opts.systemId,
      runCode,
      triggerMode: opts.sourceMode,
      status: 'Running',
      recordsRead,
    })
    .returning();

  let identitiesUpserted = 0;

  try {
    // 1. Authoritative HRIS or auto-create service identities
    const identitiesToCreate = annotatedAccounts.filter(
      (a) => !a.matchedIdentityId && (system.authoritativeSource || a.autoCreateIdentity)
    );

    const createdIdentityByExtKey = new Map<string, string>();
    if (identitiesToCreate.length > 0) {
      for (const batch of chunkArray(identitiesToCreate, BATCH_SIZE)) {
        const rows = await db
          .insert(identities)
          .values(
            batch.map((a) => ({
              tenantId: opts.tenantId,
              identityKind:
                a.accountCategory === 'service_account'
                  ? ('non_human' as const)
                  : a.accountCategory === 'contractor'
                    ? ('contractor' as const)
                    : ('employee' as const),
              externalKey: `${system.code.toLowerCase()}:${a.externalId}`,
              employeeNumber: a.employeeNumber,
              displayName: a.displayName,
              email: a.email,
              upn: a.upn,
              department: a.department ?? 'Unassigned',
              title: a.title ?? '',
              jmlStatus: a.status === 'disabled' ? 'Leaver' : 'Active',
              riskScore: a.privileged ? 72 : 18,
              attributesJson: { sourceSystem: system.name, accountCategory: a.accountCategory },
            }))
          )
          .onConflictDoUpdate({
            target: [identities.tenantId, identities.externalKey],
            set: {
              displayName: sql`excluded.display_name`,
              email: sql`excluded.email`,
              department: sql`excluded.department`,
              title: sql`excluded.title`,
              updatedAt: new Date(),
            },
          })
          .returning({ id: identities.id, externalKey: identities.externalKey });

        for (const r of rows) {
          createdIdentityByExtKey.set(r.externalKey, r.id);
          identitiesUpserted += 1;
        }
      }
    }

    // 2. Batch upsert Accounts
    const accountIdByExternal = new Map<string, { id: string; identityId: string | null }>();
    for (const batch of chunkArray(annotatedAccounts, BATCH_SIZE)) {
      const rows = await db
        .insert(accounts)
        .values(
          batch.map((a) => {
            const resolvedIdentityId =
              a.matchedIdentityId ??
              createdIdentityByExtKey.get(`${system.code.toLowerCase()}:${a.externalId}`) ??
              null;
            const isOrphan = !resolvedIdentityId;
            return {
              tenantId: opts.tenantId,
              systemId: opts.systemId,
              identityId: resolvedIdentityId,
              externalId: a.externalId,
              accountName: a.accountName,
              upn: a.upn,
              accountCategory: a.accountCategory,
              status: a.status,
              correlationState: isOrphan ? ('orphaned' as const) : ('correlated' as const),
              privileged: a.privileged,
              lastLoginAt: a.lastLoginAt,
              riskScore: isOrphan ? (a.privileged ? 95 : 74) : a.privileged ? 68 : 18,
              orphanReason: isOrphan
                ? `No matching identity found in ${system.name} correlation rules.`
                : null,
              rawAttributesJson: a.rawAttributes,
            };
          })
        )
        .onConflictDoUpdate({
          target: [accounts.tenantId, accounts.systemId, accounts.externalId],
          set: {
            identityId: sql`excluded.identity_id`,
            accountName: sql`excluded.account_name`,
            upn: sql`excluded.upn`,
            accountCategory: sql`excluded.account_category`,
            status: sql`excluded.status`,
            correlationState: sql`excluded.correlation_state`,
            privileged: sql`excluded.privileged`,
            lastLoginAt: sql`excluded.last_login_at`,
            riskScore: sql`excluded.risk_score`,
            orphanReason: sql`excluded.orphan_reason`,
            rawAttributesJson: sql`excluded.raw_attributes_json`,
            updatedAt: new Date(),
          },
        })
        .returning({
          id: accounts.id,
          externalId: accounts.externalId,
          identityId: accounts.identityId,
        });

      for (const r of rows) {
        accountIdByExternal.set(r.externalId, { id: r.id, identityId: r.identityId });
      }
    }

    // 3. Batch upsert Resources
    const resourceIdByExternal = new Map<string, string>();
    for (const batch of chunkArray(mapped.resources, BATCH_SIZE)) {
      const rows = await db
        .insert(resources)
        .values(
          batch.map((r) => ({
            tenantId: opts.tenantId,
            systemId: opts.systemId,
            externalId: r.externalId,
            name: r.name,
            technicalId: r.technicalId,
            resourceType: r.resourceType,
            sensitivity: r.sensitivity,
            memberCount: r.memberCount,
            isPrivileged: r.isPrivileged,
            description: r.description,
            rawAttributesJson: r.rawAttributes,
          }))
        )
        .onConflictDoUpdate({
          target: [resources.tenantId, resources.systemId, resources.externalId],
          set: {
            name: sql`excluded.name`,
            technicalId: sql`excluded.technical_id`,
            resourceType: sql`excluded.resource_type`,
            sensitivity: sql`excluded.sensitivity`,
            memberCount: sql`excluded.member_count`,
            isPrivileged: sql`excluded.is_privileged`,
            description: sql`excluded.description`,
            rawAttributesJson: sql`excluded.raw_attributes_json`,
            updatedAt: new Date(),
          },
        })
        .returning({ id: resources.id, externalId: resources.externalId });

      for (const r of rows) {
        resourceIdByExternal.set(r.externalId, r.id);
      }
    }

    // 4. Batch upsert Resource Assignments
    const validAssignments = mapped.assignments
      .map((a) => {
        const acc = accountIdByExternal.get(a.accountExternalId);
        const resId = resourceIdByExternal.get(a.resourceExternalId);
        if (!acc || !resId) return null;
        return {
          tenantId: opts.tenantId,
          systemId: opts.systemId,
          accountId: acc.id,
          resourceId: resId,
          identityId: acc.identityId,
          source: a.source,
          reconciledState: acc.identityId ? ('reconciled' as const) : ('drift' as const),
          lastSeenImportId: importRun.id,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    for (const batch of chunkArray(validAssignments, BATCH_SIZE)) {
      await db
        .insert(resourceAssignments)
        .values(batch)
        .onConflictDoUpdate({
          target: [
            resourceAssignments.tenantId,
            resourceAssignments.systemId,
            resourceAssignments.accountId,
            resourceAssignments.resourceId,
          ],
          set: {
            identityId: sql`excluded.identity_id`,
            source: sql`excluded.source`,
            reconciledState: sql`excluded.reconciled_state`,
            lastSeenImportId: sql`excluded.last_seen_import_id`,
            updatedAt: new Date(),
          },
        });
    }

    const driftCount = validAssignments.filter((a) => a.reconciledState === 'drift').length;

    // 5. Auto-create Governance Findings for orphaned privileged accounts or B2B Guests in Tier-0 roles
    const findingsToInsert = annotatedAccounts
      .filter((a) => a.correlationState === 'orphaned' || (a.accountCategory === 'contractor' && a.privileged))
      .slice(0, 25)
      .map((a) => ({
        tenantId: opts.tenantId,
        findingKind: 'assurance' as const,
        externalCode: `API-${system.code}-${a.externalId.slice(0, 12)}`,
        controlOrPolicyId: 'ga-ctrl-01',
        controlOrPolicyCode: 'GA-CTRL-01',
        controlOrPolicyName: 'Orphaned & Uncorrelated Cloud/API Accounts',
        domain: 'Identity Hygiene',
        severity: a.privileged ? 'Critical' : 'High',
        objectType: 'Target Account',
        objectName: `${a.accountName} (${system.name})`,
        targetSystem: system.name,
        department: a.department ?? 'Unassigned',
        detail: `Account "${a.accountName}" discovered via ${system.connectorType.toUpperCase()} import has no authoritative identity owner.`,
        suggestedFix: 'Adopt account to an active Identity or trigger Disable Account provisioning.',
        riskScore: a.privileged ? 95 : 75,
        status: 'Open' as const,
      }));

    if (findingsToInsert.length > 0) {
      await db
        .insert(governanceFindings)
        .values(findingsToInsert)
        .onConflictDoNothing({
          target: [governanceFindings.tenantId, governanceFindings.externalCode],
        });
    }

    const durationMs = Date.now() - startedAt;
    const finalStatus = warnings.length > 0 ? 'Completed with Warnings' : 'Completed';

    await db
      .update(importRuns)
      .set({
        status: finalStatus,
        accountsUpserted: accountIdByExternal.size,
        resourcesUpserted: resourceIdByExternal.size,
        assignmentsUpserted: validAssignments.length,
        orphansDetected: orphanedCount,
        driftDetected: driftCount,
        warnings: warnings.length,
        durationMs,
        completedAt: new Date(),
        stagesJson: [
          { stage: 'Auth & Paginated Discovery', status: 'Completed', count: recordsRead },
          { stage: 'JSONPath Categorization & Mapping', status: 'Completed', count: mapped.accounts.length + mapped.resources.length },
          { stage: 'Identity Correlation & Upsert', status: 'Completed', count: accountIdByExternal.size },
          { stage: 'Assignments & Governance Findings', status: 'Completed', count: validAssignments.length },
        ],
      })
      .where(eq(importRuns.id, importRun.id));

    await db
      .update(systems)
      .set({
        status: warnings.length > 0 ? 'Warning' : 'Connected',
        lastSyncAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(systems.id, opts.systemId));

    await db.insert(auditLogs).values({
      tenantId: opts.tenantId,
      actor: opts.actorName,
      actorUserId: opts.actorUserId ?? null,
      processTag: 'API-IMPORT',
      tone: warnings.length > 0 ? 'amber' : 'emerald',
      action: `Imported ${accountIdByExternal.size} accounts, ${resourceIdByExternal.size} resources, and ${validAssignments.length} assignments from ${system.name} (${opts.sourceMode}).`,
      target: system.name,
      batchCode: runCode,
    });

    return {
      dryRun: false,
      sourceMode: opts.sourceMode,
      importRunId: importRun.id,
      runCode,
      durationMs,
      recordsRead,
      warnings,
      categoryCounts: mapped.categoryCounts,
      summary: {
        accounts: accountIdByExternal.size,
        correlatedAccounts: correlatedCount,
        orphanedAccounts: orphanedCount,
        identitiesUpserted,
        resources: resourceIdByExternal.size,
        emptyResources,
        assignments: validAssignments.length,
        driftDetected: driftCount,
        ignored: mapped.ignored.length,
      },
      sampleAccounts: annotatedAccounts.slice(0, 25),
      sampleResources: mapped.resources.slice(0, 25),
      sampleAssignments: mapped.assignments.slice(0, 30),
      ignoredObjects: mapped.ignored.slice(0, 20),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'API import failed';
    await db
      .update(importRuns)
      .set({
        status: 'Failed',
        errors: 1,
        errorSummary: message,
        durationMs: Date.now() - startedAt,
        completedAt: new Date(),
      })
      .where(eq(importRuns.id, importRun.id));
    throw err;
  }
}
