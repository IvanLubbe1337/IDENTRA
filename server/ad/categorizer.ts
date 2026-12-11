import type { CategoryPredicate } from '../db/schema';
import type { RawAdObject } from './ldifParser';

export interface ObjectCategoryRuleInput {
  id?: string;
  priority: number;
  name: string;
  description: string;
  ldapObjectClass: string;
  predicatesJson: CategoryPredicate[];
  targetEntity: 'account' | 'resource' | 'org_unit' | 'ignore';
  categoryCode: string;
  defaultSensitivity: string;
  autoCreateIdentity: boolean;
  enabled: boolean;
}

export interface SystemMappingRuleInput {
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

export interface CategorizedAdResult {
  ruleName: string;
  targetEntity: 'account' | 'resource' | 'org_unit' | 'ignore';
  categoryCode: string;
  defaultSensitivity: string;
  autoCreateIdentity: boolean;
  matchReason: string;
}

/**
 * Sensible, enterprise-grade default Active Directory object categorization rules.
 * Evaluated top-to-bottom by ascending `priority` (first match wins).
 * Users can edit, reorder, disable, or add custom rules in the AD Onboarding Studio.
 */
export const DEFAULT_AD_OBJECT_CATEGORIES: ObjectCategoryRuleInput[] = [
  {
    priority: 10,
    name: 'Ignore Built-In System Accounts (KRBTGT / Guest)',
    description: 'Excludes non-governable built-in domain controller accounts from identity counts.',
    ldapObjectClass: 'user',
    predicatesJson: [
      { attribute: 'sAMAccountName', operator: 'regex', value: '^(krbtgt|guest|defaultaccount)$' },
    ],
    targetEntity: 'ignore',
    categoryCode: 'ignored_builtin',
    defaultSensitivity: 'Critical',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 20,
    name: 'Group Managed Service Account (gMSA)',
    description: 'Identifies AD Group Managed Service Accounts as Non-Human identities.',
    ldapObjectClass: 'msds-groupmanagedserviceaccount',
    predicatesJson: [],
    targetEntity: 'account',
    categoryCode: 'gmsa',
    defaultSensitivity: 'High',
    autoCreateIdentity: true,
    enabled: true,
  },
  {
    priority: 30,
    name: 'Computer / Endpoint Identity',
    description: 'Categorizes AD computer objects (servers & workstations) for Machine NHI & LAPS governance.',
    ldapObjectClass: 'computer',
    predicatesJson: [],
    targetEntity: 'account',
    categoryCode: 'computer',
    defaultSensitivity: 'High',
    autoCreateIdentity: true,
    enabled: true,
  },
  {
    priority: 40,
    name: 'Emergency Break-Glass Account',
    description: 'Detects vault-sealed emergency administrative accounts by prefix.',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'sAMAccountName', operator: 'starts_with', value: 'bg_' }],
    targetEntity: 'account',
    categoryCode: 'break_glass',
    defaultSensitivity: 'Critical',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 50,
    name: 'Privileged Tier-0 / Admin Account',
    description: 'Classifies dedicated admin accounts (adm_/t0_ prefix, Tier0 OU, or adminCount=1).',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'sAMAccountName', operator: 'regex', value: '^(adm_|t0_|priv_)' }],
    targetEntity: 'account',
    categoryCode: 'privileged_admin',
    defaultSensitivity: 'Critical',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 55,
    name: 'Privileged Account (OU=Tier0 / adminCount=1)',
    description: 'Catches privileged user objects placed under Tier0 OUs or protected by AdminSDHolder.',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'adminCount', operator: 'equals', value: '1' }],
    targetEntity: 'account',
    categoryCode: 'privileged_admin',
    defaultSensitivity: 'Critical',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 60,
    name: 'Service / Non-Human Account (Prefix or SPN)',
    description: 'Categorizes svc_/sa_ accounts and accounts located under OU=ServiceAccounts.',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'sAMAccountName', operator: 'regex', value: '^(svc_|sa_|app_)' }],
    targetEntity: 'account',
    categoryCode: 'service_account',
    defaultSensitivity: 'High',
    autoCreateIdentity: true,
    enabled: true,
  },
  {
    priority: 65,
    name: 'Service Account (OU=ServiceAccounts)',
    description: 'Any account located inside a ServiceAccounts organizational unit.',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'distinguishedName', operator: 'dn_under_ou', value: 'OU=ServiceAccounts' }],
    targetEntity: 'account',
    categoryCode: 'service_account',
    defaultSensitivity: 'High',
    autoCreateIdentity: true,
    enabled: true,
  },
  {
    priority: 70,
    name: 'External Contractor Account',
    description: 'Classifies contractor accounts by employeeType or OU=Contractors.',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'employeeType', operator: 'equals', value: 'Contractor' }],
    targetEntity: 'account',
    categoryCode: 'contractor',
    defaultSensitivity: 'Medium',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 80,
    name: 'Standard Human User Account',
    description: 'Default fallback for Active Directory person/user accounts.',
    ldapObjectClass: 'user',
    predicatesJson: [],
    targetEntity: 'account',
    categoryCode: 'human_user',
    defaultSensitivity: 'Standard',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 90,
    name: 'AD Security Group (Entitlement Resource)',
    description: 'Groups with security bit (0x80000000 / negative 32-bit groupType) become requestable/governed resources.',
    ldapObjectClass: 'group',
    predicatesJson: [{ attribute: 'groupType', operator: 'bitmask_set', value: '2147483648' }],
    targetEntity: 'resource',
    categoryCode: 'security_group',
    defaultSensitivity: 'Medium',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 95,
    name: 'AD Distribution Group (Resource)',
    description: 'Mail distribution lists without the security bit set.',
    ldapObjectClass: 'group',
    predicatesJson: [],
    targetEntity: 'resource',
    categoryCode: 'distribution_group',
    defaultSensitivity: 'Standard',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 100,
    name: 'Active Directory Organizational Unit',
    description: 'Discovers AD OU hierarchy for AD Structural Governance & OU placement policies.',
    ldapObjectClass: 'organizationalunit',
    predicatesJson: [],
    targetEntity: 'org_unit',
    categoryCode: 'ou',
    defaultSensitivity: 'Standard',
    autoCreateIdentity: false,
    enabled: true,
  },
];

