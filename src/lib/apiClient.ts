/**
 * Typed frontend HTTP client for IDENTRA's PostgreSQL-backed Serverless API.
 * Gracefully detects when DATABASE_URL is not configured yet so the UI never crashes.
 */

export interface ApiErrorShape {
  status: number;
  message: string;
  code?: string;
}

export class IdentraApiError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let activeTenantSlug = 'demo-sandbox';

export function setApiTenantSlug(slug: string): void {
  activeTenantSlug = slug;
}

export function getApiTenantSlug(): string {
  return activeTenantSlug;
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    signal?: AbortSignal;
  } = {}
): Promise<T> {
  const res = await fetch(path, {
    method: options.method ?? 'GET',
    credentials: 'include',
    signal: options.signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Identra-Tenant': activeTenantSlug,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const text = await res.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { error: text };
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; code?: string };
    throw new IdentraApiError(
      res.status,
      errObj.error ?? `API request failed (${res.status})`,
      errObj.code
    );
  }

  return parsed as T;
}

export interface HealthResponse {
  status: 'ok' | 'unconfigured' | 'error';
  database: boolean;
  latencyMs?: number;
  message?: string;
}

export interface AuthMeResponse {
  databaseConfigured: boolean;
  user: {
    id: string;
    email: string;
    displayName: string;
    role: 'admin' | 'reviewer' | 'auditor' | 'demo_readonly';
  } | null;
  tenant: {
    id: string;
    slug: string;
    name: string;
    isDemo: boolean;
  } | null;
  effectiveRole?: 'admin' | 'reviewer' | 'auditor' | 'demo_readonly';
  availableTenants?: { id: string; slug: string; name: string; isDemo: boolean }[];
}

export interface DbSystemRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  connectorType: 'ldap-ad' | 'entra-id' | 'powershell' | 'scim' | 'rest-api' | 'exchange';
  category: string;
  tier: string;
  environment: string;
  status: 'Connected' | 'Warning' | 'Draft' | 'Error';
  provisioningMode: 'Live Target Write' | 'Simulation Mode (Dry-Run)' | 'Read-Only Import';
  authoritativeSource: boolean;
  owner: string;
  configJson: Record<string, unknown>;
  syncScheduleJson: {
    deltaIntervalMins: number;
    fullReconSchedule: string;
    orphanPolicy: string;
    deleteThresholdPct: number;
  };
  lastTestJson?: Record<string, unknown> | null;
  lastSyncAt?: string | null;
  secretsMeta?: {
    secretKey: string;
    vaultRef: string;
    maskedPreview: string;
    rotatedAt: string;
  }[];
}

export interface BootstrapResponse {
  tenant: { id: string; slug: string; name: string; isDemo: boolean };
  user: AuthMeResponse['user'];
  effectiveRole: 'admin' | 'reviewer' | 'auditor' | 'demo_readonly';
  systems: DbSystemRecord[];
  identities: Record<string, unknown>[];
  orgUnits: Record<string, unknown>[];
  accounts: Record<string, unknown>[];
  resources: Record<string, unknown>[];
  assignments: Record<string, unknown>[];
  importRuns: Record<string, unknown>[];
  accessReviews: Record<string, unknown>[];
  findings: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
}

export interface AdCategoryRuleDto {
  id?: string;
  priority: number;
  name: string;
  description: string;
  ldapObjectClass: string;
  predicatesJson: {
    attribute: string;
    operator:
      | 'equals'
      | 'not_equals'
      | 'contains'
      | 'starts_with'
      | 'ends_with'
      | 'exists'
      | 'not_exists'
      | 'bitmask_set'
      | 'bitmask_clear'
      | 'dn_under_ou'
      | 'regex';
    value?: string;
  }[];
  targetEntity: 'account' | 'resource' | 'org_unit' | 'ignore';
  categoryCode: string;
  defaultSensitivity: string;
  autoCreateIdentity: boolean;
  enabled: boolean;
}

export interface AdMappingRuleDto {
  id?: string;
  mappingScope: 'account' | 'resource' | 'assignment' | 'org_unit' | 'correlation';
  sourceAttribute: string;
  targetField: string;
  direction: 'inbound' | 'outbound' | 'bidirectional';
  transformExpr: string;
  priority: number;
  isAnchor: boolean;
  isSensitive: boolean;
  required: boolean;
}

export interface AdPreviewImportResponse {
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
  sampleOrgUnits: {
    externalId: string;
    distinguishedName: string;
    name: string;
    ouShort: string;
    isPrivileged: boolean;
  }[];
  sampleAccounts: {
    externalId: string;
    accountName: string;
    upn: string | null;
    distinguishedName: string;
    accountCategory: string;
    status: string;
    privileged: boolean;
    correlationState: 'correlated' | 'orphaned';
    matchedIdentityName?: string;
    matchReason: string;
  }[];
  sampleResources: {
    externalId: string;
    name: string;
    technicalId: string;
    resourceType: string;
    sensitivity: string;
    ownerName: string | null;
    isPrivileged: boolean;
  }[];
  sampleAssignments: {
    accountName: string;
    resourceName: string;
    source: string;
    isNested: boolean;
  }[];
  ignoredObjects: { dn: string; reason: string }[];
}

