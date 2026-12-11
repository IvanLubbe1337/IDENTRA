import { and, eq, sql } from 'drizzle-orm';
import type { IdentraDb } from '../db/client';
import {
  accounts,
  auditLogs,
  governanceFindings,
  identities,
  importRuns,
  orgUnits,
  resourceAssignments,
  resources,
  systemMappings,
  systemObjectCategories,
  systems,
} from '../db/schema';
import {
  DEFAULT_AD_MAPPINGS,
  DEFAULT_AD_OBJECT_CATEGORIES,
  type ObjectCategoryRuleInput,
  type SystemMappingRuleInput,
} from './categorizer';
import { mapAdSnapshot, type MappedAccount, type MappedAdSnapshot } from './mapper';
import type { RawAdObject } from './ldifParser';

const BATCH_SIZE = 500;

export interface ImportPipelineOptions {
  tenantId: string;
  systemId: string;
  rawObjects: RawAdObject[];
  triggerMode: 'ldaps_direct' | 'agent_push' | 'ldif_upload' | 'manual_delta' | 'sample_snapshot';
  actorName: string;
  actorUserId?: string | null;
  dryRun?: boolean;
  overrideCategories?: ObjectCategoryRuleInput[];
  overrideMappings?: SystemMappingRuleInput[];
}

export interface ImportPreviewOrCommitResult {
  dryRun: boolean;
  importRunId?: string;
  runCode?: string;
  durationMs: number;
  recordsRead: number;
  categoryCounts: Record<string, number>;
  summary: {
    orgUnits: number;
    accounts: number;
    correlatedAccounts: number;
    orphanedAccounts: number;
    resources: number;
    emptyResources: number;
    assignments: number;
    driftDetected: number;
    ignored: number;
  };
  sampleOrgUnits: MappedAdSnapshot['orgUnits'];
  sampleAccounts: (MappedAccount & {
    correlationState: 'correlated' | 'orphaned';
    matchedIdentityName?: string;
  })[];
  sampleResources: MappedAdSnapshot['resources'];
  sampleAssignments: MappedAdSnapshot['assignments'];
  ignoredObjects: MappedAdSnapshot['ignored'];
}

function chunkArray<T>(arr: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += size) {
    out.push(arr.slice(i, i + size));
  }
  return out;
}