export const DEFAULT_AD_MAPPINGS: SystemMappingRuleInput[] = [
  // Account Mappings
  { mappingScope: 'account', sourceAttribute: 'objectGUID', targetField: 'externalId', direction: 'inbound', transformExpr: 'guid', priority: 10, isAnchor: true, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'sAMAccountName', targetField: 'accountName', direction: 'bidirectional', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'userPrincipalName', targetField: 'upn', direction: 'bidirectional', transformExpr: 'lower', priority: 30, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'account', sourceAttribute: 'distinguishedName', targetField: 'distinguishedName', direction: 'inbound', transformExpr: 'direct', priority: 40, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'userAccountControl', targetField: 'status', direction: 'inbound', transformExpr: 'uac_status', priority: 50, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'lastLogonTimestamp', targetField: 'lastLoginAt', direction: 'inbound', transformExpr: 'ad_timestamp', priority: 60, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'account', sourceAttribute: 'mail', targetField: 'email', direction: 'bidirectional', transformExpr: 'lower', priority: 70, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'account', sourceAttribute: 'department', targetField: 'department', direction: 'bidirectional', transformExpr: 'direct', priority: 80, isAnchor: false, isSensitive: false, required: false },

  // Resource (Group) Mappings
  { mappingScope: 'resource', sourceAttribute: 'objectGUID', targetField: 'externalId', direction: 'inbound', transformExpr: 'guid', priority: 10, isAnchor: true, isSensitive: false, required: true },
  { mappingScope: 'resource', sourceAttribute: 'cn', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'resource', sourceAttribute: 'distinguishedName', targetField: 'technicalId', direction: 'inbound', transformExpr: 'direct', priority: 30, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'resource', sourceAttribute: 'managedBy', targetField: 'ownerName', direction: 'inbound', transformExpr: 'dn_cn', priority: 40, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'resource', sourceAttribute: 'description', targetField: 'description', direction: 'inbound', transformExpr: 'direct', priority: 50, isAnchor: false, isSensitive: false, required: false },

  // Resource Assignment Mappings (Member <-> Group)
  { mappingScope: 'assignment', sourceAttribute: 'member', targetField: 'accountDn', direction: 'inbound', transformExpr: 'dn_ref', priority: 10, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'assignment', sourceAttribute: 'memberOf', targetField: 'resourceDn', direction: 'inbound', transformExpr: 'dn_ref', priority: 20, isAnchor: false, isSensitive: false, required: false },

  // Organizational Unit Mappings
  { mappingScope: 'org_unit', sourceAttribute: 'objectGUID', targetField: 'externalId', direction: 'inbound', transformExpr: 'guid', priority: 10, isAnchor: true, isSensitive: false, required: true },
  { mappingScope: 'org_unit', sourceAttribute: 'ou', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'org_unit', sourceAttribute: 'distinguishedName', targetField: 'distinguishedName', direction: 'inbound', transformExpr: 'direct', priority: 30, isAnchor: false, isSensitive: false, required: true },

  // Identity Correlation Rules (ordered by priority)
  { mappingScope: 'correlation', sourceAttribute: 'employeeID', targetField: 'employeeNumber', direction: 'inbound', transformExpr: 'exact_ci', priority: 10, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'correlation', sourceAttribute: 'mail', targetField: 'email', direction: 'inbound', transformExpr: 'exact_ci', priority: 20, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'correlation', sourceAttribute: 'userPrincipalName', targetField: 'upn', direction: 'inbound', transformExpr: 'exact_ci', priority: 30, isAnchor: false, isSensitive: false, required: false },
];

