import {
  decodeAdGuid,
  decodeUacFlags,
  extractCnFromDn,
  extractParentOuDn,
  parseAdTimestamp,
  parseOuShortName,
} from './ldapEscape';
import {
  categorizeAdObject,
  type ObjectCategoryRuleInput,
  type SystemMappingRuleInput,
} from './categorizer';
import type { RawAdObject } from './ldifParser';

export interface MappedOrgUnit {
  externalId: string;
  distinguishedName: string;
  parentDn: string | null;
  name: string;
  ouShort: string;
  isPrivileged: boolean;
  description: string;
}

export interface MappedAccount {
  externalId: string;
  accountName: string;
  upn: string | null;
  distinguishedName: string;
  parentOuDn: string | null;
  accountCategory: string;
  status: 'active' | 'disabled' | 'locked';
  privileged: boolean;
  lastLoginAt: Date | null;
  autoCreateIdentity: boolean;
  email: string | null;
  employeeId: string | null;
  department: string | null;
  title: string | null;
  firstName: string | null;
  lastName: string | null;
  operatingSystem: string | null;
  dnsHostName: string | null;
  matchReason: string;
  rawAttributes: Record<string, unknown>;
}

export interface MappedResource {
  externalId: string;
  name: string;
  technicalId: string;
  parentOuDn: string | null;
  resourceType: string;
  sensitivity: string;
  ownerName: string | null;
  isPrivileged: boolean;
  description: string;
  matchReason: string;
  rawAttributes: Record<string, unknown>;
}

export interface MappedAssignment {
  accountExternalId: string;
  accountName: string;
  resourceExternalId: string;
  resourceName: string;
  source: string;
  isNested: boolean;
}

export interface MappedAdSnapshot {
  orgUnits: MappedOrgUnit[];
  accounts: MappedAccount[];
  resources: MappedResource[];
  assignments: MappedAssignment[];
  ignored: { dn: string; reason: string }[];
  categoryCounts: Record<string, number>;
}

function getRawAttr(obj: RawAdObject, attrName: string): unknown {
  if (attrName.toLowerCase() === 'dn' || attrName.toLowerCase() === 'distinguishedname') {
    return obj.dn;
  }
  const exact = obj.attributes[attrName];
  if (exact !== undefined) return exact;
  const lower = attrName.toLowerCase();
  for (const [k, v] of Object.entries(obj.attributes)) {
    if (k.toLowerCase() === lower) return v;
  }
  return undefined;
}

function getRawAttrStrings(obj: RawAdObject, attrName: string): string[] {
  const val = getRawAttr(obj, attrName);
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val.map(String) : [String(val)];
}

export function applyMappingTransform(raw: unknown, transformExpr: string): unknown {
  if (raw === undefined || raw === null) return null;
  const expr = transformExpr.trim().toLowerCase();
  const str = Array.isArray(raw) ? String(raw[0] ?? '') : String(raw);

  switch (expr) {
    case 'guid':
      return decodeAdGuid(raw);
    case 'lower':
      return str.toLowerCase();
    case 'upper':
      return str.toUpperCase();
    case 'uac_status':
      return decodeUacFlags(raw).status;
    case 'ad_timestamp':
      return parseAdTimestamp(raw);
    case 'dn_cn':
      return extractCnFromDn(str);
    case 'extract_ou':
      return parseOuShortName(str);
    default:
      return str;
  }
}

function applyScopeMappings(
  obj: RawAdObject,
  scopeRules: SystemMappingRuleInput[]
): Record<string, unknown> {
  const mapped: Record<string, unknown> = {};
  for (const rule of scopeRules) {
    if (rule.direction === 'outbound') continue;
    const raw = getRawAttr(obj, rule.sourceAttribute);
    if (raw === undefined) continue;
    mapped[rule.targetField] = applyMappingTransform(raw, rule.transformExpr);
  }
  return mapped;
}

/**
 * Transforms raw Active Directory objects into normalized OUs, Accounts, Resources,
 * and deduplicated Account <-> Resource Assignments using user-configured rules.
 */
