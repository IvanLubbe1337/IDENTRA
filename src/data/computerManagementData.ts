import type { MarketplaceCatalogItem } from '@/data/demoSampleData';

export type ComputerKind =
  | 'Tier-0 Server'
  | 'Application Server'
  | 'Workstation'
  | 'Virtual Desktop (VDI)'
  | 'Build / Runner Host';

export interface ComputerGroupMembership {
  id: string;
  groupName: string;
  groupDn: string;
  source: 'Policy / Birthright' | 'Direct (Unreconciled)' | 'Access Request';
  sensitivity: 'Critical' | 'High' | 'Standard';
  reconciled: boolean;
}

export interface ComputerLocalAdminEntry {
  id: string;
  principalName: string;
  principalType:
    | 'Human User'
    | 'Privileged Admin Account'
    | 'AD Security Group'
    | 'Non-Human / Service Account';
  grantMethod: 'LAPS / JIT (Time-Bound)' | 'Standing Direct (Drift)' | 'GPO / Restricted Groups';
  grantedAt: string;
  expiresAt?: string;
  sodViolation?: string;
  status: 'Active' | 'Revoked';
}

export interface DemoComputerObject {
  id: string;
  hostname: string;
  samAccountName: string;
  identityClassification: 'Computer Identity (NHI · Machine)';
  objectGuid: string;
  distinguishedName: string;
  ouShort: string;
  domain: string;
  computerKind: ComputerKind;
  osVersion: string;
  importSource:
    | 'Active Directory (LDAPS)'
    | 'Microsoft Entra ID / Intune'
    | 'PowerShell Endpoint Discovery';
  businessOwner: string | null;
  technicalCustodian: string | null;
  department: string;
  status: 'Active' | 'Stale (>90d)' | 'Quarantined' | 'Decommissioned';
  lapsEnabled: boolean;
  lapsLastRotated: string;
  bitLockerEncrypted: boolean;
  lastLogon: string;
  daysInactive: number;
  riskScore: number;
  adGroupMemberships: ComputerGroupMembership[];
  localAdmins: ComputerLocalAdminEntry[];
  sodAlerts: string[];
}