export async function runAdImportPipeline(
  db: IdentraDb,
  opts: ImportPipelineOptions
): Promise<ImportPreviewOrCommitResult> {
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

  const categoryRules: ObjectCategoryRuleInput[] =
    opts.overrideCategories ??
    (dbCats && dbCats.length > 0 ? dbCats : DEFAULT_AD_OBJECT_CATEGORIES);

  const mappingRules: SystemMappingRuleInput[] =
    opts.overrideMappings ??
    (dbMaps && dbMaps.length > 0 ? dbMaps : DEFAULT_AD_MAPPINGS);

  const mapped = mapAdSnapshot(opts.rawObjects, categoryRules, mappingRules);

  // Build fast correlation lookup tables from existing DB identities
  const byEmpNum = new Map<string, (typeof existingIdentities)[number]>();
  const byEmail = new Map<string, (typeof existingIdentities)[number]>();
  const byUpn = new Map<string, (typeof existingIdentities)[number]>();
  const byExtKey = new Map<string, (typeof existingIdentities)[number]>();

  for (const idRow of existingIdentities) {
    if (idRow.employeeNumber) byEmpNum.set(idRow.employeeNumber.toLowerCase(), idRow);
    if (idRow.email) byEmail.set(idRow.email.toLowerCase(), idRow);
    if (idRow.upn) byUpn.set(idRow.upn.toLowerCase(), idRow);
    byExtKey.set(idRow.externalKey.toLowerCase(), idRow);
  }

  const correlationRules = mappingRules
    .filter((m) => m.mappingScope === 'correlation')
    .sort((a, b) => a.priority - b.priority);

  const correlateAccount = (acc: MappedAccount) => {
    for (const rule of correlationRules) {
      const rawVal = acc.rawAttributes[rule.sourceAttribute];
      const strVal = rawVal ? String(rawVal).trim().toLowerCase() : '';
      if (!strVal) continue;
      if (rule.targetField === 'employeeNumber' && byEmpNum.has(strVal)) {
        return byEmpNum.get(strVal)!;
      }
      if (rule.targetField === 'email' && byEmail.has(strVal)) {
        return byEmail.get(strVal)!;
      }
      if (rule.targetField === 'upn' && byUpn.has(strVal)) {
        return byUpn.get(strVal)!;
      }
    }
    // Fallback direct matches
    if (acc.employeeId && byEmpNum.has(acc.employeeId.toLowerCase())) {
      return byEmpNum.get(acc.employeeId.toLowerCase())!;
    }
    if (acc.email && byEmail.has(acc.email.toLowerCase())) {
      return byEmail.get(acc.email.toLowerCase())!;
    }
    if (acc.upn && byUpn.has(acc.upn.toLowerCase())) {
      return byUpn.get(acc.upn.toLowerCase())!;
    }
    if (byExtKey.has(acc.accountName.toLowerCase())) {
      return byExtKey.get(acc.accountName.toLowerCase())!;
    }
    return null;
  };

  let correlatedCount = 0;
  let orphanedCount = 0;

  const accountsWithCorrelation = mapped.accounts.map((acc) => {
    const matched = correlateAccount(acc);
    if (matched) {
      correlatedCount++;
      return {
        ...acc,
        matchedIdentityId: matched.id,
        matchedIdentityName: matched.displayName,
        correlationState: 'correlated' as const,
      };
    }
    // Auto-created Non-Human / Computer identities will be created on commit
    if (acc.autoCreateIdentity) {
      correlatedCount++;
      return {
        ...acc,
        matchedIdentityId: null as string | null,
        matchedIdentityName: `${acc.accountName} (Auto-Created ${acc.accountCategory})`,
        correlationState: 'correlated' as const,
      };
    }
    orphanedCount++;
    return {
      ...acc,
      matchedIdentityId: null as string | null,
      matchedIdentityName: undefined,
      correlationState: 'orphaned' as const,
    };
  });

  // Compute member counts per resource for preview
  const memberCountByRes = new Map<string, number>();
  for (const a of mapped.assignments) {
    memberCountByRes.set(a.resourceExternalId, (memberCountByRes.get(a.resourceExternalId) ?? 0) + 1);
  }
  const emptyResourcesCount = mapped.resources.filter(
    (r) => (memberCountByRes.get(r.externalId) ?? 0) === 0
  ).length;

  // Dry-Run Preview returns immediately without mutating PostgreSQL
  if (opts.dryRun) {
    return {
      dryRun: true,
      durationMs: Date.now() - startedAt,
      recordsRead: opts.rawObjects.length,
      categoryCounts: mapped.categoryCounts,
      summary: {
        orgUnits: mapped.orgUnits.length,
        accounts: mapped.accounts.length,
        correlatedAccounts: correlatedCount,
        orphanedAccounts: orphanedCount,
        resources: mapped.resources.length,
        emptyResources: emptyResourcesCount,
        assignments: mapped.assignments.length,
        driftDetected: mapped.assignments.length,
        ignored: mapped.ignored.length,
      },
      sampleOrgUnits: mapped.orgUnits.slice(0, 20),
      sampleAccounts: accountsWithCorrelation.slice(0, 30),
      sampleResources: mapped.resources.slice(0, 30),
      sampleAssignments: mapped.assignments.slice(0, 40),
      ignoredObjects: mapped.ignored.slice(0, 20),
    };
  }

  /* ======================================================================== */
  /* Live Transactional Commit (Batched PostgreSQL Upserts)                   */
  /* ======================================================================== */

  const runCode = `IMP-AD-${String(Date.now()).slice(-5)}`;
  const [createdRun] = await db
    .insert(importRuns)
    .values({
      tenantId: opts.tenantId,
      systemId: opts.systemId,
      runCode,
      triggerMode: opts.triggerMode,
      status: 'Running',
      recordsRead: opts.rawObjects.length,
    })
    .returning();

  const stages: { stage: string; duration: string; status: string; detail: string }[] = [];

  try {
    // 1. Upsert Organizational Units
    const tOu = Date.now();
    const ouIdByDn = new Map<string, string>();
    for (const batch of chunkArray(mapped.orgUnits, BATCH_SIZE)) {
      const upsertedOus = await db
        .insert(orgUnits)
        .values(
          batch.map((ou) => ({
            tenantId: opts.tenantId,
            systemId: opts.systemId,
            externalId: ou.externalId,
            distinguishedName: ou.distinguishedName,
            parentDn: ou.parentDn,
            name: ou.name,
            ouShort: ou.ouShort,
            isPrivileged: ou.isPrivileged,
            governanceState: ou.isPrivileged ? 'Non-Compliant' : 'Discovered',
            updatedAt: new Date(),
          }))
        )
        .onConflictDoUpdate({
          target: [orgUnits.tenantId, orgUnits.systemId, orgUnits.externalId],
          set: {
            distinguishedName: sql`excluded.distinguished_name`,
            parentDn: sql`excluded.parent_dn`,
            name: sql`excluded.name`,
            ouShort: sql`excluded.ou_short`,
            isPrivileged: sql`excluded.is_privileged`,
            updatedAt: new Date(),
          },
        })
        .returning({ id: orgUnits.id, dn: orgUnits.distinguishedName });

      for (const row of upsertedOus) {
        ouIdByDn.set(row.dn.toLowerCase(), row.id);
      }
    }
    stages.push({
      stage: '1. Organizational Units Discovery',
      duration: `${Date.now() - tOu}ms`,
      status: 'Passed',
      detail: `Upserted ${mapped.orgUnits.length} Active Directory OU container(s).`,
    });

    // 2. Auto-create identities for Computer / Service Account / gMSA categories where enabled
    const tId = Date.now();
    const autoIdentityIdByAccountExt = new Map<string, string>();
    const autoCandidates = accountsWithCorrelation.filter(
      (a) => !a.matchedIdentityId && a.autoCreateIdentity
    );
    for (const batch of chunkArray(autoCandidates, BATCH_SIZE)) {
      const insertedIds = await db
        .insert(identities)
        .values(
          batch.map((a) => ({
            tenantId: opts.tenantId,
            identityKind:
              a.accountCategory === 'computer'
                ? ('computer' as const)
                : ('non_human' as const),
            externalKey: `ad:${a.accountName.toLowerCase()}`,
            employeeNumber: a.accountCategory === 'computer' ? a.accountName : null,
            displayName: a.accountName.replace(/\$$/, ''),
            email: a.email,
            upn: a.upn ?? a.dnsHostName ?? a.accountName,
            department: a.department ?? 'IT Infrastructure',
            title:
              a.accountCategory === 'computer'
                ? a.operatingSystem ?? 'AD Computer Identity'
                : a.accountCategory === 'gmsa'
                  ? 'Group Managed Service Account (gMSA)'
                  : 'AD Service Account',
            jmlStatus: a.status === 'active' ? 'Active' : 'Disabled',
            riskScore: a.privileged ? 82 : 35,
            attributesJson: {
              sourceSystem: system.name,
              accountCategory: a.accountCategory,
              distinguishedName: a.distinguishedName,
              operatingSystem: a.operatingSystem,
              dnsHostName: a.dnsHostName,
            },
            updatedAt: new Date(),
          }))
        )
        .onConflictDoUpdate({
          target: [identities.tenantId, identities.externalKey],
          set: {
            title: sql`excluded.title`,
            jmlStatus: sql`excluded.jml_status`,
            attributesJson: sql`excluded.attributes_json`,
            updatedAt: new Date(),
          },
        })
        .returning({ id: identities.id, externalKey: identities.externalKey });

      const keyToId = new Map(insertedIds.map((r) => [r.externalKey, r.id]));
      for (const a of batch) {
        const id = keyToId.get(`ad:${a.accountName.toLowerCase()}`);
        if (id) autoIdentityIdByAccountExt.set(a.externalId, id);
      }
    }

    // 3. Upsert Accounts
    const accountIdByExt = new Map<string, { id: string; identityId: string | null }>();
    for (const batch of chunkArray(accountsWithCorrelation, BATCH_SIZE)) {
      const upsertedAccs = await db
        .insert(accounts)
        .values(
          batch.map((a) => {
            const resolvedIdentityId =
              a.matchedIdentityId ?? autoIdentityIdByAccountExt.get(a.externalId) ?? null;
            return {
              tenantId: opts.tenantId,
              systemId: opts.systemId,
              identityId: resolvedIdentityId,
              orgUnitId: a.parentOuDn ? (ouIdByDn.get(a.parentOuDn.toLowerCase()) ?? null) : null,
              externalId: a.externalId,
              accountName: a.accountName,
              upn: a.upn,
              distinguishedName: a.distinguishedName,
              accountCategory: a.accountCategory,
              status: a.status,
              correlationState: resolvedIdentityId ? ('correlated' as const) : ('orphaned' as const),
              privileged: a.privileged,
              lastLoginAt: a.lastLoginAt,
              riskScore: !resolvedIdentityId ? 85 : a.privileged ? 78 : 15,
              orphanReason: resolvedIdentityId
                ? null
                : `Imported from ${system.name} without matching authoritative identity (${a.accountCategory}).`,
              rawAttributesJson: a.rawAttributes,
              updatedAt: new Date(),
            };
          })
        )
        .onConflictDoUpdate({
          target: [accounts.tenantId, accounts.systemId, accounts.externalId],
          set: {
            identityId: sql`COALESCE(excluded.identity_id, ${accounts.identityId})`,
            orgUnitId: sql`excluded.org_unit_id`,
            accountName: sql`excluded.account_name`,
            upn: sql`excluded.upn`,
            distinguishedName: sql`excluded.distinguished_name`,
            accountCategory: sql`excluded.account_category`,
            status: sql`excluded.status`,
            correlationState: sql`CASE WHEN COALESCE(excluded.identity_id, ${accounts.identityId}) IS NOT NULL THEN 'correlated'::correlation_state ELSE 'orphaned'::correlation_state END`,
            privileged: sql`excluded.privileged`,
            lastLoginAt: sql`excluded.last_login_at`,
            rawAttributesJson: sql`excluded.raw_attributes_json`,
            updatedAt: new Date(),
          },
        })
        .returning({
          id: accounts.id,
          externalId: accounts.externalId,
          identityId: accounts.identityId,
        });

      for (const r of upsertedAccs) {
        accountIdByExt.set(r.externalId, { id: r.id, identityId: r.identityId });
      }
    }
    stages.push({
      stage: '2. Accounts Categorization & Correlation',
      duration: `${Date.now() - tId}ms`,
      status: orphanedCount > 0 ? 'Warning' : 'Passed',
      detail: `Upserted ${mapped.accounts.length} accounts (${correlatedCount} correlated, ${orphanedCount} orphaned).`,
    });

    // 4. Upsert Resources (AD Security & Distribution Groups)
    const tRes = Date.now();
    const resourceIdByExt = new Map<string, string>();
    for (const batch of chunkArray(mapped.resources, BATCH_SIZE)) {
      const upsertedRes = await db
        .insert(resources)
        .values(
          batch.map((r) => ({
            tenantId: opts.tenantId,
            systemId: opts.systemId,
            orgUnitId: r.parentOuDn ? (ouIdByDn.get(r.parentOuDn.toLowerCase()) ?? null) : null,
            externalId: r.externalId,
            name: r.name,
            technicalId: r.technicalId,
            resourceType: r.resourceType,
            sensitivity: r.sensitivity,
            ownerName: r.ownerName,
            memberCount: memberCountByRes.get(r.externalId) ?? 0,
            isPrivileged: r.isPrivileged,
            deletableInTarget: !/domain admins|enterprise admins|break-?glass/i.test(r.name),
            description: r.description,
            rawAttributesJson: r.rawAttributes,
            updatedAt: new Date(),
          }))
        )
        .onConflictDoUpdate({
          target: [resources.tenantId, resources.systemId, resources.externalId],
          set: {
            name: sql`excluded.name`,
            technicalId: sql`excluded.technical_id`,
            resourceType: sql`excluded.resource_type`,
            sensitivity: sql`excluded.sensitivity`,
            ownerName: sql`excluded.owner_name`,
            memberCount: sql`excluded.member_count`,
            isPrivileged: sql`excluded.is_privileged`,
            description: sql`excluded.description`,
            rawAttributesJson: sql`excluded.raw_attributes_json`,
            updatedAt: new Date(),
          },
        })
        .returning({ id: resources.id, externalId: resources.externalId });

      for (const row of upsertedRes) {
        resourceIdByExt.set(row.externalId, row.id);
      }
    }
    stages.push({
      stage: '3. Resources & Entitlements Catalog Sync',
      duration: `${Date.now() - tRes}ms`,
      status: emptyResourcesCount > 0 ? 'Warning' : 'Passed',
      detail: `Upserted ${mapped.resources.length} resources (${emptyResourcesCount} empty groups flagged).`,
    });

    // 5. Upsert Resource Assignments (Desired vs. Actual Reconciliation)
    const tAssign = Date.now();
    let driftDetected = 0;
    const resolvedAssignmentRows = mapped.assignments
      .map((a) => {
        const acc = accountIdByExt.get(a.accountExternalId);
        const resId = resourceIdByExt.get(a.resourceExternalId);
        if (!acc || !resId) return null;
        // Flag newly discovered direct AD memberships for unowned/privileged/external accounts as drift
        const isDrift = !acc.identityId || /vault|tier0|sap-ap|wire/i.test(a.resourceName);
        if (isDrift) driftDetected++;
        return {
          tenantId: opts.tenantId,
          systemId: opts.systemId,
          accountId: acc.id,
          resourceId: resId,
          identityId: acc.identityId,
          source: a.source,
          reconciledState: isDrift ? ('drift' as const) : ('reconciled' as const),
          isNested: a.isNested,
          lastSeenImportId: createdRun.id,
          updatedAt: new Date(),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    for (const batch of chunkArray(resolvedAssignmentRows, BATCH_SIZE)) {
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
            lastSeenImportId: createdRun.id,
            updatedAt: new Date(),
          },
        });
    }
    stages.push({
      stage: '4. Resource Assignments & Drift Reconciliation',
      duration: `${Date.now() - tAssign}ms`,
      status: driftDetected > 0 ? 'Warning' : 'Passed',
      detail: `Reconciled ${resolvedAssignmentRows.length} group memberships (${driftDetected} direct drift alerts).`,
    });

    // 6. Auto-raise Governance Assurance Findings for Newly Discovered Orphans & Empty Groups
    const newFindings = [
      ...accountsWithCorrelation
        .filter((a) => a.correlationState === 'orphaned')
        .slice(0, 50)
        .map((a) => ({
          tenantId: opts.tenantId,
          findingKind: 'assurance' as const,
          externalCode: `GA-ORP-${system.code}-${a.externalId.slice(0, 12)}`,
          controlOrPolicyId: 'ga-orphans',
          controlOrPolicyCode: 'GA-CTRL-04',
          controlOrPolicyName: 'Orphaned Accounts',
          domain: 'Account Integrity',
          severity: a.privileged ? 'Critical' : 'High',
          objectType: 'Account',
          objectName: a.accountName,
          targetSystem: system.name,
          detail: `Uncorrelated ${a.accountCategory} imported from ${system.name} (${a.distinguishedName}).`,
          suggestedFix: 'Correlate to authoritative HR identity or quarantine via Orphan Adoption',
          riskScore: a.privileged ? 92 : 76,
          status: 'Open' as const,
        })),
      ...mapped.resources
        .filter((r) => (memberCountByRes.get(r.externalId) ?? 0) === 0)
        .slice(0, 50)
        .map((r) => ({
          tenantId: opts.tenantId,
          findingKind: 'assurance' as const,
          externalCode: `GA-EMP-${system.code}-${r.externalId.slice(0, 12)}`,
          controlOrPolicyId: 'ga-empty-entitlements',
          controlOrPolicyCode: 'GA-CTRL-07',
          controlOrPolicyName: 'Empty Target Entitlements',
          domain: 'Access Hygiene',
          severity: 'Medium',
          objectType: 'Entitlement',
          objectName: r.name,
          targetSystem: system.name,
          detail: `Active Directory ${r.resourceType} discovered with 0 members (${r.technicalId}).`,
          suggestedFix: 'Trigger target-system AD group deletion task or approve retention exception',
          riskScore: 48,
          status: 'Open' as const,
        })),
    ];

    if (newFindings.length > 0) {
      await db
        .insert(governanceFindings)
        .values(newFindings)
        .onConflictDoNothing({
          target: [governanceFindings.tenantId, governanceFindings.externalCode],
        });
    }

    const durationMs = Date.now() - startedAt;
    const finalStatus =
      orphanedCount > 0 || emptyResourcesCount > 0
        ? ('Completed with Warnings' as const)
        : ('Completed' as const);

    await Promise.all([
      db
        .update(importRuns)
        .set({
          status: finalStatus,
          accountsUpserted: mapped.accounts.length,
          resourcesUpserted: mapped.resources.length,
          assignmentsUpserted: resolvedAssignmentRows.length,
          orgUnitsUpserted: mapped.orgUnits.length,
          orphansDetected: orphanedCount,
          driftDetected,
          warnings: orphanedCount + emptyResourcesCount,
          durationMs,
          stagesJson: stages,
          completedAt: new Date(),
        })
        .where(eq(importRuns.id, createdRun.id)),
      db
        .update(systems)
        .set({ status: 'Connected', lastSyncAt: new Date(), updatedAt: new Date() })
        .where(eq(systems.id, opts.systemId)),
      db.insert(auditLogs).values({
        tenantId: opts.tenantId,
        actor: opts.actorName,
        actorUserId: opts.actorUserId ?? null,
        processTag: 'AD-IMPORT',
        tone: 'emerald',
        action: `Committed ${system.name} import (${runCode}): ${mapped.accounts.length} accounts, ${mapped.resources.length} resources, ${resolvedAssignmentRows.length} assignments, ${mapped.orgUnits.length} OUs (${orphanedCount} orphans).`,
        target: system.name,
        batchCode: runCode,
      }),
    ]);

    return {
      dryRun: false,
      importRunId: createdRun.id,
      runCode,
      durationMs,
      recordsRead: opts.rawObjects.length,
      categoryCounts: mapped.categoryCounts,
      summary: {
        orgUnits: mapped.orgUnits.length,
        accounts: mapped.accounts.length,
        correlatedAccounts: correlatedCount,
        orphanedAccounts: orphanedCount,
        resources: mapped.resources.length,
        emptyResources: emptyResourcesCount,
        assignments: resolvedAssignmentRows.length,
        driftDetected,
        ignored: mapped.ignored.length,
      },
      sampleOrgUnits: mapped.orgUnits.slice(0, 20),
      sampleAccounts: accountsWithCorrelation.slice(0, 30),
      sampleResources: mapped.resources.slice(0, 30),
      sampleAssignments: mapped.assignments.slice(0, 40),
      ignoredObjects: mapped.ignored.slice(0, 20),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await db
      .update(importRuns)
      .set({
        status: 'Failed',
        errors: 1,
        errorSummary: message,
        durationMs: Date.now() - startedAt,
        stagesJson: stages,
        completedAt: new Date(),
      })
      .where(eq(importRuns.id, createdRun.id));
    throw err;
  }
}
