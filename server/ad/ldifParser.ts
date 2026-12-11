import { decodeAdGuid } from './ldapEscape';

export interface RawAdObject {
  dn: string;
  objectGUID?: string;
  objectClass: string[];
  attributes: Record<string, string | number | boolean | string[]>;
}

/**
 * Normalizes a JSON object (from PowerShell Export-IdentraAD.ps1 or custom API)
 * into a RawAdObject with canonical objectClass[] and objectGUID.
 */
export function normalizeJsonAdObject(raw: Record<string, unknown>, idx: number): RawAdObject | null {
  const dn = String(raw.distinguishedName ?? raw.DistinguishedName ?? raw.dn ?? '').trim();
  if (!dn) return null;

  const rawClasses = raw.objectClass ?? raw.ObjectClass ?? raw.objectCategory ?? [];
  const objectClass = (Array.isArray(rawClasses) ? rawClasses : [rawClasses])
    .map((v) => String(v).toLowerCase().trim())
    .filter(Boolean);

  const attrs: Record<string, string | number | boolean | string[]> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (v === null || v === undefined) continue;
    if (Array.isArray(v)) {
      attrs[k] = v.map((item) => String(item));
    } else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      attrs[k] = v;
    } else if (typeof v === 'object') {
      // PowerShell AD PropertyValueCollection sometimes wraps values in { value: ... }
      const maybeVal = (v as { value?: unknown }).value;
      if (Array.isArray(maybeVal)) attrs[k] = maybeVal.map(String);
      else if (maybeVal !== undefined) attrs[k] = String(maybeVal);
    }
  }

  const guid =
    decodeAdGuid(raw.objectGUID ?? raw.ObjectGUID ?? raw.guid) ??
    `dn-anchor-${idx}-${dn.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)}`;

  attrs.distinguishedName = dn;
  attrs.objectGUID = guid;

  return {
    dn,
    objectGUID: guid,
    objectClass: objectClass.length > 0 ? objectClass : ['top'],
    attributes: attrs,
  };
}

/**
 * Parses RFC 2849 LDIF text (including folded continuation lines and base64 `::` values)
 * OR JSON arrays/objects into normalized RawAdObject[].
 */
export function parseAdExportPayload(input: string | unknown): RawAdObject[] {
  if (typeof input !== 'string') {
    const arr = Array.isArray(input)
      ? input
      : input && typeof input === 'object' && Array.isArray((input as { objects?: unknown[] }).objects)
        ? (input as { objects: unknown[] }).objects
        : [];
    return arr
      .map((item, idx) =>
        item && typeof item === 'object'
          ? normalizeJsonAdObject(item as Record<string, unknown>, idx)
          : null
      )
      .filter((x): x is RawAdObject => x !== null);
  }

  const trimmed = input.trim();
  if (!trimmed) return [];

  // Try JSON first
  if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
    const parsed = JSON.parse(trimmed) as unknown;
    return parseAdExportPayload(parsed);
  }

  // RFC 2849 LDIF parser: unfold continuation lines (CRLF/LF followed by single space)
  const unfolded = trimmed.replace(/\r?\n /g, '');
  const blocks = unfolded.split(/\r?\n\s*\r?\n/);
  const results: RawAdObject[] = [];

  blocks.forEach((block, blockIdx) => {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .filter((l) => l.length > 0 && !l.startsWith('#'));

    if (lines.length === 0) return;

    let dn = '';
    const classes: string[] = [];
    const attrs: Record<string, string | number | boolean | string[]> = {};

    for (const line of lines) {
      const colonIdx = line.indexOf(':');
      if (colonIdx <= 0) continue;
      const key = line.slice(0, colonIdx).trim();
      const isBase64 = line[colonIdx + 1] === ':';
      const rawVal = line.slice(colonIdx + (isBase64 ? 2 : 1)).trim();

      let value: string;
      if (isBase64) {
        const buf = Buffer.from(rawVal, 'base64');
        if (key.toLowerCase() === 'objectguid' && buf.length === 16) {
          value = decodeAdGuid(buf) ?? rawVal;
        } else {
          value = buf.toString('utf8');
        }
      } else {
        value = rawVal;
      }

      if (key.toLowerCase() === 'dn') {
        dn = value;
        attrs.distinguishedName = value;
        continue;
      }

      if (key.toLowerCase() === 'objectclass') {
        classes.push(value.toLowerCase());
        continue;
      }

      const existing = attrs[key];
      if (existing === undefined) {
        attrs[key] = value;
      } else if (Array.isArray(existing)) {
        existing.push(value);
      } else {
        attrs[key] = [String(existing), value];
      }
    }

    if (!dn) return;
    const guid =
      decodeAdGuid(attrs.objectGUID) ??
      `ldif-${blockIdx}-${dn.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 24)}`;
    attrs.objectGUID = guid;

    results.push({
      dn,
      objectGUID: guid,
      objectClass: classes.length > 0 ? classes : ['top'],
      attributes: attrs,
    });
  });

  return results;
}