export function mapAdSnapshot(
  rawObjects: RawAdObject[],
  categoryRules: ObjectCategoryRuleInput[],
  mappingRules: SystemMappingRuleInput[]
): MappedAdSnapshot {
  const accountRules = mappingRules.filter((m) => m.mappingScope === 'account');
  const resourceRules = mappingRules.filter((m) => m.mappingScope === 'resource');
  const assignmentRules = mappingRules.filter((m) => m.mappingScope === 'assignment');
  const ouRules = mappingRules.filter((m) => m.mappingScope === 'org_unit');

  const orgUnits: MappedOrgUnit[] = [];
  const accounts: MappedAccount[] = [];
  const resources: MappedResource[] = [];
  const ignored: { dn: string; reason: string }[] = [];
  const categoryCounts: Record<string, number> = {};

  // Indexes for fast DN -> mapped object resolution when extracting memberships
  const accountByDn = new Map<string, MappedAccount>();
  const resourceByDn = new Map<string, MappedResource>();
  const rawAccounts: { raw: RawAdObject; mapped: MappedAccount }[] = [];
  const rawResources: { raw: RawAdObject; mapped: MappedResource }[] = [];

  for (const obj of rawObjects) {
    const cat = categorizeAdObject(obj, categoryRules);
    categoryCounts[cat.categoryCode] = (categoryCounts[cat.categoryCode] ?? 0) + 1;

    if (cat.targetEntity === 'ignore') {
      ignored.push({ dn: obj.dn, reason: cat.matchReason });
      continue;
    }

    if (cat.targetEntity === 'org_unit') {
      const m = applyScopeMappings(obj, ouRules);
      const dn = String(m.distinguishedName ?? obj.dn);
      const ou: MappedOrgUnit = {
        externalId: String(m.externalId ?? obj.objectGUID ?? dn),
        distinguishedName: dn,
        parentDn: extractParentOuDn(dn),
        name: String(m.name ?? extractCnFromDn(dn)),
        ouShort: parseOuShortName(dn),
        isPrivileged: /tier0|admin|privileged|domain controllers/i.test(dn),
        description: String(getRawAttr(obj, 'description') ?? ''),
      };
      orgUnits.push(ou);
      continue;
    }

    if (cat.targetEntity === 'account') {
      const m = applyScopeMappings(obj, accountRules);
      const dn = String(m.distinguishedName ?? obj.dn);
      const uac = decodeUacFlags(getRawAttr(obj, 'userAccountControl'));
      const status =
        m.status === 'active' || m.status === 'disabled' || m.status === 'locked'
          ? m.status
          : uac.status;

      const isPriv =
        cat.categoryCode === 'privileged_admin' ||
        cat.categoryCode === 'break_glass' ||
        String(getRawAttr(obj, 'adminCount') ?? '') === '1';

      const acc: MappedAccount = {
        externalId: String(m.externalId ?? obj.objectGUID ?? dn),
        accountName: String(
          m.accountName ?? getRawAttr(obj, 'sAMAccountName') ?? extractCnFromDn(dn)
        ),
        upn: m.upn ? String(m.upn) : null,
        distinguishedName: dn,
        parentOuDn: extractParentOuDn(dn),
        accountCategory: cat.categoryCode,
        status,
        privileged: isPriv,
        lastLoginAt: m.lastLoginAt instanceof Date ? m.lastLoginAt : null,
        autoCreateIdentity: cat.autoCreateIdentity,
        email: m.email ? String(m.email) : null,
        employeeId: getRawAttr(obj, 'employeeID') ? String(getRawAttr(obj, 'employeeID')) : null,
        department: m.department ? String(m.department) : null,
        title: getRawAttr(obj, 'title') ? String(getRawAttr(obj, 'title')) : null,
        firstName: getRawAttr(obj, 'givenName') ? String(getRawAttr(obj, 'givenName')) : null,
        lastName: getRawAttr(obj, 'sn') ? String(getRawAttr(obj, 'sn')) : null,
        operatingSystem: getRawAttr(obj, 'operatingSystem')
          ? String(getRawAttr(obj, 'operatingSystem'))
          : null,
        dnsHostName: getRawAttr(obj, 'dNSHostName')
          ? String(getRawAttr(obj, 'dNSHostName'))
          : null,
        matchReason: cat.matchReason,
        rawAttributes: { ...obj.attributes },
      };

      accounts.push(acc);
      accountByDn.set(dn.toLowerCase(), acc);
      rawAccounts.push({ raw: obj, mapped: acc });
      continue;
    }

    if (cat.targetEntity === 'resource') {
      const m = applyScopeMappings(obj, resourceRules);
      const dn = String(m.technicalId ?? obj.dn);
      const name = String(m.name ?? getRawAttr(obj, 'sAMAccountName') ?? extractCnFromDn(dn));
      const isPriv =
        String(getRawAttr(obj, 'adminCount') ?? '') === '1' ||
        /tier0|domain admin|enterprise admin|vault|wire-approve|sap-ap/i.test(name);

      const res: MappedResource = {
        externalId: String(m.externalId ?? obj.objectGUID ?? dn),
        name,
        technicalId: dn,
        parentOuDn: extractParentOuDn(dn),
        resourceType: cat.categoryCode,
        sensitivity: isPriv ? 'Critical' : cat.defaultSensitivity,
        ownerName: m.ownerName ? String(m.ownerName) : null,
        isPrivileged: isPriv,
        description: String(m.description ?? ''),
        matchReason: cat.matchReason,
        rawAttributes: { ...obj.attributes },
      };

      resources.push(res);
      resourceByDn.set(dn.toLowerCase(), res);
      rawResources.push({ raw: obj, mapped: res });
    }
  }

  // Extract Resource Assignments (supports both group.member AND account.memberOf)
  const memberAttr =
    assignmentRules.find((r) => r.targetField === 'accountDn')?.sourceAttribute ?? 'member';
  const memberOfAttr =
    assignmentRules.find((r) => r.targetField === 'resourceDn')?.sourceAttribute ?? 'memberOf';

  const assignmentMap = new Map<string, MappedAssignment>();

  const registerAssignment = (acc: MappedAccount, res: MappedResource, isNested = false) => {
    const key = `${acc.externalId}::${res.externalId}`;
    if (!assignmentMap.has(key)) {
      assignmentMap.set(key, {
        accountExternalId: acc.externalId,
        accountName: acc.accountName,
        resourceExternalId: res.externalId,
        resourceName: res.name,
        source: 'AD Import (Direct Membership)',
        isNested,
      });
    }
  };

  // 1. From resource.member
  for (const { raw, mapped: res } of rawResources) {
    for (const memberDn of getRawAttrStrings(raw, memberAttr)) {
      const acc = accountByDn.get(memberDn.toLowerCase());
      if (acc) registerAssignment(acc, res, false);
    }
  }

  // 2. From account.memberOf
  for (const { raw, mapped: acc } of rawAccounts) {
    for (const groupDn of getRawAttrStrings(raw, memberOfAttr)) {
      const res = resourceByDn.get(groupDn.toLowerCase());
      if (res) registerAssignment(acc, res, false);
    }
  }

  return {
    orgUnits,
    accounts,
    resources,
    assignments: Array.from(assignmentMap.values()),
    ignored,
    categoryCounts,
  };
}
