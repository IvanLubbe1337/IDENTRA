import { eq, sql } from 'drizzle-orm';
import { loadLocalEnv } from '../loadEnv';
import { getDb, getPgPool } from './client';

loadLocalEnv();
import {
  accessReviews,
  appUsers,
  auditLogs,
  governanceFindings,
  identities,
  provisioningJobs,
  systemMappings,
  systemObjectCategories,
  systems,
  systemSecrets,
  tenants,
} from './schema';
import { hashPassword } from '../security/auth';
import { encryptSecret, generateRandomTokenHex } from '../security/vault';
import { DEFAULT_AD_MAPPINGS, DEFAULT_AD_OBJECT_CATEGORIES } from '../ad/categorizer';
import { SAMPLE_AD_DIRECTORY_SNAPSHOT } from '../ad/ldifParser';
import { runAdImportPipeline } from '../ad/importPipeline';
import { ENTRA_ID_PRESET, SCIM_2_PRESET } from '../connectors/presets';
import { runApiImportPipeline } from '../connectors/apiImportPipeline';
import {
  INITIAL_DEMO_PEOPLE,
  INITIAL_DEMO_NON_HUMAN,
  INITIAL_DEMO_REVIEWS,
  INITIAL_GOVERNANCE_CONTROLS,
} from '../../src/data/demoSampleData';
import { INITIAL_DEMO_COMPUTERS } from '../../src/data/computerManagementData';
import { INITIAL_POLICY_VIOLATIONS } from '../../src/data/bulkScaleData';