/**
 * Built-in realistic Active Directory snapshot for immediate Dry-Run Preview & Onboarding
 * walkthroughs when testing without a live Domain Controller VPN.
 */
export const SAMPLE_AD_DIRECTORY_SNAPSHOT: RawAdObject[] = parseAdExportPayload([
  // Organizational Units
  {
    distinguishedName: 'OU=Companies,DC=corp,DC=identra,DC=net',
    objectGUID: '10000001-0001-4000-8000-000000000001',
    objectClass: ['top', 'organizationalUnit'],
    ou: 'Companies',
    description: 'Root corporate workforce organizational container',
  },
  {
    distinguishedName: 'OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    objectGUID: '10000001-0001-4000-8000-000000000002',
    objectClass: ['top', 'organizationalUnit'],
    ou: 'Finance',
    description: 'Corporate Finance & Treasury regulated SOX users',
  },
  {
    distinguishedName: 'OU=Tier0Admins,DC=corp,DC=identra,DC=net',
    objectGUID: '10000001-0001-4000-8000-000000000003',
    objectClass: ['top', 'organizationalUnit'],
    ou: 'Tier0Admins',
    description: 'Tier-0 Domain & Identity privileged administrative accounts',
  },
  {
    distinguishedName: 'OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net',
    objectGUID: '10000001-0001-4000-8000-000000000004',
    objectClass: ['top', 'organizationalUnit'],
    ou: 'ServiceAccounts',
    description: 'Non-human service principals & GMSA automation accounts',
  },
  {
    distinguishedName: 'OU=FinanceServers,OU=Tier1,DC=corp,DC=identra,DC=net',
    objectGUID: '10000001-0001-4000-8000-000000000005',
    objectClass: ['top', 'organizationalUnit'],
    ou: 'FinanceServers',
    description: 'Tier-1 ERP & SQL server computer identities',
  },

  // Human Employee & Contractor Accounts
  {
    distinguishedName: 'CN=Sarah Jenkins,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0002-4000-8000-000000000001',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'sjenkins',
    userPrincipalName: 'sarah.jenkins@identra-corp.io',
    mail: 'sarah.jenkins@identra-corp.io',
    employeeID: 'EMP-10001',
    employeeType: 'Employee',
    givenName: 'Sarah',
    sn: 'Jenkins',
    department: 'Security Operations & IAM',
    title: 'Head of IAM Operations',
    userAccountControl: 512,
    lastLogonTimestamp: '2026-12-10T08:42:00Z',
    memberOf: [
      'CN=SG-IAM-Operations-Core,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
      'CN=DL-All-Corporate-Staff,OU=DistributionLists,DC=corp,DC=identra,DC=net',
    ],
  },
  {
    distinguishedName: 'CN=Elena Vance,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0002-4000-8000-000000000002',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'evance',
    userPrincipalName: 'elena.vance@identra-corp.io',
    mail: 'elena.vance@identra-corp.io',
    employeeID: 'EMP-10088',
    employeeType: 'Employee',
    givenName: 'Elena',
    sn: 'Vance',
    department: 'Corporate Finance & Treasury',
    title: 'Treasury Payment Approver',
    userAccountControl: 512,
    lastLogonTimestamp: '2026-12-10T09:15:00Z',
    memberOf: [
      'CN=SG-Finance-SAP-AP-Post,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
      'CN=SG-Treasury-Wire-Approve,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    ],
  },
  {
    distinguishedName: 'CN=Mark Wilson,OU=Contractors,OU=Companies,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0002-4000-8000-000000000003',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'mwilson_ext',
    userPrincipalName: 'mark.wilson@ext-audit.io',
    mail: 'mark.wilson@ext-audit.io',
    employeeID: 'CTR-90112',
    employeeType: 'Contractor',
    givenName: 'Mark',
    sn: 'Wilson',
    department: 'Platform & Cloud Engineering',
    title: 'External Cloud Contractor',
    userAccountControl: 512,
    lastLogonTimestamp: '2026-11-28T16:10:00Z',
    memberOf: ['CN=SG-AWS-Prod-Vault-Direct,OU=SecurityGroups,DC=corp,DC=identra,DC=net'],
  },
  // Uncorrelated Orphan Human Account (no HR employeeID match!)
  {
    distinguishedName: 'CN=Legacy Ops Temp,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0002-4000-8000-000000000004',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'j.legacy_audit',
    userPrincipalName: 'j.legacy_audit@identra-corp.io',
    mail: 'j.legacy_audit@identra-corp.io',
    givenName: 'Jordan',
    sn: 'Legacy',
    department: 'Corporate Finance & Treasury',
    title: 'Legacy Audit Account',
    userAccountControl: 512,
    lastLogonTimestamp: '2026-08-14T11:20:00Z',
    memberOf: ['CN=SG-Finance-SAP-AP-Post,OU=SecurityGroups,DC=corp,DC=identra,DC=net'],
  },

  // Privileged Tier-0 Admin & Break-Glass Accounts
  {
    distinguishedName: 'CN=Admin David Kalu,OU=Tier0Admins,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0003-4000-8000-000000000001',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'adm_dkalu',
    userPrincipalName: 'adm_dkalu@identra-corp.io',
    mail: 'david.kalu@identra-corp.io',
    adminCount: 1,
    department: 'Security Operations & IAM',
    title: 'Tier-0 Domain Administrator',
    userAccountControl: 512,
    lastLogonTimestamp: '2026-12-10T07:55:00Z',
    memberOf: ['CN=SG-Domain-Tier0-Admins,OU=SecurityGroups,DC=corp,DC=identra,DC=net'],
  },
  {
    distinguishedName: 'CN=BreakGlass Emergency 01,OU=Tier0Admins,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0003-4000-8000-000000000002',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'bg_emergency_01',
    userPrincipalName: 'bg_emergency_01@identra-corp.io',
    adminCount: 1,
    description: 'Vault-sealed Emergency Break-Glass Domain Admin',
    userAccountControl: 66048,
    memberOf: ['CN=SG-Domain-Tier0-Admins,OU=SecurityGroups,DC=corp,DC=identra,DC=net'],
  },

  // Service Accounts & GMSA
  {
    distinguishedName: 'CN=svc_erp_sync,OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0004-4000-8000-000000000001',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'svc_erp_sync',
    servicePrincipalName: ['MSSQLSvc/srv-sql-fin01.corp.identra.net:1433'],
    description: 'SAP S/4HANA nightly general ledger batch connector',
    userAccountControl: 66048,
    lastLogonTimestamp: '2026-12-11T02:00:00Z',
    memberOf: ['CN=SG-Finance-SAP-AP-Post,OU=SecurityGroups,DC=corp,DC=identra,DC=net'],
  },
  {
    distinguishedName: 'CN=gmsa_sql_fin,OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0004-4000-8000-000000000002',
    objectClass: ['top', 'person', 'organizationalPerson', 'user', 'computer', 'msDS-GroupManagedServiceAccount'],
    sAMAccountName: 'gmsa_sql_fin$',
    description: 'Group Managed Service Account for Finance SQL AlwaysOn cluster',
    userAccountControl: 4096,
    lastLogonTimestamp: '2026-12-11T04:10:00Z',
  },

  // Computer / Endpoint Identities
  {
    distinguishedName: 'CN=SRV-SQL-FIN02,OU=FinanceServers,OU=Tier1,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0005-4000-8000-000000000001',
    objectClass: ['top', 'person', 'organizationalPerson', 'user', 'computer'],
    sAMAccountName: 'SRV-SQL-FIN02$',
    dNSHostName: 'srv-sql-fin02.corp.identra.net',
    operatingSystem: 'Windows Server 2022 Datacenter',
    userAccountControl: 4096,
    lastLogonTimestamp: '2026-12-11T06:00:00Z',
    memberOf: ['CN=SG-SQL-Prod-Servers,OU=SecurityGroups,DC=corp,DC=identra,DC=net'],
  },
  {
    distinguishedName: 'CN=WKS-ENG-412,OU=Workstations,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0005-4000-8000-000000000002',
    objectClass: ['top', 'person', 'organizationalPerson', 'user', 'computer'],
    sAMAccountName: 'WKS-ENG-412$',
    dNSHostName: 'wks-eng-412.corp.identra.net',
    operatingSystem: 'Windows 11 Enterprise 24H2',
    userAccountControl: 4096,
    lastLogonTimestamp: '2026-12-10T18:22:00Z',
  },

  // Built-in Ignored Account
  {
    distinguishedName: 'CN=krbtgt,CN=Users,DC=corp,DC=identra,DC=net',
    objectGUID: '20000001-0009-4000-8000-000000000001',
    objectClass: ['top', 'person', 'organizationalPerson', 'user'],
    sAMAccountName: 'krbtgt',
    description: 'Key Distribution Center Service Account (built-in)',
    userAccountControl: 514,
  },

  // AD Security Groups (groupType = -2147483646 -> security bit 0x80000000 set)
  {
    distinguishedName: 'CN=SG-Domain-Tier0-Admins,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000001',
    objectClass: ['top', 'group'],
    cn: 'SG-Domain-Tier0-Admins',
    sAMAccountName: 'SG-Domain-Tier0-Admins',
    groupType: -2147483646,
    adminCount: 1,
    managedBy: 'CN=Sarah Jenkins,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    description: 'Tier-0 Domain Controllers & Identity Infrastructure Admins',
    member: [
      'CN=Admin David Kalu,OU=Tier0Admins,DC=corp,DC=identra,DC=net',
      'CN=BreakGlass Emergency 01,OU=Tier0Admins,DC=corp,DC=identra,DC=net',
    ],
  },
  {
    distinguishedName: 'CN=SG-Finance-SAP-AP-Post,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000002',
    objectClass: ['top', 'group'],
    cn: 'SG-Finance-SAP-AP-Post',
    sAMAccountName: 'SG-Finance-SAP-AP-Post',
    groupType: -2147483646,
    managedBy: 'CN=David Chen,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    description: 'Authorizes Accounts Payable posting in SAP S/4HANA',
    member: [
      'CN=Elena Vance,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
      'CN=Legacy Ops Temp,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
      'CN=svc_erp_sync,OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net',
    ],
  },
  {
    distinguishedName: 'CN=SG-Treasury-Wire-Approve,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000003',
    objectClass: ['top', 'group'],
    cn: 'SG-Treasury-Wire-Approve',
    sAMAccountName: 'SG-Treasury-Wire-Approve',
    groupType: -2147483646,
    managedBy: 'CN=David Chen,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    description: 'Approves outbound SWIFT & ACH wire settlements',
    member: ['CN=Elena Vance,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net'],
  },
  {
    distinguishedName: 'CN=SG-IAM-Operations-Core,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000004',
    objectClass: ['top', 'group'],
    cn: 'SG-IAM-Operations-Core',
    sAMAccountName: 'SG-IAM-Operations-Core',
    groupType: -2147483646,
    managedBy: 'CN=Sarah Jenkins,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net',
    description: 'IDENTRA IAM Operations & Lifecycle Governance Team',
    member: ['CN=Sarah Jenkins,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net'],
  },
  {
    distinguishedName: 'CN=SG-AWS-Prod-Vault-Direct,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000005',
    objectClass: ['top', 'group'],
    cn: 'SG-AWS-Prod-Vault-Direct',
    sAMAccountName: 'SG-AWS-Prod-Vault-Direct',
    groupType: -2147483646,
    description: 'Direct AWS Prod Vault federated security group',
    member: ['CN=Mark Wilson,OU=Contractors,OU=Companies,DC=corp,DC=identra,DC=net'],
  },
  {
    distinguishedName: 'CN=SG-SQL-Prod-Servers,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000006',
    objectClass: ['top', 'group'],
    cn: 'SG-SQL-Prod-Servers',
    sAMAccountName: 'SG-SQL-Prod-Servers',
    groupType: -2147483646,
    description: 'Tier-1 Production SQL Server computer security group',
    member: ['CN=SRV-SQL-FIN02,OU=FinanceServers,OU=Tier1,DC=corp,DC=identra,DC=net'],
  },
  // Empty Security Group (automatically detected by GA-CTRL-07!)
  {
    distinguishedName: 'CN=SG-Legacy-Q2-Migration-Empty,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0001-4000-8000-000000000007',
    objectClass: ['top', 'group'],
    cn: 'SG-Legacy-Q2-Migration-Empty',
    sAMAccountName: 'SG-Legacy-Q2-Migration-Empty',
    groupType: -2147483646,
    description: 'Temporary migration group with 0 remaining members',
    member: [],
  },
  // Distribution Group (groupType = 2 -> security bit clear)
  {
    distinguishedName: 'CN=DL-All-Corporate-Staff,OU=DistributionLists,DC=corp,DC=identra,DC=net',
    objectGUID: '30000001-0002-4000-8000-000000000001',
    objectClass: ['top', 'group'],
    cn: 'DL-All-Corporate-Staff',
    sAMAccountName: 'DL-All-Corporate-Staff',
    groupType: 2,
    description: 'Company-wide communications distribution list',
    member: ['CN=Sarah Jenkins,OU=Finance,OU=Companies,DC=corp,DC=identra,DC=net'],
  },
]);
