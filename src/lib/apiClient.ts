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
  provisioningJobs?: DbProvisioningJobRecord[];
}

export type ApiProvisioningOperationDto =
  | 'Create Account'
  | 'Update Account'
  | 'Disable Account'
  | 'Enable Account'
  | 'Delete Account'
  | 'Grant Entitlement'
  | 'Revoke Entitlement';

export interface DbProvisioningJobRecord {
  id: string;
  systemId: string;
  systemName?: string;
  connectorType?: string;
  jobCode: string;
  identityId?: string | null;
  accountId?: string | null;
  resourceId?: string | null;
  identityName: string;
  identityEmail: string;
  targetObjectName: string;
  operation: ApiProvisioningOperationDto;
  status: 'Simulation Mode' | 'Queued' | 'In Progress' | 'Completed' | 'Failed' | 'Discarded';
  executionMode: string;
  triggeredBy: string;
  requestMethod: string;
  requestUrl: string;
  requestPayloadJson?: Record<string, unknown> | null;
  responseStatus?: number | null;
  responseBodyJson?: Record<string, unknown> | null;
  mappingsJson?: {
    attribute: string;
    before: string | null;
    after: string | null;
    sourceRule: string;
  }[];
  attemptCount: number;
  durationMs?: number | null;
  errorMessage?: string | null;
  createdAt: string;
  executedAt?: string | null;
}

export interface ApiConnectorConfigDto {
  presetId: 'entra-id' | 'scim' | 'rest-api';
  baseUrl: string;
  allowPrivateNetwork?: boolean;
  auth: {
    type:
      | 'oauth2_client_credentials'
      | 'bearer'
      | 'api_key_header'
      | 'api_key_query'
      | 'basic'
      | 'none';
    entraTenantId?: string;
    tokenUrl?: string;
    clientId?: string;
    scope?: string;
    headerName?: string;
    headerPrefix?: string;
    queryParamName?: string;
    username?: string;
    extraHeaders?: Record<string, string>;
  };
  testEndpointPath: string;
  importEndpoints: {
    accounts: {
      enabled: boolean;
      path: string;
      itemsPath: string;
      pagination: 'odata_next_link' | 'scim' | 'link_header' | 'cursor' | 'page_offset' | 'none';
      pageSize: number;
      maxPages: number;
      sourceObjectType: string;
      cursorResponsePath?: string;
      cursorQueryParam?: string;
      pageQueryParam?: string;
      limitQueryParam?: string;
    };
    resources: {
      enabled: boolean;
      path: string;
      itemsPath: string;
      pagination: 'odata_next_link' | 'scim' | 'link_header' | 'cursor' | 'page_offset' | 'none';
      pageSize: number;
      maxPages: number;
      sourceObjectType: string;
      membersSubEndpointPath?: string;
      membersItemsPath?: string;
    };
    extraResources?: {
      enabled: boolean;
      path: string;
      itemsPath: string;
      pagination: 'odata_next_link' | 'scim' | 'link_header' | 'cursor' | 'page_offset' | 'none';
      pageSize: number;
      maxPages: number;
      sourceObjectType: string;
      membersSubEndpointPath?: string;
      membersItemsPath?: string;
    }[];
    assignments?: {
      enabled: boolean;
      path: string;
      itemsPath: string;
      pagination: 'odata_next_link' | 'scim' | 'link_header' | 'cursor' | 'page_offset' | 'none';
      pageSize: number;
      maxPages: number;
      sourceObjectType: string;
    };
  };
  assignmentDiscovery: {
    accountResourceIdsPath?: string;
    resourceMemberIdsPath?: string;
    assignmentAccountIdPath?: string;
    assignmentResourceIdPath?: string;
  };
  provisioning: {
    operations: Record<
      ApiProvisioningOperationDto,
      {
        enabled: boolean;
        method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
        pathTemplate: string;
        headers?: Record<string, string>;
        bodyTemplate?: Record<string, unknown> | null;
        responseExternalIdPath?: string;
        description: string;
      }
    >;
  };
}

export interface ApiPresetDto {
  id: 'entra-id' | 'scim' | 'rest-api';
  name: string;
  subtitle: string;
  connectorType: 'entra-id' | 'scim' | 'rest-api';
  defaultCategory: string;
  requiredSecrets: { key: string; label: string; placeholder: string }[];
  config: ApiConnectorConfigDto;
  categories: AdCategoryRuleDto[];
  mappings: AdMappingRuleDto[];
}