export const identraApi = {
  health: () => apiRequest<HealthResponse>('/api/health'),
  me: () => apiRequest<AuthMeResponse>('/api/auth/me'),
  login: (email: string, password: string, tenantSlug = 'demo-sandbox') =>
    apiRequest<{ user: AuthMeResponse['user']; tenant: AuthMeResponse['tenant'] }>(
      '/api/auth/login',
      { method: 'POST', body: { email, password, tenantSlug } }
    ),
  logout: () => apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  bootstrap: () => apiRequest<BootstrapResponse>('/api/bootstrap'),

  listSystems: () => apiRequest<{ systems: DbSystemRecord[] }>('/api/systems'),
  createSystem: (payload: Record<string, unknown>) =>
    apiRequest<{ system: DbSystemRecord; generatedIngestSecret?: string }>('/api/systems', {
      method: 'POST',
      body: payload,
    }),
  getAdConfig: (systemId: string) =>
    apiRequest<{
      system: DbSystemRecord;
      secretsMeta: DbSystemRecord['secretsMeta'];
      categories: AdCategoryRuleDto[];
      mappings: AdMappingRuleDto[];
    }>(`/api/systems/${systemId}/ad-config`),
  saveAdConfig: (
    systemId: string,
    payload: {
      configJson?: Record<string, unknown>;
      categories: AdCategoryRuleDto[];
      mappings: AdMappingRuleDto[];
    }
  ) =>
    apiRequest<{ saved: boolean }>(`/api/systems/${systemId}/ad-config`, {
      method: 'PUT',
      body: payload,
    }),
  testSystem: (
    systemId: string,
    payload?: { overrideConfig?: Record<string, unknown>; overrideBindPassword?: string }
  ) =>
    apiRequest<{
      result: {
        success: boolean;
        latencyMs: number;
        tlsProtocol: string;
        endpointChecked: string;
        discoveredSchemas: string[];
        logLines: string[];
        networkHint?: string;
      };
    }>(`/api/systems/${systemId}/test`, { method: 'POST', body: payload ?? {} }),
  previewAdImport: (
    systemId: string,
    payload: {
      sourceMode: 'sample' | 'ldif_or_json' | 'ldaps_direct';
      payload?: string | unknown;
      categories?: AdCategoryRuleDto[];
      mappings?: AdMappingRuleDto[];
    }
  ) =>
    apiRequest<AdPreviewImportResponse>(`/api/systems/${systemId}/ad-preview`, {
      method: 'POST',
      body: payload,
    }),
  commitAdImport: (
    systemId: string,
    payload: {
      sourceMode: 'sample' | 'ldif_or_json' | 'ldaps_direct';
      payload?: string | unknown;
      categories?: AdCategoryRuleDto[];
      mappings?: AdMappingRuleDto[];
    }
  ) =>
    apiRequest<AdPreviewImportResponse>(`/api/systems/${systemId}/import`, {
      method: 'POST',
      body: payload,
    }),
  rotateIngestSecret: (systemId: string) =>
    apiRequest<{ secret: string; maskedPreview: string }>(
      `/api/systems/${systemId}/rotate-ingest-secret`,
      { method: 'POST' }
    ),
  bulkReviews: (payload: {
    reviewIds: string[];
    decision: 'Approved' | 'Revoked' | 'AI-Recommended' | 'Pending' | 'Reassign';
    reason: string;
    skipHighRisk?: boolean;
    newReviewer?: string;
  }) =>
    apiRequest<{ batchCode: string; updatedCount: number }>('/api/reviews/bulk', {
      method: 'POST',
      body: payload,
    }),
  bulkFindings: (payload: {
    findingIds: string[];
    action:
      | 'remediate'
      | 'mitigate'
      | 'exception'
      | 'compensating-control'
      | 'risk-accepted'
      | 'assign-steward';
    reason: string;
    exceptionDays?: number;
    compensatingControl?: string;
    stewardName?: string;
  }) =>
    apiRequest<{ batchCode: string; updatedCount: number }>('/api/findings/bulk', {
      method: 'POST',
      body: payload,
    }),
  adoptAccount: (payload: {
    accountId: string;
    action: 'correlate' | 'promote' | 'quarantine';
    identityId?: string;
    displayName?: string;
    email?: string;
    department?: string;
  }) => apiRequest<{ ok: boolean }>('/api/accounts/adopt', { method: 'POST', body: payload }),
};
