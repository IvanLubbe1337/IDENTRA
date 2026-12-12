import type { CategoryPredicate } from '../db/schema';
import type { ObjectCategoryRuleInput, SystemMappingRuleInput } from '../ad/categorizer';
import { getJsonPath } from './jsonPath';
import type { ApiConnectorConfig } from './presets';

export interface MappedApiAccount {
  externalId: string;
  accountName: string;
  upn: string | null;
  email: string | null;
  displayName: string;
  department: string | null;
  title: string | null;
  employeeNumber: string | null;
  accountCategory: string;
  categoryRuleName: string;
  status: 'active' | 'disabled' | 'locked' | 'quarantined' | 'deleted';
  privileged: boolean;
  autoCreateIdentity: boolean;
  lastLoginAt: Date | null;
  correlationHints: Record<string, string>;
  rawAttributes: Record<string, unknown>;
}

export interface MappedApiResource {
  externalId: string;
  name: string;
  technicalId: string;
  resourceType: string;
  sensitivity: string;
  isPrivileged: boolean;
  description: string;
  memberCount: number;
  rawAttributes: Record<string, unknown>;
}

export interface MappedApiAssignment {
  accountExternalId: string;
  resourceExternalId: string;
  source: string;
}

export interface MappedApiSnapshot {
  accounts: MappedApiAccount[];
  resources: MappedApiResource[];
  assignments: MappedApiAssignment[];
  ignored: { id: string; objectType: string; reason: string }[];
  categoryCounts: Record<string, number>;
}

function evalJsonPredicate(obj: Record<string, unknown>, p: CategoryPredicate): boolean {
  const raw = getJsonPath(obj, p.attribute);
  const str = raw === undefined || raw === null ? '' : String(raw);
  const lower = str.toLowerCase();
  const target = (p.value ?? '').toLowerCase();

  switch (p.operator) {
    case 'exists':
      return raw !== undefined && raw !== null && str.trim().length > 0;
    case 'not_exists':
      return raw === undefined || raw === null || str.trim().length === 0;
    case 'equals':
      return lower === target;
    case 'not_equals':
      return lower !== target;
    case 'contains':
      return lower.includes(target);
    case 'starts_with':
      return lower.startsWith(target);
    case 'ends_with':
      return lower.endsWith(target);
    case 'regex':
      try {
        return new RegExp(p.value ?? '', 'i').test(str);
      } catch {
        return false;
      }
    default:
      return false;
  }
}

export function categorizeApiObject(
  obj: Record<string, unknown>,
  sourceObjectType: string,
  rules: ObjectCategoryRuleInput[]
): ObjectCategoryRuleInput | null {
  const sorted = [...rules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.priority - b.priority);

  const typeLower = sourceObjectType.toLowerCase();

  for (const rule of sorted) {
    const ruleClass = rule.ldapObjectClass.toLowerCase();
    if (ruleClass !== '*' && ruleClass !== typeLower) continue;

    const allMatch = (rule.predicatesJson ?? []).every((pred) => evalJsonPredicate(obj, pred));
    if (allMatch) return rule;
  }
  return null;
}

function applyTransform(value: unknown, transformExpr: string): unknown {
  if (value === undefined || value === null) return null;
  const expr = (transformExpr || 'direct').trim().toLowerCase();

  switch (expr) {
    case 'lowercase':
      return String(value).trim().toLowerCase();
    case 'uppercase':
      return String(value).trim().toUpperCase();
    case 'first_item':
      return Array.isArray(value) ? (value[0] ?? null) : value;
    case 'join_comma':
      return Array.isArray(value) ? value.map(String).join(', ') : String(value);
    case 'boolean_status': {
      if (typeof value === 'boolean') return value ? 'active' : 'disabled';
      const s = String(value).toLowerCase();
      if (['false', 'disabled', 'inactive', 'suspended', 'locked', '0'].includes(s)) {
        return s === 'locked' ? 'locked' : 'disabled';
      }
      return 'active';
    }
    case 'iso_date': {
      const d = new Date(String(value));
      return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    case 'direct':
    default:
      return Array.isArray(value) ? (value[0] ?? null) : value;
  }
}

function extractMappedFields(
  obj: Record<string, unknown>,
  rules: SystemMappingRuleInput[]
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  const sorted = [...rules].sort((a, b) => a.priority - b.priority);

  for (const rule of sorted) {
    if (rule.direction === 'outbound') continue;
    // Don't overwrite an already-populated field with empty/null fallback rules
    const existing = result[rule.targetField];
    if (existing !== undefined && existing !== null && String(existing).trim() !== '') {
      continue;
    }
    const raw = getJsonPath(obj, rule.sourceAttribute);
    const transformed = applyTransform(raw, rule.transformExpr);
    if (transformed !== null && transformed !== undefined && String(transformed).trim() !== '') {
      result[rule.targetField] = transformed;
    }
  }
  return result;
}

function toStringArray(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) {
    return val
      .flatMap((v) => {
        if (typeof v === 'string' || typeof v === 'number') return [String(v)];
        if (v && typeof v === 'object') {
          const rec = v as Record<string, unknown>;
          const id = rec.id ?? rec.value ?? rec.skuId;
          return id ? [String(id)] : [];
        }
        return [];
      })
      .filter((s) => s.trim().length > 0);
  }
  return [String(val)].filter((s) => s.trim().length > 0);
}