export interface ApiPreviewImportResponse {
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
  sampleAccounts: {
    externalId: string;
    accountName: string;
    email: string | null;
    displayName: string;
    accountCategory: string;
    categoryRuleName: string;
    status: string;
    privileged: boolean;
    correlationState: 'correlated' | 'orphaned';
    matchedIdentityName?: string;
  }[];
  sampleResources: {
    externalId: string;
    name: string;
    technicalId: string;
    resourceType: string;
    sensitivity: string;
    isPrivileged: boolean;
    memberCount: number;
  }[];
  sampleAssignments: {
    accountExternalId: string;
    resourceExternalId: string;
    source: string;
  }[];
  ignoredObjects: { id: string; objectType: string; reason: string }[];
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
    payload?: {
      overrideConfig?: Record<string, unknown>;
      overrideBindPassword?: string;
      overrideSecrets?: Record<string, string>;
    }
  ) =>
    apiRequest<{
      result: {
        success: boolean;
        latencyMs: number;
        httpStatus?: number;
        authSummary?: string;
        endpointTested?: string;
        samplePreview?: string;
        error?: string;
        tlsProtocol?: string;
        endpointChecked?: string;
        discoveredSchemas?: string[];
        logLines?: string[];
        networkHint?: string;
      };
    }>(`/api/systems/${systemId}/test`, { method: 'POST', body: payload ?? {} }),
  listApiPresets: () => apiRequest<{ presets: ApiPresetDto[] }>('/api/systems/presets'),
  getApiConfig: (systemId: string) =>
    apiRequest<{
      system: DbSystemRecord;
      resolvedConfig: ApiConnectorConfigDto;
      secretsMeta: DbSystemRecord['secretsMeta'];
      categories: AdCategoryRuleDto[];
      mappings: AdMappingRuleDto[];
    }>(`/api/systems/${systemId}/api-config`),
  saveApiConfig: (
    systemId: string,
    payload: {
      configJson: Record<string, unknown>;
      provisioningMode?: DbSystemRecord['provisioningMode'];
      authoritativeSource?: boolean;
      secrets?: { key: string; value: string }[];
      categories: AdCategoryRuleDto[];
      mappings: AdMappingRuleDto[];
    }
  ) =>
    apiRequest<{ saved: boolean }>(`/api/systems/${systemId}/api-config`, {
      method: 'PUT',
      body: payload,
    }),
  discoverApiSchema: (
    systemId: string,
    payload: {
      sourceMode: 'live_api' | 'sample_snapshot' | 'json_upload';
      overrideConfig?: Record<string, unknown>;
      uploadedPayload?: {
        accounts?: Record<string, unknown>[];
        resources?: Record<string, unknown>[];
      };
    }
  ) =>
    apiRequest<{
      sourceMode: string;
      accountFields: { path: string; sampleValue: string; valueType: string }[];
      resourceFields: { path: string; sampleValue: string; valueType: string }[];
      sampleAccounts: Record<string, unknown>[];
      sampleResources: Record<string, unknown>[];
    }>(`/api/systems/${systemId}/discover`, { method: 'POST', body: payload }),
  previewApiImport: (
    systemId: string,
    payload: {
      sourceMode: 'live_api' | 'json_upload' | 'sample_snapshot';
      uploadedPayload?: {
        accounts?: Record<string, unknown>[];
        resources?: Record<string, unknown>[];
        assignments?: Record<string, unknown>[];
      };
      overrideConfig?: Record<string, unknown>;
      overrideCategories?: AdCategoryRuleDto[];
      overrideMappings?: AdMappingRuleDto[];
    }
  ) =>
    apiRequest<ApiPreviewImportResponse>(`/api/systems/${systemId}/api-preview`, {
      method: 'POST',
      body: payload,
    }),
  commitApiImport: (
    systemId: string,
    payload: {
      sourceMode: 'live_api' | 'json_upload' | 'sample_snapshot';
      uploadedPayload?: {
        accounts?: Record<string, unknown>[];
        resources?: Record<string, unknown>[];
        assignments?: Record<string, unknown>[];
      };
      overrideConfig?: Record<string, unknown>;
      overrideCategories?: AdCategoryRuleDto[];
      overrideMappings?: AdMappingRuleDto[];
    }
  ) =>
    apiRequest<ApiPreviewImportResponse>(`/api/systems/${systemId}/api-import`, {
      method: 'POST',
      body: payload,
    }),
  listProvisioningJobs: (params?: { status?: string; systemId?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.systemId) qs.set('systemId', params.systemId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ jobs: DbProvisioningJobRecord[] }>(`/api/provisioning/jobs${suffix}`);
  },
  createProvisioningJob: (payload: {
    systemId: string;
    operation: ApiProvisioningOperationDto;
    identityId?: string | null;
    accountId?: string | null;
    resourceId?: string | null;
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
    triggeredBy?: string;
    forceDryRun?: boolean;
  }) =>
    apiRequest<{
      job: DbProvisioningJobRecord;
      executedLive: boolean;
      httpStatus?: number;
      message: string;
    }>('/api/provisioning/jobs', { method: 'POST', body: payload }),
  executeProvisioningJob: (jobId: string) =>
    apiRequest<{
      job: DbProvisioningJobRecord;
      executedLive: boolean;
      httpStatus?: number;
      message: string;
    }>(`/api/provisioning/jobs/${jobId}/execute`, { method: 'POST' }),
  discardProvisioningJob: (jobId: string) =>
    apiRequest<{ job: DbProvisioningJobRecord }>(`/api/provisioning/jobs/${jobId}/discard`, {
      method: 'POST',
    }),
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