async function seedTenant() {
  const db = getDb();

  // 0. Harden Supabase PostgREST exposure: keep RLS enabled and revoke public anon/authenticated roles.
  //    Safe no-op for standard on-prem PostgreSQL where `anon`/`authenticated` roles do not exist.
  await db.execute(sql`
    DO $$
    DECLARE tbl text;
    BEGIN
      FOR tbl IN
        SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename IN (
            'tenants','app_users','sessions','systems','system_secrets',
            'system_object_categories','system_mappings','identities','org_units',
            'accounts','resources','resource_assignments','import_runs',
            'access_reviews','governance_findings','audit_logs','provisioning_jobs'
          )
      LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
          EXECUTE format('REVOKE ALL ON public.%I FROM anon', tbl);
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
          EXECUTE format('REVOKE ALL ON public.%I FROM authenticated', tbl);
        END IF;
      END LOOP;
    END $$;
  `);

  // 1. Ensure Demo Sandbox & Production tenants exist
  const [demoTenant] = await db
    .insert(tenants)
    .values({
      slug: 'demo-sandbox',
      name: 'IDENTRA Enterprise Demo Sandbox',
      isDemo: true,
    })
    .onConflictDoUpdate({
      target: tenants.slug,
      set: { name: 'IDENTRA Enterprise Demo Sandbox' },
    })
    .returning();

  await db
    .insert(tenants)
    .values({
      slug: 'production-corp',
      name: 'IDENTRA Corporate Production',
      isDemo: false,
    })
    .onConflictDoNothing({ target: tenants.slug });

  const tenantId = demoTenant.id;

  // 2. Bootstrap Admin User
  const adminEmail = process.env.IDENTRA_BOOTSTRAP_ADMIN_EMAIL ?? 'admin@identra-corp.io';
  const adminPassword = process.env.IDENTRA_BOOTSTRAP_ADMIN_PASSWORD ?? 'ChangeMe!Identra2026';

  const [adminUser] = await db
    .insert(appUsers)
    .values({
      tenantId,
      email: adminEmail.toLowerCase(),
      displayName: 'IDENTRA Administrator',
      passwordHash: hashPassword(adminPassword),
      role: 'admin',
      active: true,
    })
    .onConflictDoNothing({ target: [appUsers.tenantId, appUsers.email] })
    .returning();

  // 3. Seed Core Onboarded Systems / Connectors
  const seedSystems = [
    {
      code: 'CONN-AD-01',
      name: 'Active Directory (corp.identra.net)',
      description:
        'Primary on-premises Active Directory forest connected via Hybrid LDAPS / Signed PowerShell Collector with objectGUID anchor, OU governance, and categorized account/resource mapping.',
      connectorType: 'ldap-ad' as const,
      category: 'IdP',
      tier: 'Tier-0',
      environment: 'Production',
      status: 'Connected' as const,
      provisioningMode: 'Simulation Mode (Dry-Run)' as const,
      authoritativeSource: false,
      owner: 'David Kalu',
      configJson: {
        ingestionMode: 'agent_push',
        domainFqdn: 'corp.identra.net',
        url: 'ldaps://dc01.corp.identra.net:636',
        port: 636,
        useLdaps: true,
        baseDn: 'DC=corp,DC=identra,DC=net',
        userSearchBaseDn: 'OU=Companies,DC=corp,DC=identra,DC=net',
        groupSearchBaseDn: 'OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        computerSearchBaseDn: 'DC=corp,DC=identra,DC=net',
        ouSearchBaseDn: 'DC=corp,DC=identra,DC=net',
        userLdapFilter: '(&(objectCategory=person)(objectClass=user))',
        groupLdapFilter: '(objectCategory=group)',
        computerLdapFilter: '(objectCategory=computer)',
        pageSize: 1000,
        anchorAttribute: 'objectGUID',
        rejectUnauthorized: true,
        bindDn: 'CN=svc_identra_iga,OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net',
      },
      secrets: [
        {
          key: 'connection_string',
          value: 'ldaps://dc01.corp.identra.net:636/DC=corp,DC=identra,DC=net?ssl=true',
        },
        { key: 'bind_password', value: 'SeededVaultOnly!AdBind#2026' },
        { key: 'ingest_hmac_secret', value: generateRandomTokenHex(32) },
      ],
    },
    {
      code: 'CONN-ENTRA-01',
      name: 'Microsoft Entra ID',
      description: 'Cloud IdP, M365 license SKUs, security groups, Tier-0 roles & Graph v1.0 provisioning.',
      connectorType: 'entra-id' as const,
      category: 'IdP',
      tier: 'Tier-0',
      environment: 'Production',
      status: 'Connected' as const,
      provisioningMode: 'Simulation Mode (Dry-Run)' as const,
      authoritativeSource: false,
      owner: 'Sarah Jenkins',
      configJson: ENTRA_ID_PRESET.config as unknown as Record<string, unknown>,
      secrets: [
        {
          key: 'connection_string',
          value: 'https://graph.microsoft.com/v1.0/tenants/identra-demo?auth=client_credentials',
        },
        { key: 'client_secret', value: 'SeededEntraClientSecret!2026' },
      ],
    },
    {
      code: 'CONN-SCIM-01',
      name: 'Okta Workforce (SCIM 2.0)',
      description: 'RFC 7644 SCIM 2.0 SaaS application supporting /Users, /Groups & PatchOp provisioning.',
      connectorType: 'scim' as const,
      category: 'SaaS',
      tier: 'Tier-1',
      environment: 'Production',
      status: 'Connected' as const,
      provisioningMode: 'Simulation Mode (Dry-Run)' as const,
      authoritativeSource: false,
      owner: 'Priya Nair',
      configJson: SCIM_2_PRESET.config as unknown as Record<string, unknown>,
      secrets: [
        { key: 'bearer_token', value: 'SeededScimBearerToken!2026' },
      ],
    },
    {
      code: 'CONN-SAP-01',
      name: 'SAP S/4HANA Finance',
      description: 'Regulated SOX 404 ERP roles, AP-Clerk & Treasury payment release entitlements.',
      connectorType: 'rest-api' as const,
      category: 'ERP',
      tier: 'Tier-0',
      environment: 'Production',
      status: 'Connected' as const,
      provisioningMode: 'Simulation Mode (Dry-Run)' as const,
      authoritativeSource: false,
      owner: 'David Chen',
      configJson: { baseUrl: 'https://sap-btp.eu10.identra.internal/api/v2/iam' },
      secrets: [
        { key: 'connection_string', value: 'https://sap-btp.eu10.identra.internal/api/v2/iam' },
        { key: 'client_secret', value: 'SeededSapOAuthSecret!2026' },
      ],
    },
  ];

  let adSystemId: string | null = null;
  let entraSystemId: string | null = null;
  let scimSystemId: string | null = null;

  for (const s of seedSystems) {
    const [inserted] = await db
      .insert(systems)
      .values({
        tenantId,
        code: s.code,
        name: s.name,
        description: s.description,
        connectorType: s.connectorType,
        category: s.category,
        tier: s.tier,
        environment: s.environment,
        status: s.status,
        provisioningMode: s.provisioningMode,
        authoritativeSource: s.authoritativeSource,
        owner: s.owner,
        configJson: s.configJson,
      })
      .onConflictDoUpdate({
        target: [systems.tenantId, systems.code],
        set: { name: s.name, updatedAt: new Date() },
      })
      .returning();

    if (s.connectorType === 'ldap-ad') adSystemId = inserted.id;
    if (s.connectorType === 'entra-id') entraSystemId = inserted.id;
    if (s.connectorType === 'scim') scimSystemId = inserted.id;

    for (const sec of s.secrets) {
      const env = encryptSecret(sec.value, {
        tenantId,
        systemId: inserted.id,
        secretKey: sec.key,
      });
      await db
        .insert(systemSecrets)
        .values({
          tenantId,
          systemId: inserted.id,
          secretKey: sec.key,
          vaultRef: `vault://${demoTenant.slug}/${s.code.toLowerCase()}/${sec.key}`,
          ...env,
        })
        .onConflictDoNothing({ target: [systemSecrets.systemId, systemSecrets.secretKey] });
    }
  }

  // 4. Seed Default AD Categorization & Mapping Rules if AD system has none yet
  if (adSystemId) {
    const existingCats = await db
      .select({ id: systemObjectCategories.id })
      .from(systemObjectCategories)
      .where(eq(systemObjectCategories.systemId, adSystemId))
      .limit(1);

    if (existingCats.length === 0) {
      await db.insert(systemObjectCategories).values(
        DEFAULT_AD_OBJECT_CATEGORIES.map((c) => ({
          tenantId,
          systemId: adSystemId!,
          priority: c.priority,
          name: c.name,
          description: c.description,
          ldapObjectClass: c.ldapObjectClass,
          predicatesJson: c.predicatesJson,
          targetEntity: c.targetEntity,
          categoryCode: c.categoryCode,
          defaultSensitivity: c.defaultSensitivity,
          autoCreateIdentity: c.autoCreateIdentity,
          enabled: c.enabled,
        }))
      );
    }

    const existingMaps = await db
      .select({ id: systemMappings.id })
      .from(systemMappings)
      .where(eq(systemMappings.systemId, adSystemId))
      .limit(1);

    if (existingMaps.length === 0) {
      await db.insert(systemMappings).values(
        DEFAULT_AD_MAPPINGS.map((m) => ({
          tenantId,
          systemId: adSystemId!,
          mappingScope: m.mappingScope,
          sourceAttribute: m.sourceAttribute,
          targetField: m.targetField,
          direction: m.direction,
          transformExpr: m.transformExpr,
          priority: m.priority,
          isAnchor: m.isAnchor,
          isSensitive: m.isSensitive,
          required: m.required,
        }))
      );
    }
  }

  // 4b. Seed Default Entra ID & SCIM 2.0 Categorization & Mapping Rules if missing
  for (const [sysId, preset] of [
    [entraSystemId, ENTRA_ID_PRESET],
    [scimSystemId, SCIM_2_PRESET],
  ] as const) {
    if (!sysId) continue;
    const existingCats = await db
      .select({ id: systemObjectCategories.id })
      .from(systemObjectCategories)
      .where(eq(systemObjectCategories.systemId, sysId))
      .limit(1);
    if (existingCats.length === 0) {
      await db.insert(systemObjectCategories).values(
        preset.categories.map((c) => ({ tenantId, systemId: sysId, ...c }))
      );
    }
    const existingMaps = await db
      .select({ id: systemMappings.id })
      .from(systemMappings)
      .where(eq(systemMappings.systemId, sysId))
      .limit(1);
    if (existingMaps.length === 0) {
      await db.insert(systemMappings).values(
        preset.mappings.map((m) => ({ tenantId, systemId: sysId, ...m }))
      );
    }
  }

  // 5. Seed Identities (People + Non-Human IDs + Computers)
  const identityRows = [
    ...INITIAL_DEMO_PEOPLE.map((p) => ({
      tenantId,
      identityKind: (p.type === 'Contractor' ? 'contractor' : 'employee') as
        | 'contractor'
        | 'employee',
      externalKey: p.id,
      employeeNumber: p.employeeNumber,
      displayName: p.name,
      firstName: p.firstName,
      lastName: p.lastName,
      email: p.email,
      upn: p.upn,
      department: p.department,
      title: p.title,
      location: p.location,
      managerName: p.manager,
      jmlStatus: p.jmlStatus,
      riskScore: p.riskScore,
      sodAlert: Boolean(p.sodAlert),
      attributesJson: {
        samAccountName: p.samAccountName,
        companyName: p.companyName,
        costCenterCode: p.costCenterCode,
        orgUnitName: p.orgUnitName,
        roles: p.roles,
        applications: p.applications,
        hrStartDate: p.hrStartDate,
        hrEndDate: p.hrEndDate,
        contractType: p.contractType,
      },
    })),
    ...INITIAL_DEMO_NON_HUMAN.map((n) => ({
      tenantId,
      identityKind: 'non_human' as const,
      externalKey: n.id,
      displayName: n.name,
      department: 'Platform & Cloud Engineering',
      title: n.kind,
      ownerName: n.owner,
      jmlStatus: n.status,
      riskScore: n.status === 'Shadow Drift' ? 91 : 22,
      sodAlert: n.status === 'Shadow Drift',
      attributesJson: {
        kind: n.kind,
        targetSystem: n.targetSystem,
        privilegeScope: n.privilegeScope,
        lastRotated: n.lastRotated,
      },
    })),
    ...INITIAL_DEMO_COMPUTERS.map((c) => ({
      tenantId,
      identityKind: 'computer' as const,
      externalKey: c.id,
      employeeNumber: c.samAccountName,
      displayName: c.hostname,
      upn: c.samAccountName,
      department: c.department,
      title: c.osVersion,
      ownerName: c.businessOwner,
      jmlStatus: c.status,
      riskScore: c.riskScore,
      sodAlert: c.sodAlerts.length > 0,
      attributesJson: {
        objectGuid: c.objectGuid,
        distinguishedName: c.distinguishedName,
        ouShort: c.ouShort,
        computerKind: c.computerKind,
        technicalCustodian: c.technicalCustodian,
        lapsEnabled: c.lapsEnabled,
        bitLockerEncrypted: c.bitLockerEncrypted,
      },
    })),
  ];

  await db
    .insert(identities)
    .values(identityRows)
    .onConflictDoNothing({ target: [identities.tenantId, identities.externalKey] });

  // 6. Execute Real AD + Entra ID + SCIM 2.0 Import Pipelines on Sample Snapshots
  if (adSystemId) {
    await runAdImportPipeline(db, {
      tenantId,
      systemId: adSystemId,
      rawObjects: SAMPLE_AD_DIRECTORY_SNAPSHOT,
      triggerMode: 'sample_snapshot',
      actorName: 'Seed Bootstrap (AD Pipeline)',
      actorUserId: adminUser?.id ?? null,
      dryRun: false,
    });
  }
  if (entraSystemId) {
    await runApiImportPipeline(db, {
      tenantId,
      systemId: entraSystemId,
      sourceMode: 'sample_snapshot',
      actorName: 'Seed Bootstrap (Microsoft Graph)',
      actorUserId: adminUser?.id ?? null,
      dryRun: false,
    });
  }
  if (scimSystemId) {
    await runApiImportPipeline(db, {
      tenantId,
      systemId: scimSystemId,
      sourceMode: 'sample_snapshot',
      actorName: 'Seed Bootstrap (SCIM 2.0)',
      actorUserId: adminUser?.id ?? null,
      dryRun: false,
    });
  }

  // 6b. Seed Initial Outbound Provisioning Jobs (Simulation Mode previews)
  if (entraSystemId && scimSystemId) {
    await db
      .insert(provisioningJobs)
      .values([
        {
          tenantId,
          systemId: entraSystemId,
          jobCode: 'PRV-2026-8801',
          identityName: 'Liam External (B2B Consultant)',
          identityEmail: 'liam@partner.io',
          targetObjectName: 'Global Administrator',
          operation: 'Revoke Entitlement',
          status: 'Simulation Mode',
          executionMode: 'dry_run',
          triggeredBy: 'Tier-0 Guest Drift Policy (GA-CTRL-01)',
          requestMethod: 'DELETE',
          requestUrl:
            'https://graph.microsoft.com/v1.0/groups/ent-role-ga/members/ent-u-004/$ref',
          requestPayloadJson: null,
          mappingsJson: [
            {
              attribute: 'membership',
              before: 'Global Administrator',
              after: null,
              sourceRule: 'Provisioning Operation: Revoke Entitlement',
            },
          ],
        },
        {
          tenantId,
          systemId: scimSystemId,
          jobCode: 'PRV-2026-8802',
          identityName: 'Legacy Vendor Account',
          identityEmail: 'orphan.contractor@vendor.io',
          targetObjectName: 'orphan.contractor@vendor.io',
          operation: 'Disable Account',
          status: 'Simulation Mode',
          executionMode: 'dry_run',
          triggeredBy: 'Orphaned SCIM Account Quarantine',
          requestMethod: 'PATCH',
          requestUrl: 'https://api.example-saas.com/scim/v2/Users/scim-u-103',
          requestPayloadJson: {
            schemas: ['urn:ietf:params:scim:api:messages:2.0:PatchOp'],
            Operations: [{ op: 'replace', path: 'active', value: false }],
          },
          mappingsJson: [
            {
              attribute: 'accountStatus',
              before: 'active',
              after: 'disabled',
              sourceRule: 'Provisioning Operation: Disable Account',
            },
          ],
        },
      ])
      .onConflictDoNothing({ target: [provisioningJobs.tenantId, provisioningJobs.jobCode] });
  }

  // 7. Seed Access Reviews
  await db
    .insert(accessReviews)
    .values(
      INITIAL_DEMO_REVIEWS.map((r) => ({
        tenantId,
        externalCode: r.id,
        identityName: r.identity,
        identityTitle: r.identityTitle,
        department: r.department,
        accessType: r.accessType,
        roleOrEntitlement: r.roleOrEntitlement,
        technicalId: r.technicalId,
        application: r.application,
        reviewer: r.reviewer,
        workflowType: r.workflowType,
        workflowCode: r.workflowCode,
        risk: r.risk,
        usageSignal: r.usageSignal,
        aiRecommendation: r.aiRecommendation,
        reason: r.reason,
        decision: r.decision,
        metadataJson: {
          parentBusinessRole: r.parentBusinessRole,
          monthlyCost: r.monthlyCost,
          triggeredBy: r.triggeredBy,
          escalationPolicy: r.escalationPolicy,
          workflowStages: r.workflowStages,
          identitySnapshot: r.identitySnapshot,
          entitlementDetails: r.entitlementDetails,
        },
      }))
    )
    .onConflictDoNothing({ target: [accessReviews.tenantId, accessReviews.externalCode] });

  // 8. Seed Unified Governance Assurance + SoD Findings
  const findingRows = [
    ...INITIAL_GOVERNANCE_CONTROLS.flatMap((ctrl) =>
      ctrl.violations.map((v) => ({
        tenantId,
        findingKind: 'assurance' as const,
        externalCode: v.id,
        controlOrPolicyId: ctrl.id,
        controlOrPolicyCode: ctrl.code,
        controlOrPolicyName: ctrl.name,
        domain: ctrl.domain,
        severity: ctrl.severity,
        objectType: v.objectType,
        objectName: v.objectName,
        targetSystem: v.targetSystem ?? null,
        detail: v.detail,
        suggestedFix: v.suggestedFix,
        riskScore: ctrl.severity === 'Critical' ? 88 : ctrl.severity === 'High' ? 74 : 48,
        status: v.resolved ? ('Resolved' as const) : ('Open' as const),
        metadataJson: {
          technicalId: v.technicalId,
          daysEmpty: v.daysEmpty,
          deletableInTarget: v.deletableInTarget,
          nonDeletableReason: v.nonDeletableReason,
        },
      }))
    ),
    ...INITIAL_POLICY_VIOLATIONS.map((pv) => ({
      tenantId,
      findingKind: 'sod' as const,
      externalCode: pv.violationCode,
      controlOrPolicyId: pv.policyId,
      controlOrPolicyCode: pv.policyCode,
      controlOrPolicyName: pv.policyName,
      domain: pv.domain,
      severity: pv.severity,
      objectType: pv.identityType,
      objectName: pv.identityName,
      targetSystem: pv.application,
      department: pv.department,
      conflictingAccess: pv.conflictingAccess,
      detail: pv.detail,
      suggestedFix: `Revoke conflicting privilege under ${pv.policyCode}`,
      riskScore: pv.riskScore,
      status: pv.status,
      assignedSteward: pv.owner,
    })),
  ];

  await db
    .insert(governanceFindings)
    .values(findingRows)
    .onConflictDoNothing({ target: [governanceFindings.tenantId, governanceFindings.externalCode] });

  await db.insert(auditLogs).values({
    tenantId,
    actor: 'System Seed',
    actorUserId: adminUser?.id ?? null,
    processTag: 'DB-SEED',
    tone: 'sky',
    action: `Initialized PostgreSQL Core Spine for tenant "${demoTenant.slug}" with encrypted vault secrets and Active Directory onboarding rules.`,
    target: 'PostgreSQL Core Spine',
  });

  console.log(
    `[IDENTRA Seed] Seeded tenant "${demoTenant.slug}" (${tenantId}). Admin user: ${adminEmail}`
  );
}

seedTenant()
  .then(async () => {
    await getPgPool().end();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error('[IDENTRA Seed Error]', err);
    await getPgPool().end().catch(() => {});
    process.exit(1);
  });