export function mapApiSnapshot(params: {
  rawAccounts: Record<string, unknown>[];
  rawResources: Record<string, unknown>[];
  rawAssignments?: Record<string, unknown>[];
  config: ApiConnectorConfig;
  categoryRules: ObjectCategoryRuleInput[];
  mappingRules: SystemMappingRuleInput[];
}): MappedApiSnapshot {
  const { rawAccounts, rawResources, rawAssignments = [], config, categoryRules, mappingRules } =
    params;

  const accountRules = mappingRules.filter((r) => r.mappingScope === 'account');
  const resourceRules = mappingRules.filter((r) => r.mappingScope === 'resource');
  const corrRules = mappingRules.filter((r) => r.mappingScope === 'correlation');

  const accounts: MappedApiAccount[] = [];
  const resources: MappedApiResource[] = [];
  const ignored: MappedApiSnapshot['ignored'] = [];
  const categoryCounts: Record<string, number> = {};
  const assignmentDedup = new Map<string, MappedApiAssignment>();

  const bumpCategory = (code: string) => {
    categoryCounts[code] = (categoryCounts[code] ?? 0) + 1;
  };

  // 1. Categorize & map Accounts
  for (const raw of rawAccounts) {
    const objectType = String(
      raw._objectType ?? config.importEndpoints.accounts.sourceObjectType ?? 'user'
    );
    const cat = categorizeApiObject(raw, objectType, categoryRules);
    const fallbackId = String(raw.id ?? raw.userPrincipalName ?? raw.userName ?? raw.email ?? '');

    if (cat && cat.targetEntity === 'ignore') {
      ignored.push({ id: fallbackId, objectType, reason: cat.name });
      bumpCategory('ignored');
      continue;
    }

    const mapped = extractMappedFields(raw, accountRules);
    const externalId = String(mapped.externalId ?? fallbackId).trim();
    if (!externalId) {
      ignored.push({ id: '(missing id)', objectType, reason: 'Missing externalId anchor' });
      continue;
    }

    const categoryCode = cat?.categoryCode ?? 'human_user';
    bumpCategory(categoryCode);

    const correlationHints: Record<string, string> = {};
    for (const cr of corrRules) {
      const v = applyTransform(getJsonPath(raw, cr.sourceAttribute), cr.transformExpr);
      if (v !== null && v !== undefined && String(v).trim() !== '') {
        correlationHints[cr.targetField] = String(v).trim();
      }
    }

    const statusVal = String(mapped.status ?? 'active') as MappedApiAccount['status'];
    const validStatus: MappedApiAccount['status'] =
      statusVal === 'disabled' ||
      statusVal === 'locked' ||
      statusVal === 'quarantined' ||
      statusVal === 'deleted'
        ? statusVal
        : 'active';

    const privileged =
      categoryCode === 'privileged_admin' ||
      cat?.defaultSensitivity === 'Critical' ||
      raw.isAdmin === true;

    const lastLoginRaw =
      mapped.lastLoginAt ??
      getJsonPath(raw, 'signInActivity.lastSignInDateTime') ??
      getJsonPath(raw, 'lastLogin');
    const lastLoginDate = lastLoginRaw ? new Date(String(lastLoginRaw)) : null;

    accounts.push({
      externalId,
      accountName: String(
        mapped.accountName ?? mapped.upn ?? mapped.email ?? externalId
      ).trim(),
      upn: mapped.upn ? String(mapped.upn) : null,
      email: mapped.email ? String(mapped.email) : null,
      displayName: String(mapped.displayName ?? mapped.accountName ?? externalId),
      department: mapped.department ? String(mapped.department) : null,
      title: mapped.title ? String(mapped.title) : null,
      employeeNumber: mapped.employeeNumber ? String(mapped.employeeNumber) : null,
      accountCategory: categoryCode,
      categoryRuleName: cat?.name ?? 'Default API Account',
      status: validStatus,
      privileged,
      autoCreateIdentity: Boolean(cat?.autoCreateIdentity),
      lastLoginAt: lastLoginDate && !Number.isNaN(lastLoginDate.getTime()) ? lastLoginDate : null,
      correlationHints,
      rawAttributes: raw,
    });

    // Embedded resource IDs on account (e.g., Entra assignedLicenses[*].skuId or SCIM groups[*].value)
    if (config.assignmentDiscovery.accountResourceIdsPath) {
      const resIds = toStringArray(
        getJsonPath(raw, config.assignmentDiscovery.accountResourceIdsPath)
      );
      for (const resId of resIds) {
        const key = `${externalId}::${resId}`;
        if (!assignmentDedup.has(key)) {
          assignmentDedup.set(key, {
            accountExternalId: externalId,
            resourceExternalId: resId,
            source: 'Imported (Account Embedded)',
          });
        }
      }
    }
  }

  // 2. Categorize & map Resources
  for (const raw of rawResources) {
    const objectType = String(
      raw._objectType ?? config.importEndpoints.resources.sourceObjectType ?? 'group'
    );
    const cat = categorizeApiObject(raw, objectType, categoryRules);
    const fallbackId = String(raw.id ?? raw.skuId ?? raw.name ?? raw.displayName ?? '');

    if (cat && cat.targetEntity === 'ignore') {
      ignored.push({ id: fallbackId, objectType, reason: cat.name });
      bumpCategory('ignored');
      continue;
    }

    const mapped = extractMappedFields(raw, resourceRules);
    const externalId = String(mapped.externalId ?? fallbackId).trim();
    if (!externalId) continue;

    const categoryCode = cat?.categoryCode ?? 'security_group';
    bumpCategory(categoryCode);

    const isPrivileged =
      cat?.defaultSensitivity === 'Critical' ||
      categoryCode === 'directory_role' ||
      /admin|tier[- ]?0|owner|super/i.test(String(mapped.name ?? ''));

    // Embedded member IDs on resource (e.g., SCIM members[*].value or Graph _members[*].id)
    let discoveredMembers: string[] = [];
    if (config.assignmentDiscovery.resourceMemberIdsPath) {
      discoveredMembers = toStringArray(
        getJsonPath(raw, config.assignmentDiscovery.resourceMemberIdsPath)
      );
      for (const accId of discoveredMembers) {
        const key = `${accId}::${externalId}`;
        if (!assignmentDedup.has(key)) {
          assignmentDedup.set(key, {
            accountExternalId: accId,
            resourceExternalId: externalId,
            source: 'Imported (Resource Membership)',
          });
        }
      }
    }

    resources.push({
      externalId,
      name: String(mapped.name ?? raw.displayName ?? raw.skuPartNumber ?? externalId),
      technicalId: String(mapped.technicalId ?? raw.skuPartNumber ?? externalId),
      resourceType: categoryCode,
      sensitivity: isPrivileged ? 'Critical' : (cat?.defaultSensitivity ?? 'Standard'),
      isPrivileged,
      description: String(mapped.description ?? ''),
      memberCount: discoveredMembers.length,
      rawAttributes: raw,
    });
  }

  // 3. Dedicated assignments endpoint records (if present)
  if (rawAssignments.length > 0) {
    const accPath = config.assignmentDiscovery.assignmentAccountIdPath || 'userId';
    const resPath = config.assignmentDiscovery.assignmentResourceIdPath || 'roleId';
    for (const row of rawAssignments) {
      const accId = getJsonPath(row, accPath);
      const resId = getJsonPath(row, resPath);
      if (accId && resId) {
        const key = `${String(accId)}::${String(resId)}`;
        if (!assignmentDedup.has(key)) {
          assignmentDedup.set(key, {
            accountExternalId: String(accId),
            resourceExternalId: String(resId),
            source: 'Imported (Assignments Endpoint)',
          });
        }
      }
    }
  }

  // Recompute accurate resource member counts from deduplicated assignments
  const assignments = Array.from(assignmentDedup.values());
  const memberCountByRes = new Map<string, number>();
  for (const a of assignments) {
    memberCountByRes.set(a.resourceExternalId, (memberCountByRes.get(a.resourceExternalId) ?? 0) + 1);
  }
  for (const res of resources) {
    res.memberCount = memberCountByRes.get(res.externalId) ?? 0;
  }

  return {
    accounts,
    resources,
    assignments,
    ignored,
    categoryCounts,
  };
}