function getAttrCaseInsensitive(
  obj: RawAdObject,
  attrName: string
): string | number | boolean | string[] | undefined {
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

export function evaluatePredicate(obj: RawAdObject, pred: CategoryPredicate): boolean {
  const raw = getAttrCaseInsensitive(obj, pred.attribute);
  const values =
    raw === undefined
      ? []
      : Array.isArray(raw)
        ? raw.map(String)
        : [String(raw)];
  const target = (pred.value ?? '').trim();

  switch (pred.operator) {
    case 'exists':
      return values.some((v) => v.trim().length > 0);
    case 'not_exists':
      return values.every((v) => v.trim().length === 0);
    case 'equals':
      return values.some((v) => v.toLowerCase() === target.toLowerCase());
    case 'not_equals':
      return values.every((v) => v.toLowerCase() !== target.toLowerCase());
    case 'contains':
      return values.some((v) => v.toLowerCase().includes(target.toLowerCase()));
    case 'starts_with':
      return values.some((v) => v.toLowerCase().startsWith(target.toLowerCase()));
    case 'ends_with':
      return values.some((v) => v.toLowerCase().endsWith(target.toLowerCase()));
    case 'dn_under_ou':
      return obj.dn.toLowerCase().includes(target.toLowerCase());
    case 'bitmask_set': {
      const mask = Number(target) >>> 0;
      return values.some((v) => {
        const num = Number.parseInt(v, 10);
        if (!Number.isFinite(num)) return false;
        return ((num >>> 0) & mask) !== 0;
      });
    }
    case 'bitmask_clear': {
      const mask = Number(target) >>> 0;
      return values.some((v) => {
        const num = Number.parseInt(v, 10);
        if (!Number.isFinite(num)) return false;
        return ((num >>> 0) & mask) === 0;
      });
    }
    case 'regex': {
      try {
        const re = new RegExp(target, 'i');
        return values.some((v) => re.test(v));
      } catch {
        return false;
      }
    }
    default:
      return false;
  }
}

export function categorizeAdObject(
  obj: RawAdObject,
  rules: ObjectCategoryRuleInput[]
): CategorizedAdResult {
  const ordered = [...rules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.priority - b.priority);

  const classesLower = obj.objectClass.map((c) => c.toLowerCase());

  for (const rule of ordered) {
    const reqClass = rule.ldapObjectClass.toLowerCase().trim();
    if (reqClass !== '*' && !classesLower.includes(reqClass)) continue;

    const preds = rule.predicatesJson ?? [];
    const allMatch = preds.every((p) => evaluatePredicate(obj, p));
    if (!allMatch) continue;

    const predSummary =
      preds.length > 0
        ? preds.map((p) => `${p.attribute} ${p.operator} ${p.value ?? ''}`.trim()).join(' AND ')
        : `objectClass=${rule.ldapObjectClass}`;

    return {
      ruleName: rule.name,
      targetEntity: rule.targetEntity,
      categoryCode: rule.categoryCode,
      defaultSensitivity: rule.defaultSensitivity,
      autoCreateIdentity: rule.autoCreateIdentity,
      matchReason: `Matched "${rule.name}" (${predSummary})`,
    };
  }

  return {
    ruleName: 'Uncategorized (Ignored)',
    targetEntity: 'ignore',
    categoryCode: 'uncategorized',
    defaultSensitivity: 'Standard',
    autoCreateIdentity: false,
    matchReason: `No categorization rule matched objectClass=[${obj.objectClass.join(', ')}]`,
  };
}
