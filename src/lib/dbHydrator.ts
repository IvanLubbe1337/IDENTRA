import type {
  DemoApplication,
  DemoAuditEntry,
  DemoEntitlement,
  DemoImportRun,
  DemoNonHuman,
  DemoOrganizationalUnit,
  DemoPerson,
  DemoProvisioningJob,
  DemoReviewItem,
  DemoTargetAccount,
} from '@/data/demoSampleData';
import type { DemoComputerObject } from '@/data/computerManagementData';
import type { DemoPolicyViolation, PolicyViolationStatus } from '@/data/bulkScaleData';
import type { BootstrapResponse } from '@/lib/apiClient';

/**
 * Pure mappers transforming normalized PostgreSQL bootstrap rows into IDENTRA's
 * console view models so every existing POC view works seamlessly against live DB data.
 */
export function mapBootstrapToStorePatch(data: BootstrapResponse): {
  applications: DemoApplication[];
  people: DemoPerson[];
  nonHumans: DemoNonHuman[];
  computers: DemoComputerObject[];
  adOus: DemoOrganizationalUnit[];
  accounts: DemoTargetAccount[];
  entitlements: DemoEntitlement[];
  importRuns: DemoImportRun[];
  reviews: DemoReviewItem[];
  policyViolations: DemoPolicyViolation[];
  auditLog: DemoAuditEntry[];
  provisioningJobs: DemoProvisioningJob[];
} {
  const sysNameById = new Map(data.systems.map((s) => [s.id, s.name]));
  const identityById = new Map(
    data.identities.map((i) => [String(i.id), i as Record<string, unknown>])
  );
  const accountById = new Map(
    data.accounts.map((a) => [String(a.id), a as Record<string, unknown>])
  );
  const resourceById = new Map(
    data.resources.map((r) => [String(r.id), r as Record<string, unknown>])
  );

  // Count accounts & resources per system
  const accCountBySys = new Map<string, number>();
  const resCountBySys = new Map<string, number>();
  for (const a of data.accounts) {
    const sid = String(a.systemId ?? '');
    accCountBySys.set(sid, (accCountBySys.get(sid) ?? 0) + 1);
  }
  for (const r of data.resources) {
    const sid = String(r.systemId ?? '');
    resCountBySys.set(sid, (resCountBySys.get(sid) ?? 0) + 1);
  }

  const applications: DemoApplication[] = data.systems.map((s) => ({
    id: s.id,
    name: s.name,
    category: (s.category as DemoApplication['category']) || 'IdP',
    tier: (s.tier as DemoApplication['tier']) || 'Tier-1',
    accounts: accCountBySys.get(s.id) ?? 0,
    entitlements: resCountBySys.get(s.id) ?? 0,
    connector: `${s.connectorType.toUpperCase()} · ${s.code}`,
    parity: s.status === 'Connected' ? 100 : 94,
    status: s.status === 'Connected' ? 'Synced' : 'Drift Detected',
    lastSync: s.lastSyncAt ? new Date(s.lastSyncAt).toLocaleTimeString().slice(0, 5) : 'Never',
  }));

  const people: DemoPerson[] = data.identities
    .filter((i) => i.identityKind === 'employee' || i.identityKind === 'contractor')
    .map((i) => {
      const attrs = (i.attributesJson ?? {}) as Record<string, unknown>;
      const displayName = String(i.displayName ?? '');
      const [fn, ...rest] = displayName.split(' ');
      return {
        id: String(i.id),
        employeeNumber: String(i.employeeNumber ?? i.externalKey ?? ''),
        firstName: String(i.firstName ?? fn ?? ''),
        lastName: String(i.lastName ?? rest.join(' ') ?? ''),
        name: displayName,
        email: String(i.email ?? ''),
        upn: String(i.upn ?? i.email ?? ''),
        samAccountName: String(
          attrs.samAccountName ?? displayName.toLowerCase().replace(/\s+/g, '.')
        ),
        title: String(i.title ?? ''),
        department: String(i.department ?? 'Unassigned'),
        departmentRefId: 'dept-finance',
        companyName: String(attrs.companyName ?? 'IDENTRA Global Holdings Ltd'),
        companyRefId: 'comp-identra-uk',
        orgUnitName: String(attrs.orgUnitName ?? 'Corporate Users'),
        orgUnitRefId: 'ou-uk-fin',
        costCenterCode: String(attrs.costCenterCode ?? 'CC-4100'),
        costCenterRefId: 'cc-4100',
        location: String(i.location ?? 'London, UK'),
        type: i.identityKind === 'contractor' ? 'Contractor' : 'Employee',
        contractType: String(
          attrs.contractType ??
            (i.identityKind === 'contractor' ? 'External Contractor' : 'Permanent Full-Time')
        ),
        hrStartDate: String(attrs.hrStartDate ?? '2025-01-15'),
        hrEndDate: attrs.hrEndDate ? String(attrs.hrEndDate) : null,
        sourceSystem: 'PostgreSQL Core Spine',
        sourceRefId: 'src-workday',
        sourceExternalId: String(i.externalKey ?? i.id),
        lastHrSync: i.updatedAt ? new Date(String(i.updatedAt)).toLocaleTimeString() : 'Live',
        jmlStatus: (i.jmlStatus as DemoPerson['jmlStatus']) || 'Active',
        riskScore: Number(i.riskScore ?? 10),
        roles: Array.isArray(attrs.roles) ? (attrs.roles as string[]) : [],
        applications: Array.isArray(attrs.applications)
          ? (attrs.applications as string[])
          : ['Active Directory'],
        manager: String(i.managerName ?? 'Sarah Jenkins'),
        managerRefId: 'mgr-claire',
        contextRefIds: [],
        lastAttestation: '2026-11-15',
        sodAlert: i.sodAlert ? 'Active SoD / Policy Alert' : undefined,
        changeHistory: [],
      };
    });

  const nonHumans: DemoNonHuman[] = data.identities
    .filter((i) => i.identityKind === 'non_human')
    .map((i) => {
      const attrs = (i.attributesJson ?? {}) as Record<string, unknown>;
      return {
        id: String(i.id),
        name: String(i.displayName ?? ''),
        kind: (attrs.kind as DemoNonHuman['kind']) || 'Service Account',
        owner: String(i.ownerName ?? 'Platform Security'),
        targetSystem: String(attrs.targetSystem ?? attrs.sourceSystem ?? 'Active Directory'),
        privilegeScope: String(attrs.privilegeScope ?? i.title ?? 'Scoped Service Principal'),
        lastRotated: String(attrs.lastRotated ?? 'Today'),
        riskScore: Number(i.riskScore ?? 25),
        status: (i.jmlStatus as DemoNonHuman['status']) || 'Governed',
      };
    });

  const computers: DemoComputerObject[] = data.identities
    .filter((i) => i.identityKind === 'computer')
    .map((i) => {
      const attrs = (i.attributesJson ?? {}) as Record<string, unknown>;
      const host = String(i.displayName ?? '');
      return {
        id: String(i.id),
        hostname: host,
        samAccountName: String(i.upn ?? `${host}$`),
        identityClassification: 'Computer Identity (NHI · Machine)',
        objectGuid: String(attrs.objectGuid ?? i.id),
        distinguishedName: String(attrs.distinguishedName ?? `CN=${host},DC=corp,DC=identra,DC=net`),
        ouShort: String(attrs.ouShort ?? 'Tier1 / Servers'),
        domain: 'corp.identra.net',
        computerKind: (attrs.computerKind as DemoComputerObject['computerKind']) || 'Application Server',
        osVersion: String(attrs.operatingSystem ?? i.title ?? 'Windows Server 2022'),
        importSource: 'Active Directory (LDAPS)',
        businessOwner: i.ownerName ? String(i.ownerName) : null,
        technicalCustodian: attrs.technicalCustodian ? String(attrs.technicalCustodian) : null,
        department: String(i.department ?? 'IT Infrastructure'),
        status: (i.jmlStatus as DemoComputerObject['status']) || 'Active',
        lapsEnabled: Boolean(attrs.lapsEnabled ?? true),
        lapsLastRotated: '2026-12-01',
        bitLockerEncrypted: Boolean(attrs.bitLockerEncrypted ?? true),
        lastLogon: i.updatedAt ? new Date(String(i.updatedAt)).toISOString().slice(0, 16).replace('T', ' ') : 'Live',
        daysInactive: 0,
        riskScore: Number(i.riskScore ?? 30),
        adGroupMemberships: [],
        localAdmins: [],
        sodAlerts: i.sodAlert ? ['Policy compliance review required'] : [],
      };
    });

  const adOus: DemoOrganizationalUnit[] = data.orgUnits.map((o) => {
    const isPriv = Boolean(o.isPrivileged);
    const hasOwner = Boolean(o.businessOwner);
    return {
      id: String(o.id),
      objectGuid: String(o.externalId ?? o.id),
      name: String(o.name ?? ''),
      distinguishedName: String(o.distinguishedName ?? ''),
      parentOuId: null,
      parentDn: String(o.parentDn ?? 'DC=corp,DC=identra,DC=net'),
      description: `Discovered from ${sysNameById.get(String(o.systemId)) ?? 'Active Directory'}`,
      domain: 'corp.identra.net',
      businessOwner: o.businessOwner ? String(o.businessOwner) : null,
      technicalCustodian: o.technicalCustodian ? String(o.technicalCustodian) : null,
      createdDate: '2025-01-10',
      lastModified: o.updatedAt
        ? new Date(String(o.updatedAt)).toISOString().slice(0, 10)
        : '2026-12-11',
      childCounts: {
        users: Number(o.objectCount ?? 0),
        groups: 0,
        computers: 0,
      },
      governanceState:
        (o.governanceState as DemoOrganizationalUnit['governanceState']) || 'Discovered',
      riskScore: isPriv && !hasOwner ? 88 : hasOwner ? 18 : 54,
      containsPrivilegedAccounts: isPriv,
      namingCompliant: true,
      inheritanceBlocked: false,
      gpoLinks: [],
      delegatedPermissions: [],
      complianceFlags: isPriv && !hasOwner ? ['Privileged OU Missing Owner'] : [],
      lastAttestedAt: null,
    };
  });

  const accounts: DemoTargetAccount[] = data.accounts.map((a) => {
    const idRow = a.identityId ? identityById.get(String(a.identityId)) : undefined;
    const corr = String(a.correlationState ?? 'orphaned');
    const rawCat = String(a.accountCategory ?? 'human_user');
    const accountType: DemoTargetAccount['accountType'] =
      rawCat === 'service_account' || rawCat === 'gmsa'
        ? 'Service Account'
        : rawCat === 'contractor'
          ? 'Contractor'
          : 'Human';

    return {
      id: String(a.id),
      accountName: String(a.accountName ?? ''),
      application: sysNameById.get(String(a.systemId)) ?? 'Active Directory',
      accountType,
      personId: a.identityId ? String(a.identityId) : undefined,
      correlatedIdentity: idRow ? String(idRow.displayName ?? '') : null,
      correlationState:
        corr === 'correlated'
          ? 'Correlated'
          : corr === 'disabled_leaver'
            ? 'Disabled (Leaver)'
            : 'Orphaned',
      accountStatus:
        a.status === 'disabled'
          ? 'Disabled'
          : a.status === 'quarantined'
            ? 'Quarantined'
            : 'Enabled',
      privileged: Boolean(a.privileged),
      lastLogin: a.lastLoginAt
        ? new Date(String(a.lastLoginAt)).toISOString().slice(0, 16).replace('T', ' ')
        : 'Never',
      daysInactive: 0,
      riskScore: Number(a.riskScore ?? 20),
      orphanReason: a.orphanReason ? String(a.orphanReason) : undefined,
      rawAttributes: (a.rawAttributesJson ?? {}) as Record<string, string>,
    };
  });

  const entitlements: DemoEntitlement[] = data.assignments.map((asgn) => {
    const res = resourceById.get(String(asgn.resourceId));
    const acc = accountById.get(String(asgn.accountId));
    const idRow = asgn.identityId ? identityById.get(String(asgn.identityId)) : undefined;
    const state = String(asgn.reconciledState ?? 'reconciled');
    return {
      id: String(asgn.id),
      name: String(res?.name ?? 'AD Group Membership'),
      application: sysNameById.get(String(asgn.systemId)) ?? 'Active Directory',
      sensitivity: (res?.sensitivity as DemoEntitlement['sensitivity']) || 'Standard',
      source: (asgn.source as DemoEntitlement['source']) || 'Direct (Unreconciled)',
      assignedTo: idRow
        ? String(idRow.displayName)
        : acc
          ? `${String(acc.accountName)} (Orphan)`
          : 'Unknown Account',
      status: state === 'drift' ? 'Drift' : state === 'revoked' ? 'Revoked' : 'Reconciled',
    };
  });

  const importRuns: DemoImportRun[] = data.importRuns.map((run) => {
    const sysName = sysNameById.get(String(run.systemId)) ?? 'Active Directory';
    const normalizedSystem: DemoImportRun['system'] = sysName.includes('Entra')
      ? 'Microsoft Entra ID'
      : sysName.includes('Workday')
        ? 'Workday HRIS (HR)'
        : 'Active Directory';
    const started = run.startedAt
      ? new Date(String(run.startedAt)).toISOString().slice(0, 16).replace('T', ' ')
      : '';
    const completed = run.completedAt
      ? new Date(String(run.completedAt)).toISOString().slice(0, 16).replace('T', ' ')
      : started;
    const ms = Number(run.durationMs ?? 0);
    return {
      id: String(run.id),
      runCode: String(run.runCode ?? 'IMP-AD'),
      system: normalizedSystem,
      connector: `${sysName} (${String(run.triggerMode ?? 'import')})`,
      mode: run.triggerMode === 'agent_push' ? 'Scheduled Delta' : 'Manual Delta',
      triggeredAt: started,
      completedAt: completed,
      duration: ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`,
      status:
        run.status === 'Failed'
          ? 'Failed'
          : run.status === 'Completed with Warnings'
            ? 'Completed with Warnings'
            : 'Completed',
      recordsRead: Number(run.recordsRead ?? 0),
      created: Number(run.accountsUpserted ?? 0) + Number(run.resourcesUpserted ?? 0),
      updated: Number(run.assignmentsUpserted ?? 0),
      warnings: Number(run.warnings ?? 0),
      errors: Number(run.errors ?? 0),
      errorMessage: run.errorSummary ? String(run.errorSummary) : undefined,
      stages: Array.isArray(run.stagesJson)
        ? (run.stagesJson as DemoImportRun['stages'])
        : [],
    };
  });

  const reviews: DemoReviewItem[] = data.accessReviews.map((r) => {
    const meta = (r.metadataJson ?? {}) as Record<string, unknown>;
    return {
      id: String(r.id),
      personId: r.identityId ? String(r.identityId) : undefined,
      identity: String(r.identityName ?? ''),
      identityTitle: String(r.identityTitle ?? ''),
      department: String(r.department ?? ''),
      accessType: (r.accessType as DemoReviewItem['accessType']) || 'AD Security Group',
      roleOrEntitlement: String(r.roleOrEntitlement ?? ''),
      technicalId: String(r.technicalId ?? ''),
      parentBusinessRole: String(meta.parentBusinessRole ?? 'Direct Assignment'),
      application: String(r.application ?? 'Active Directory'),
      reviewer: String(r.reviewer ?? 'Sarah Jenkins'),
      workflowType: (r.workflowType as DemoReviewItem['workflowType']) || 'Manager Approval',
      workflowCode: String(r.workflowCode ?? 'WF-REV-MGR-01'),
      triggeredBy: String(meta.triggeredBy ?? 'PostgreSQL Certification Campaign'),
      triggeredAt: r.triggeredAt
        ? new Date(String(r.triggeredAt)).toISOString().slice(0, 16).replace('T', ' ')
        : '',
      escalationPolicy: String(meta.escalationPolicy ?? 'Escalate after 5 business days'),
      workflowStages: Array.isArray(meta.workflowStages)
        ? (meta.workflowStages as DemoReviewItem['workflowStages'])
        : [
            {
              step: 'Stage 1',
              approverRole: 'Manager',
              assignee: String(r.reviewer ?? 'Sarah Jenkins'),
              status: r.decision === 'Pending' ? 'Active' : 'Completed',
            },
          ],
      identitySnapshot: (meta.identitySnapshot as DemoReviewItem['identitySnapshot']) ?? {
        employeeNumber: 'EMP-DB',
        email: '',
        location: 'Enterprise',
        contractType: 'Employee',
        manager: String(r.reviewer ?? ''),
        riskScore: r.risk === 'High' ? 82 : 20,
        lastLogin: 'Today',
        activeGrantsCount: 5,
      },
      entitlementDetails: (meta.entitlementDetails as DemoReviewItem['entitlementDetails']) ?? {
        description: String(r.reason ?? ''),
        owner: String(r.reviewer ?? ''),
        ownerRole: 'Owner',
        sensitivity: r.risk === 'High' ? 'Critical' : 'Standard',
        grantedOn: '2026-01-01',
        lastUsed: 'Today',
        totalHolders: 12,
        nestedPermissions: [],
      },
      risk: (r.risk as DemoReviewItem['risk']) || 'Low',
      usageSignal: String(r.usageSignal ?? ''),
      monthlyCost: meta.monthlyCost ? String(meta.monthlyCost) : undefined,
      aiRecommendation: (r.aiRecommendation as DemoReviewItem['aiRecommendation']) || 'Approve',
      reason: String(r.reason ?? ''),
      decision: (r.decision as DemoReviewItem['decision']) || 'Pending',
      decidedBy: r.decidedBy ? String(r.decidedBy) : undefined,
      decidedAt: r.decidedAt
        ? new Date(String(r.decidedAt)).toISOString().slice(0, 16).replace('T', ' ')
        : undefined,
      decisionReason: r.decisionReason ? String(r.decisionReason) : undefined,
      provisioningOutcome: r.provisioningOutcome ? String(r.provisioningOutcome) : undefined,
    };
  });

  const policyViolations: DemoPolicyViolation[] = data.findings
    .filter((f) => f.findingKind === 'sod')
    .map((f) => ({
      id: String(f.id),
      violationCode: String(f.externalCode ?? ''),
      policyId: String(f.controlOrPolicyId ?? 'pol-sod-402'),
      policyCode: String(f.controlOrPolicyCode ?? 'SOX-SOD-402'),
      policyName: String(f.controlOrPolicyName ?? ''),
      domain: String(f.domain ?? '03 · Business Alignment'),
      severity: (f.severity as DemoPolicyViolation['severity']) || 'High',
      identityName: String(f.objectName ?? ''),
      identityType: (f.objectType as DemoPolicyViolation['identityType']) || 'Employee',
      department: String(f.department ?? 'Corporate Finance & Treasury'),
      application: String(f.targetSystem ?? 'Active Directory'),
      conflictingAccess: String(f.conflictingAccess ?? f.detail ?? ''),
      detail: String(f.detail ?? ''),
      detectedAt: f.detectedAt
        ? new Date(String(f.detectedAt)).toISOString().slice(0, 16).replace('T', ' ')
        : '',
      riskScore: Number(f.riskScore ?? 80),
      owner: String(f.assignedSteward ?? 'IAM Governance'),
      status: (f.status as PolicyViolationStatus) || 'Open',
      compensatingControl: f.compensatingControl ? String(f.compensatingControl) : undefined,
      exceptionExpiry: f.exceptionExpiry ? String(f.exceptionExpiry) : undefined,
      resolutionNote: f.resolutionNote ? String(f.resolutionNote) : undefined,
      resolvedAt: f.resolvedAt
        ? new Date(String(f.resolvedAt)).toISOString().slice(0, 16).replace('T', ' ')
        : undefined,
    }));

  const auditLog: DemoAuditEntry[] = data.auditLogs.map((a) => ({
    id: String(a.id),
    time: a.createdAt ? new Date(String(a.createdAt)).toTimeString().slice(0, 8) : '',
    actor: String(a.actor ?? 'System'),
    processTag: String(a.processTag ?? 'IGA'),
    tone: (a.tone as DemoAuditEntry['tone']) || 'sky',
    action: String(a.action ?? ''),
    target: String(a.target ?? ''),
  }));

  const mapDbProvOp = (op: string): DemoProvisioningJob['operation'] => {
    if (op === 'Create Account' || op === 'Grant Entitlement') return 'Create';
    if (op === 'Delete Account' || op === 'Revoke Entitlement') return 'Delete';
    return 'Update';
  };

  const mapDbProvStatus = (st: string): DemoProvisioningJob['status'] => {
    if (st === 'Completed') return 'Completed';
    if (st === 'Failed') return 'Failed';
    return 'Simulation Mode';
  };

  const provisioningJobs: DemoProvisioningJob[] = (data.provisioningJobs ?? [])
    .filter((j) => j.status !== 'Discarded')
    .map((j) => ({
      id: j.id,
      jobCode: j.jobCode,
      identity: j.identityName,
      identityEmail: j.identityEmail,
      entitlementOrRole: `${j.operation}: ${j.targetObjectName}`,
      application: j.systemName ?? sysNameById.get(j.systemId) ?? 'Target API',
      operation: mapDbProvOp(j.operation),
      rawOperation: j.operation,
      status: mapDbProvStatus(j.status),
      triggeredBy: j.triggeredBy,
      timestamp: j.executedAt
        ? new Date(j.executedAt).toTimeString().slice(0, 8)
        : j.createdAt
          ? new Date(j.createdAt).toTimeString().slice(0, 8)
          : '',
      durationMs: j.durationMs ?? null,
      errorMessage: j.errorMessage ?? undefined,
      mappings: (j.mappingsJson ?? []).map((m) => ({
        attribute: m.attribute,
        before: m.before,
        after: m.after,
        rule: m.sourceRule,
      })),
      systemId: j.systemId,
      isDbBacked: true,
      requestMethod: j.requestMethod,
      requestUrl: j.requestUrl,
      responseStatus: j.responseStatus ?? null,
      requestPayload: j.requestPayloadJson ?? null,
      responseBody: j.responseBodyJson ?? null,
    }));

  return {
    applications,
    people,
    nonHumans,
    computers,
    adOus,
    accounts,
    entitlements,
    importRuns,
    reviews,
    policyViolations,
    auditLog,
    provisioningJobs,
  };
}