export const INITIAL_DEMO_COMPUTERS: DemoComputerObject[] = [
  {
    id: 'cmp-sql-fin01',
    hostname: 'SRV-SQL-FIN01',
    samAccountName: 'SRV-SQL-FIN01$',
    identityClassification: 'Computer Identity (NHI · Machine)',
    objectGuid: '7c42a811-90e1-4d2a-b610-991a002c41f1',
    distinguishedName: 'CN=SRV-SQL-FIN01,OU=FinanceServers,OU=Tier1,DC=corp,DC=identra,DC=net',
    ouShort: 'Tier1 / FinanceServers',
    domain: 'corp.identra.net',
    computerKind: 'Application Server',
    osVersion: 'Windows Server 2022 Datacenter',
    importSource: 'Active Directory (LDAPS)',
    businessOwner: 'Elena Vance',
    technicalCustodian: 'David Kalu',
    department: 'Finance',
    status: 'Active',
    lapsEnabled: true,
    lapsLastRotated: '2026-11-28',
    bitLockerEncrypted: true,
    lastLogon: '2026-12-02 09:41',
    daysInactive: 0,
    riskScore: 84,
    adGroupMemberships: [
      {
        id: 'cg-1',
        groupName: 'SG_SQL_Prod_Servers',
        groupDn: 'CN=SG_SQL_Prod_Servers,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'Critical',
        reconciled: true,
      },
      {
        id: 'cg-2',
        groupName: 'SG_Finance_ERP_Nodes',
        groupDn: 'CN=SG_Finance_ERP_Nodes,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'High',
        reconciled: true,
      },
      {
        id: 'cg-3',
        groupName: 'SG_Direct_Backup_Bypass',
        groupDn: 'CN=SG_Direct_Backup_Bypass,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Direct (Unreconciled)',
        sensitivity: 'High',
        reconciled: false,
      },
    ],
    localAdmins: [
      {
        id: 'la-1',
        principalName: 'CORP\\SG_Tier1_Server_Admins',
        principalType: 'AD Security Group',
        grantMethod: 'GPO / Restricted Groups',
        grantedAt: '2025-04-12',
        status: 'Active',
      },
      {
        id: 'la-2',
        principalName: 'CORP\\elena.vance',
        principalType: 'Human User',
        grantMethod: 'Standing Direct (Drift)',
        grantedAt: '2026-10-14',
        sodViolation: 'SOD-CMP-001: Finance Business User holds Standing Local Admin on Production Finance SQL Server',
        status: 'Active',
      },
    ],
    sodAlerts: [
      'SOD-CMP-001: Standing Local Admin granted directly to Finance App User (elena.vance) on production SQL server.',
    ],
  },
  {
    id: 'cmp-dc-01',
    hostname: 'SRV-DC-01',
    samAccountName: 'SRV-DC-01$',
    identityClassification: 'Computer Identity (NHI · Machine)',
    objectGuid: '1a09f340-2b11-48ee-a092-77b1109c3a00',
    distinguishedName: 'CN=SRV-DC-01,OU=Domain Controllers,DC=corp,DC=identra,DC=net',
    ouShort: 'Domain Controllers (Tier-0)',
    domain: 'corp.identra.net',
    computerKind: 'Tier-0 Server',
    osVersion: 'Windows Server 2022 Core',
    importSource: 'Active Directory (LDAPS)',
    businessOwner: 'Marcus Bell',
    technicalCustodian: 'David Kalu',
    department: 'Security & Infrastructure',
    status: 'Active',
    lapsEnabled: true,
    lapsLastRotated: '2026-12-01',
    bitLockerEncrypted: true,
    lastLogon: '2026-12-02 09:58',
    daysInactive: 0,
    riskScore: 18,
    adGroupMemberships: [
      {
        id: 'cg-dc-1',
        groupName: 'Domain Controllers',
        groupDn: 'CN=Domain Controllers,CN=Users,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'Critical',
        reconciled: true,
      },
      {
        id: 'cg-dc-2',
        groupName: 'SG_Tier0_PAW_Managed',
        groupDn: 'CN=SG_Tier0_PAW_Managed,OU=Tier0,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'Critical',
        reconciled: true,
      },
    ],
    localAdmins: [
      {
        id: 'la-dc-1',
        principalName: 'CORP\\adm_david.kalu (JIT)',
        principalType: 'Privileged Admin Account',
        grantMethod: 'LAPS / JIT (Time-Bound)',
        grantedAt: '2026-12-02 08:00',
        expiresAt: '2026-12-02 12:00',
        status: 'Active',
      },
    ],
    sodAlerts: [],
  },
  {
    id: 'cmp-app-pay02',
    hostname: 'SRV-APP-PAY02',
    samAccountName: 'SRV-APP-PAY02$',
    identityClassification: 'Computer Identity (NHI · Machine)',
    objectGuid: '9f33e102-8c44-41aa-910c-44e29a08b712',
    distinguishedName: 'CN=SRV-APP-PAY02,OU=AppServers,OU=CompanyA,DC=corp,DC=identra,DC=net',
    ouShort: 'CompanyA / AppServers',
    domain: 'corp.identra.net',
    computerKind: 'Application Server',
    osVersion: 'Windows Server 2019 Standard',
    importSource: 'PowerShell Endpoint Discovery',
    businessOwner: null,
    technicalCustodian: null,
    department: 'Payroll & ERP',
    status: 'Active',
    lapsEnabled: false,
    lapsLastRotated: 'Never (LAPS Missing)',
    bitLockerEncrypted: true,
    lastLogon: '2026-12-02 09:12',
    daysInactive: 0,
    riskScore: 91,
    adGroupMemberships: [
      {
        id: 'cg-pay-1',
        groupName: 'SG_Payroll_WinRM_Targets',
        groupDn: 'CN=SG_Payroll_WinRM_Targets,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'High',
        reconciled: true,
      },
    ],
    localAdmins: [
      {
        id: 'la-pay-1',
        principalName: 'CORP\\svc_legacy_payroll',
        principalType: 'Non-Human / Service Account',
        grantMethod: 'Standing Direct (Drift)',
        grantedAt: '2024-08-03',
        sodViolation: 'Standing Service Account Local Admin without LAPS rotation',
        status: 'Active',
      },
    ],
    sodAlerts: [
      'GA-CTRL-08: No Business Owner or Technical Custodian assigned.',
      'GA-CTRL-09: LAPS disabled with standing local admin (svc_legacy_payroll).',
    ],
  },
  {
    id: 'cmp-wks-jhb042',
    hostname: 'WKS-JHB-042',
    samAccountName: 'WKS-JHB-042$',
    identityClassification: 'Computer Identity (NHI · Machine)',
    objectGuid: '4d201c88-71a0-49bc-8210-12a4008f3b22',
    distinguishedName: 'CN=WKS-JHB-042,OU=Workstations,OU=ZA-JHB,DC=corp,DC=identra,DC=net',
    ouShort: 'ZA-JHB / Workstations',
    domain: 'corp.identra.net',
    computerKind: 'Workstation',
    osVersion: 'Windows 11 Enterprise 24H2',
    importSource: 'Microsoft Entra ID / Intune',
    businessOwner: 'Priya Nair',
    technicalCustodian: 'IT Endpoint Ops',
    department: 'Engineering',
    status: 'Active',
    lapsEnabled: true,
    lapsLastRotated: '2026-11-30',
    bitLockerEncrypted: true,
    lastLogon: '2026-12-02 09:50',
    daysInactive: 0,
    riskScore: 14,
    adGroupMemberships: [
      {
        id: 'cg-wks-1',
        groupName: 'SG_Intune_BitLocker_Compliant',
        groupDn: 'CN=SG_Intune_BitLocker_Compliant,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'Standard',
        reconciled: true,
      },
      {
        id: 'cg-wks-2',
        groupName: 'SG_VPN_Eng_Devices',
        groupDn: 'CN=SG_VPN_Eng_Devices,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Access Request',
        sensitivity: 'Standard',
        reconciled: true,
      },
    ],
    localAdmins: [
      {
        id: 'la-wks-1',
        principalName: 'CORP\\priya.nair (JIT EPM)',
        principalType: 'Human User',
        grantMethod: 'LAPS / JIT (Time-Bound)',
        grantedAt: '2026-12-01 14:00',
        expiresAt: '2026-12-01 18:00',
        status: 'Revoked',
      },
    ],
    sodAlerts: [],
  },
  {
    id: 'cmp-dev-019',
    hostname: 'SRV-K8S-BUILD04',
    samAccountName: 'SRV-K8S-BUILD04$',
    identityClassification: 'Computer Identity (NHI · Machine)',
    objectGuid: '3e8109aa-5f20-4c91-9e12-88014bc77a90',
    distinguishedName: 'CN=SRV-K8S-BUILD04,OU=DevOpsRunners,OU=Engineering,DC=corp,DC=identra,DC=net',
    ouShort: 'Engineering / DevOpsRunners',
    domain: 'corp.identra.net',
    computerKind: 'Build / Runner Host',
    osVersion: 'Ubuntu 24.04 LTS (Entra Joined)',
    importSource: 'Microsoft Entra ID / Intune',
    businessOwner: 'Lucas Meyer',
    technicalCustodian: 'Priya Nair',
    department: 'Engineering',
    status: 'Active',
    lapsEnabled: true,
    lapsLastRotated: '2026-11-29',
    bitLockerEncrypted: true,
    lastLogon: '2026-12-02 09:55',
    daysInactive: 0,
    riskScore: 68,
    adGroupMemberships: [
      {
        id: 'cg-k8s-1',
        groupName: 'SG_CI_CD_Prod_Runners',
        groupDn: 'CN=SG_CI_CD_Prod_Runners,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Policy / Birthright',
        sensitivity: 'Critical',
        reconciled: true,
      },
    ],
    localAdmins: [
      {
        id: 'la-k8s-1',
        principalName: 'CORP\\mark.wilson',
        principalType: 'Human User',
        grantMethod: 'Standing Direct (Drift)',
        grantedAt: '2026-07-19',
        sodViolation: 'SOD-CMP-001: External Contractor holds Standing Root/Local Admin on Prod CI/CD Runner',
        status: 'Active',
      },
    ],
    sodAlerts: [
      'SOD-CMP-001: Contractor (mark.wilson) holds standing local admin on production CI/CD build host.',
    ],
  },
  {
    id: 'cmp-legacy-09',
    hostname: 'WKS-LEGACY-09',
    samAccountName: 'WKS-LEGACY-09$',
    identityClassification: 'Computer Identity (NHI · Machine)',
    objectGuid: '551c09e2-11b4-4091-81a0-32200a19f440',
    distinguishedName: 'CN=WKS-LEGACY-09,OU=Workstations,OU=Staging,DC=corp,DC=identra,DC=net',
    ouShort: 'Staging / Workstations',
    domain: 'corp.identra.net',
    computerKind: 'Workstation',
    osVersion: 'Windows 10 Enterprise 22H2',
    importSource: 'Active Directory (LDAPS)',
    businessOwner: null,
    technicalCustodian: 'IT Endpoint Ops',
    department: 'Unassigned',
    status: 'Stale (>90d)',
    lapsEnabled: false,
    lapsLastRotated: '2026-06-11',
    bitLockerEncrypted: false,
    lastLogon: '2026-08-19 16:04',
    daysInactive: 105,
    riskScore: 88,
    adGroupMemberships: [
      {
        id: 'cg-leg-1',
        groupName: 'SG_Legacy_FileShare_RW',
        groupDn: 'CN=SG_Legacy_FileShare_RW,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        source: 'Direct (Unreconciled)',
        sensitivity: 'High',
        reconciled: false,
      },
    ],
    localAdmins: [
      {
        id: 'la-leg-1',
        principalName: 'CORP\\Domain Users (Misconfig)',
        principalType: 'AD Security Group',
        grantMethod: 'Standing Direct (Drift)',
        grantedAt: '2025-11-01',
        sodViolation: 'Broad group granted Local Administrator on unowned stale workstation',
        status: 'Active',
      },
    ],
    sodAlerts: [
      'POL-CMP-002: Stale machine (>90d inactive) with no Business Owner & unencrypted disk.',
    ],
  },
];

/**
 * Additional Access Marketplace Catalog items tailored for Non-Human IDs (Service / AI)
 * and Computer Identities / Objects (Local Admin JIT, AD Computer Groups, Endpoint Policies).
 */
export const NHI_AND_COMPUTER_MARKETPLACE_ITEMS: (MarketplaceCatalogItem & {
  supportedTargetKinds: ('Person' | 'Non-Human ID' | 'Computer Identity')[];
})[] = [
  {
    id: 'cat-cmp-laps-jit',
    code: 'CAT-CMP-01',
    name: 'JIT Local Administrator Elevation (Windows LAPS · 4h)',
    kind: 'JIT Elevation',
    application: 'Active Directory',
    category: 'Cloud & DevOps',
    sensitivity: 'Critical',
    technicalId: 'AD:LAPS_JIT_LOCAL_ADMIN_4H',
    description:
      'Time-bound 4-hour Local Administrator elevation on a governed server or workstation using Windows LAPS / EPM with automatic password rotation on expiry.',
    includedPermissions: [
      'Temporary Local Administrators membership (4h max)',
      'Automatic post-session Windows LAPS password rotation',
      'Full session audit & GA-CTRL-09 compliance stamp',
    ],
    supportsAccountSelection: true,
    ownerName: 'David Kalu',
    ownerRefId: 'mgr-david',
    recommendedAccountType: 'Admin',
    maxDurationDays: 1,
    workflowCode: 'WF-CMP-JIT',
    workflowName: 'Computer Owner → SecOps JIT Elevation',
    approvalTemplate: [
      {
        approverRole: 'Computer Business Owner',
        approverName: 'Target Manager',
        escalationBackup: 'IT Infrastructure Lead',
      },
      {
        approverRole: 'Infrastructure SecOps',
        approverName: 'Marcus Bell',
        escalationBackup: 'CISO Delegate',
      },
    ],
    sodConflictRoles: ['Finance AP-Clerk', 'Contractor'],
    sodPolicyCode: 'SOD-CMP-001',
    sodConflictReason:
      'Production Server Local Admin conflicts with Finance AP-Clerk or External Contractor roles without SoD exception.',
    supportedTargetKinds: ['Person', 'Computer Identity'],
  },
  {
    id: 'cat-cmp-sql-grp',
    code: 'CAT-CMP-02',
    name: 'AD Computer Group: SG_SQL_Prod_Servers',
    kind: 'AD Security Group',
    application: 'Active Directory',
    category: 'Finance & ERP',
    sensitivity: 'Critical',
    technicalId: 'CN=SG_SQL_Prod_Servers,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    description:
      'Grants a Computer Identity membership in SG_SQL_Prod_Servers enabling Kerberos constrained delegation, TLS cert auto-enrollment, and SQL firewall rules.',
    includedPermissions: [
      'AD Computer Group SG_SQL_Prod_Servers',
      'Kerberos Constrained Delegation (MSSQLSvc)',
      'Production SQL Firewall Policy Scope',
    ],
    supportsAccountSelection: true,
    ownerName: 'David Kalu',
    ownerRefId: 'mgr-david',
    recommendedAccountType: 'Admin',
    maxDurationDays: 365,
    workflowCode: 'WF-CMP-GRP',
    workflowName: 'Computer Owner → DB Security Sign-Off',
    approvalTemplate: [
      {
        approverRole: 'Computer Owner / Custodian',
        approverName: 'Target Manager',
        escalationBackup: 'IAM Architecture',
      },
      {
        approverRole: 'Database Security Owner',
        approverName: 'Elena Vance',
        escalationBackup: 'Finance IT Lead',
      },
    ],
    supportedTargetKinds: ['Computer Identity'],
  },
  {
    id: 'cat-cmp-patch-grp',
    code: 'CAT-CMP-03',
    name: 'AD Computer Group: SG_Intune_ZeroTrust_Compliance',
    kind: 'AD Security Group',
    application: 'Microsoft Entra ID',
    category: 'Cloud & DevOps',
    sensitivity: 'Standard',
    technicalId: 'ENTRA:GRP_INTUNE_ZEROTRUST_COMPLIANCE',
    description:
      'Enrolls a Computer Identity into automated Intune BitLocker, LAPS auto-rotation, and Conditional Access compliant-device certificate distribution.',
    includedPermissions: [
      'Windows LAPS Automated Rotation Policy',
      'BitLocker Escrow to Entra ID',
      'Conditional Access Compliant-Device Cert',
    ],
    supportsAccountSelection: true,
    ownerName: 'IT Endpoint Ops',
    recommendedAccountType: 'Standard',
    workflowCode: 'WF-CMP-STD',
    workflowName: 'Endpoint Custodian Approval',
    approvalTemplate: [
      {
        approverRole: 'Endpoint Custodian',
        approverName: 'Target Manager',
        escalationBackup: 'IT Endpoint Ops',
      },
    ],
    supportedTargetKinds: ['Computer Identity'],
  },
  {
    id: 'cat-nhi-snowflake',
    code: 'CAT-NHI-01',
    name: 'NHI Scope: Snowflake Read-Only Analytics Service Role',
    kind: 'Entitlement',
    application: 'Snowflake PII Lake',
    category: 'Data & Analytics',
    sensitivity: 'High',
    technicalId: 'SNOWFLAKE:SVC_ANALYTICS_MASKED_RO',
    description:
      'Scoped least-privilege service entitlement for an AI Agent or ETL Non-Human Identity with mandatory 30-day credential rotation and PII masking.',
    includedPermissions: [
      'SELECT on MASKED_ANALYTICS schema only',
      'Mandatory 30-day Vault Key Rotation',
      'Zero raw PII column access (POL-AI-209 compliant)',
    ],
    supportsAccountSelection: true,
    ownerName: 'Hannah Lindqvist',
    recommendedAccountType: 'Standard',
    maxDurationDays: 90,
    workflowCode: 'WF-NHI-DATA',
    workflowName: 'NHI Owner → Data Governance Sign-Off',
    approvalTemplate: [
      {
        approverRole: 'NHI Accountable Owner',
        approverName: 'Target Manager',
        escalationBackup: 'Engineering Lead',
      },
      {
        approverRole: 'Data Governance Lead',
        approverName: 'Hannah Lindqvist',
        escalationBackup: 'Data Protection Officer',
      },
    ],
    supportedTargetKinds: ['Non-Human ID'],
  },
  {
    id: 'cat-nhi-vault-rot',
    code: 'CAT-NHI-02',
    name: 'NHI Scope: Vault Automated Secret Rotation & Short-TTL Token',
    kind: 'Entitlement',
    application: 'AWS Prod Vault',
    category: 'Cloud & DevOps',
    sensitivity: 'High',
    technicalId: 'VAULT:DYNAMIC_STS_24H_ROTATION',
    description:
      'Enrolls a Service Account, API Token, AI Agent, or Machine Identity into IDENTRA Vault dynamic secret brokering with 24h max token lifetime and zero static keys.',
    includedPermissions: [
      'Dynamic STS / OIDC Short-Lived Token Issuance (24h)',
      'Automatic Static Secret Revocation',
      'Continuous Drift Monitoring',
    ],
    supportsAccountSelection: true,
    ownerName: 'Marcus Bell',
    recommendedAccountType: 'Admin',
    maxDurationDays: 180,
    workflowCode: 'WF-NHI-VAULT',
    workflowName: 'NHI Owner → SecOps Vault Approval',
    approvalTemplate: [
      {
        approverRole: 'NHI Accountable Owner',
        approverName: 'Target Manager',
        escalationBackup: 'Cloud Platform Lead',
      },
      {
        approverRole: 'SecOps Vault Owner',
        approverName: 'Marcus Bell',
        escalationBackup: 'CISO Delegate',
      },
    ],
    supportedTargetKinds: ['Non-Human ID', 'Computer Identity'],
  },
  {
    id: 'cat-nhi-graph-ro',
    code: 'CAT-NHI-03',
    name: 'NHI Scope: Microsoft Graph Directory.Read.All (App Permission)',
    kind: 'Entitlement',
    application: 'Microsoft Entra ID',
    category: 'Cloud & DevOps',
    sensitivity: 'Critical',
    technicalId: 'GRAPH:APP_DIRECTORY_READ_ALL',
    description:
      'Grants read-only Entra ID directory query permission to an approved automation service principal or AI copilot with quarterly owner recertification.',
    includedPermissions: [
      'Microsoft Graph Directory.Read.All (Application)',
      'Quarterly Automated NHI Recertification',
      'Token Anomaly Alerting',
    ],
    supportsAccountSelection: true,
    ownerName: 'Marcus Bell',
    recommendedAccountType: 'Admin',
    maxDurationDays: 90,
    workflowCode: 'WF-NHI-ENTRA',
    workflowName: 'NHI Owner → Entra Security Lead',
    approvalTemplate: [
      {
        approverRole: 'NHI Accountable Owner',
        approverName: 'Target Manager',
        escalationBackup: 'IAM Ops Lead',
      },
      {
        approverRole: 'Entra ID Security Lead',
        approverName: 'Marcus Bell',
        escalationBackup: 'SecOps On-Call',
      },
    ],
    supportedTargetKinds: ['Non-Human ID'],
  },
];
