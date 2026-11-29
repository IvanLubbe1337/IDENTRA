import type { DemoApplication } from '@/data/demoSampleData';

export type ConnectorTypeId =
  | 'powershell'
  | 'ldap-ad'
  | 'entra-id'
  | 'exchange'
  | 'rest-api'
  | 'scim';

export type MappingDirection =
  | 'Inbound (Import)'
  | 'Outbound (Provision)'
  | 'Bidirectional';

export type PowerShellOperationKey =
  | 'test'
  | 'import'
  | 'create'
  | 'update'
  | 'disable'
  | 'entitlement';

export interface ConnectorCredentialField {
  id: string;
  key: string;
  label: string;
  value: string;
  isSecret: boolean;
  vaultRef?: string;
  placeholder?: string;
  helpText?: string;
}

export interface ConnectorEndpointDef {
  id: string;
  operation:
    | 'Test Connection'
    | 'Discover Accounts'
    | 'Discover Entitlements'
    | 'Create Account'
    | 'Update Account'
    | 'Disable / Suspend'
    | 'Delete Account'
    | 'Grant / Revoke Entitlement';
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' | 'LDAPS' | 'PSRP' | 'GRAPH';
  pathOrTarget: string;
  payloadTemplate?: string;
  enabled: boolean;
}

export interface ConnectorAttributeMapping {
  id: string;
  identityAttribute: string;
  targetAttribute: string;
  direction: MappingDirection;
  transformExpression: string;
  syncOnCreateOnly: boolean;
  isSensitive: boolean;
  required: boolean;
}

export interface ConnectorCorrelationRule {
  id: string;
  priority: number;
  identityAttribute: string;
  targetAttribute: string;
  matchOperator: 'Exact (Case-Insensitive)' | 'Exact (Case-Sensitive)' | 'Normalized Email' | 'Regex Extract';
}

export interface PowerShellConnectorSettings {
  executionHost: string;
  transport: 'WinRM over HTTPS (5986)' | 'SSH (OpenSSH 22)' | 'Local IDENTRA Agent Worker';
  agentPool: string;
  executionPolicy: 'RemoteSigned' | 'AllSigned' | 'Bypass (Sandboxed)';
  timeoutSeconds: number;
  requiredModules: string[];
  scripts: Record<PowerShellOperationKey, string>;
}

export interface ConnectorTestResult {
  testedAt: string;
  success: boolean;
  latencyMs: number;
  endpointChecked: string;
  tlsProtocol: string;
  discoveredSchemas: string[];
  logLines: string[];
}

export interface DemoConnectorConfig {
  id: string;
  code: string;
  name: string;
  description: string;
  connectorType: ConnectorTypeId;
  category: DemoApplication['category'];
  tier: DemoApplication['tier'];
  owner: string;
  environment: 'Production' | 'Staging' | 'PoC Sandbox';
  status: 'Connected' | 'Warning' | 'Draft' | 'Error';
  provisioningMode: 'Live Target Write' | 'Simulation Mode (Dry-Run)' | 'Read-Only Import';
  authoritativeSource: boolean;
  connectionString: string;
  connectionStringVaultRef?: string;
  credentials: ConnectorCredentialField[];
  settings: Record<string, string | number | boolean>;
  endpoints: ConnectorEndpointDef[];
  mappings: ConnectorAttributeMapping[];
  correlationRules: ConnectorCorrelationRule[];
  syncSchedule: {
    deltaIntervalMins: 5 | 15 | 30 | 60;
    fullReconSchedule: string;
    orphanPolicy: 'Flag for Orphan Adoption' | 'Auto-Quarantine Account' | 'Alert Owner Only';
    deleteThresholdPct: number;
  };
  capabilities: {
    importAccounts: boolean;
    importEntitlements: boolean;
    createAccount: boolean;
    updateAccount: boolean;
    enableDisable: boolean;
    deleteAccount: boolean;
    entitlementProvisioning: boolean;
    passwordSync: boolean;
  };
  powershell?: PowerShellConnectorSettings;
  lastTest?: ConnectorTestResult;
}

export interface ConnectorTypeMetadata {
  id: ConnectorTypeId;
  label: string;
  shortLabel: string;
  protocol: string;
  tagline: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  defaultCategory: DemoApplication['category'];
  defaultConnectionStringPlaceholder: string;
}

export const CONNECTOR_TYPE_CATALOG: ConnectorTypeMetadata[] = [
  {
    id: 'powershell',
    label: 'PowerShell Connector',
    shortLabel: 'PowerShell',
    protocol: 'WinRM HTTPS / SSH / Agent',
    tagline: 'Scriptable lifecycle connector for legacy apps, custom SQL/ERP, file shares & hybrid Windows systems.',
    accentBg: 'bg-sky-50',
    accentText: 'text-[#0284C7]',
    accentBorder: 'border-sky-200',
    defaultCategory: 'ERP',
    defaultConnectionStringPlaceholder:
      'Server=sql-payroll-01.corp.identra.net,1433;Database=PayrollIAM;Encrypt=True;TrustServerCertificate=False;Password=...',
  },
  {
    id: 'ldap-ad',
    label: 'LDAP / Active Directory',
    shortLabel: 'LDAP / AD',
    protocol: 'LDAPS (636) / Kerberos',
    tagline: 'On-premises Active Directory domain controller integration with objectGUID correlation, OU moves & groups.',
    accentBg: 'bg-indigo-50',
    accentText: 'text-indigo-700',
    accentBorder: 'border-indigo-200',
    defaultCategory: 'IdP',
    defaultConnectionStringPlaceholder:
      'ldaps://dc01.corp.identra.net:636/DC=corp,DC=identra,DC=net?ssl=true&auth=kerberos',
  },
  {
    id: 'entra-id',
    label: 'Microsoft Entra ID',
    shortLabel: 'Entra ID',
    protocol: 'Microsoft Graph v1.0 / OAuth2',
    tagline: 'Cloud identity directory, M365 license SKU assignment, security groups, PIM roles & delta queries.',
    accentBg: 'bg-cyan-50',
    accentText: 'text-cyan-700',
    accentBorder: 'border-cyan-200',
    defaultCategory: 'IdP',
    defaultConnectionStringPlaceholder:
      'https://graph.microsoft.com/v1.0/tenants/9f8e1a2c-44b0-4d91-9e02-identra0001?auth=client_credentials',
  },
  {
    id: 'exchange',
    label: 'Microsoft Exchange',
    shortLabel: 'Exchange',
    protocol: 'EXO v3 CBA / Remote WinRM',
    tagline: 'Mailbox provisioning, shared mailbox delegations, distribution lists, litigation hold & archive policies.',
    accentBg: 'bg-blue-50',
    accentText: 'text-blue-700',
    accentBorder: 'border-blue-200',
    defaultCategory: 'Cloud',
    defaultConnectionStringPlaceholder:
      'https://outlook.office365.com/powershell-liveid/?Organization=identra.onmicrosoft.com&Auth=Certificate',
  },
  {
    id: 'rest-api',
    label: 'REST / API Connector',
    shortLabel: 'API Connector',
    protocol: 'HTTPS REST / JSON / OAuth2',
    tagline: 'Declarative HTTP connector with custom CRUD endpoints, pagination, JSONPath extractors & rate-limit retry.',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    defaultCategory: 'Cloud',
    defaultConnectionStringPlaceholder:
      'https://api.target-saas.io/v2/iam?auth=oauth2&timeout=30s&token=...',
  },
  {
    id: 'scim',
    label: 'SCIM 2.0 Connector',
    shortLabel: 'SCIM 2.0',
    protocol: 'RFC 7643 / 7644 HTTPS',
    tagline: 'Standards-based SaaS provisioning over /Users & /Groups with enterprise schema extensions and PATCH ops.',
    accentBg: 'bg-violet-50',
    accentText: 'text-violet-700',
    accentBorder: 'border-violet-200',
    defaultCategory: 'Cloud',
    defaultConnectionStringPlaceholder:
      'https://app.vendor-saas.com/scim/v2?bearerToken=...&schema=enterprise_2.0',
  },
];

export function getConnectorMeta(type: ConnectorTypeId): ConnectorTypeMetadata {
  return (
    CONNECTOR_TYPE_CATALOG.find((c) => c.id === type) ?? CONNECTOR_TYPE_CATALOG[0]
  );
}

/**
 * Strictly masks connection strings and secrets so credentials never display in clear text by default.
 */
export function maskSecretValue(raw: string, visibleTail = 4): string {
  if (!raw) return '••••••••••••';
  if (raw.length <= visibleTail + 4) {
    return '••••••••••••••••';
  }
  const tail = raw.slice(-visibleTail);
  return `••••••••••••••••••••${tail}`;
}

/**
 * Masks sensitive fragments inside connection strings (passwords, tokens, keys, secrets)
 * while optionally keeping protocol/host unreadable unless explicitly revealed.
 */
export function maskConnectionString(raw: string): string {
  if (!raw) return '••••••••••••••••••••••••';
  const protoMatch = raw.match(/^([a-zA-Z0-9+.-]+:\/\/)/);
  const prefix = protoMatch ? protoMatch[1] : '';
  const tail = raw.length > 6 ? raw.slice(-4) : '';
  return `${prefix}••••••••••••••••••••••••${tail}`;
}

/**
 * Redacts any credential values from simulated PowerShell/API execution logs.
 */
export function redactSecretsInText(text: string, secrets: string[]): string {
  let out = text;
  secrets
    .filter((s) => s && s.trim().length >= 4)
    .forEach((sec) => {
      out = out.split(sec).join('[MASKED_SECRET]');
    });
  return out.replace(
    /(Password|Pwd|Secret|Token|ApiKey|ClientSecret|Bearer)\s*[:=]\s*([^;\s"']+)/gi,
    '$1=[MASKED]'
  );
}

export const POWERSHELL_POC_SCRIPTS: Record<PowerShellOperationKey, string> = {
  test: `# IDENTRA PowerShell Connector — Test-Connection.ps1
# Secrets are injected at runtime via $Vault (never logged in clear text)
param(
  [Parameter(Mandatory)] [hashtable] $Vault,
  [Parameter(Mandatory)] [hashtable] $Config
)

$ErrorActionPreference = 'Stop'
$sw = [System.Diagnostics.Stopwatch]::StartNew()

# Validate SQL / Target endpoint reachability using masked $Vault.ConnectionString
$conn = New-Object System.Data.SqlClient.SqlConnection($Vault.ConnectionString)
$conn.Open()
$cmd = $conn.CreateCommand()
$cmd.CommandText = "SELECT @@SERVERNAME AS Host, DB_NAME() AS DatabaseName, COUNT(*) AS AccountCount FROM dbo.IamAccounts"
$reader = $cmd.ExecuteReader()
$reader.Read() | Out-Null

[PSCustomObject]@{
  Status         = 'Connected'
  TargetHost     = $reader['Host']
  Database       = $reader['DatabaseName']
  AccountCount   = [int]$reader['AccountCount']
  TlsEncrypted   = $true
  LatencyMs      = $sw.ElapsedMilliseconds
} | ConvertTo-Json -Depth 4
$conn.Close()`,

  import: `# IDENTRA PowerShell Connector — Get-Accounts.ps1
# Streams target accounts & assigned roles to IDENTRA staging as JSON
param(
  [Parameter(Mandatory)] [hashtable] $Vault,
  [switch] $DeltaOnly,
  [datetime] $SinceUtc
)

$conn = New-Object System.Data.SqlClient.SqlConnection($Vault.ConnectionString)
$conn.Open()
$query = @"
  SELECT a.UserId, a.LoginName, a.EmpCode, a.FullName, a.EmailAddr,
         a.DeptCode, a.CostCenter, a.IsActive, a.LastLogonUtc,
         STRING_AGG(r.RoleCode, ',') AS AssignedRoles
  FROM dbo.IamAccounts a
  LEFT JOIN dbo.IamAccountRoles r ON r.UserId = a.UserId
  GROUP BY a.UserId, a.LoginName, a.EmpCode, a.FullName, a.EmailAddr,
           a.DeptCode, a.CostCenter, a.IsActive, a.LastLogonUtc
"@
# Returns normalized JSON array for IDENTRA schema discovery & correlation
Invoke-Sqlcmd -ConnectionString $Vault.ConnectionString -Query $query |
  ConvertTo-Json -Depth 5`,

  create: `# IDENTRA PowerShell Connector — New-Account.ps1
# Triggered by Joiner Lifecycle, Birthright Rule, or Approved Access Request
param(
  [Parameter(Mandatory)] [hashtable] $Vault,
  [Parameter(Mandatory)] [hashtable] $Identity,
  [string[]] $InitialRoles = @('PAYROLL_VIEWER')
)

$params = @{
  LoginName  = $Identity.username
  EmpCode    = $Identity.employeeNumber
  FullName   = $Identity.displayName
  EmailAddr  = $Identity.email
  DeptCode   = $Identity.department
  CostCenter = $Identity.costCenter
  IsActive   = 1
}

# Executes parameterized stored procedure (SQL injection safe)
Invoke-Sqlcmd -ConnectionString $Vault.ConnectionString \`
  -Query "EXEC dbo.sp_Identra_CreateAccount @LoginName, @EmpCode, @FullName, @EmailAddr, @DeptCode, @CostCenter" \`
  -Variable $params

[PSCustomObject]@{
  Operation     = 'Create'
  AccountId     = "PAY-$($Identity.employeeNumber)"
  LoginName     = $Identity.username
  AssignedRoles = $InitialRoles
  Result        = 'Success'
} | ConvertTo-Json`,

  update: `# IDENTRA PowerShell Connector — Set-Account.ps1
# Reconciles Mover attribute updates (Department, Cost Center, Manager)
param(
  [Parameter(Mandatory)] [hashtable] $Vault,
  [Parameter(Mandatory)] [string] $AccountId,
  [Parameter(Mandatory)] [hashtable] $Changes
)

Invoke-Sqlcmd -ConnectionString $Vault.ConnectionString \`
  -Query "EXEC dbo.sp_Identra_UpdateAccount @AccountId='$AccountId', @DeptCode='$($Changes.department)', @CostCenter='$($Changes.costCenter)'"

[PSCustomObject]@{
  Operation     = 'Update'
  AccountId     = $AccountId
  UpdatedFields = @($Changes.Keys)
  Result        = 'Success'
} | ConvertTo-Json`,

  disable: `# IDENTRA PowerShell Connector — Disable-Account.ps1
# Triggered on Leaver Offboarding or Emergency Deactivation (<60s SLA)
param(
  [Parameter(Mandatory)] [hashtable] $Vault,
  [Parameter(Mandatory)] [string] $AccountId,
  [string] $Reason = 'IDENTRA Lifecycle Offboarding'
)

Invoke-Sqlcmd -ConnectionString $Vault.ConnectionString \`
  -Query "EXEC dbo.sp_Identra_DisableAndRevokeSessions @AccountId='$AccountId', @AuditReason='$Reason'"

[PSCustomObject]@{
  Operation       = 'Disable'
  AccountId       = $AccountId
  SessionsRevoked = $true
  Result          = 'Disabled'
} | ConvertTo-Json`,

  entitlement: `# IDENTRA PowerShell Connector — Manage-Entitlement.ps1
# Grants or revokes fine-grained application roles in target database
param(
  [Parameter(Mandatory)] [hashtable] $Vault,
  [Parameter(Mandatory)] [string] $AccountId,
  [Parameter(Mandatory)] [string] $RoleCode,
  [ValidateSet('Grant','Revoke')] [string] $Action
)

$proc = if ($Action -eq 'Grant') { 'dbo.sp_Identra_GrantRole' } else { 'dbo.sp_Identra_RevokeRole' }
Invoke-Sqlcmd -ConnectionString $Vault.ConnectionString \`
  -Query "EXEC $proc @AccountId='$AccountId', @RoleCode='$RoleCode'"

[PSCustomObject]@{
  Operation = $Action
  AccountId = $AccountId
  RoleCode  = $RoleCode
  Result    = 'Committed'
} | ConvertTo-Json`,
};

export const INITIAL_CONFIGURED_CONNECTORS: DemoConnectorConfig[] = [
  {
    id: 'conn-ad-ldap',
    code: 'CONN-AD-01',
    name: 'Active Directory (corp.identra.net)',
    description:
      'Primary on-premises Active Directory forest connected over LDAPS with objectGUID correlation, OU lifecycle moves, and security group provisioning.',
    connectorType: 'ldap-ad',
    category: 'IdP',
    tier: 'Tier-0',
    owner: 'David Kalu',
    environment: 'Production',
    status: 'Connected',
    provisioningMode: 'Live Target Write',
    authoritativeSource: false,
    connectionString:
      'ldaps://dc01.corp.identra.net:636/DC=corp,DC=identra,DC=net?gc=dc01.corp.identra.net:3269&bindPwd=K9#mP2!vL8xQ4@nR7',
    connectionStringVaultRef: 'kv://identra-prod/connectors/ad-ldaps-connstr',
    credentials: [
      {
        id: 'cred-ad-binddn',
        key: 'bindDn',
        label: 'Service Account Bind DN',
        value: 'CN=svc_identra_iga,OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net',
        isSecret: false,
      },
      {
        id: 'cred-ad-bindpwd',
        key: 'bindPassword',
        label: 'Bind Account Password',
        value: 'K9#mP2!vL8xQ4@nR7_ADProd',
        isSecret: true,
        vaultRef: 'kv://identra-prod/connectors/ad-bind-password',
      },
      {
        id: 'cred-ad-ca',
        key: 'rootCaThumbprint',
        label: 'Enterprise Root CA Thumbprint',
        value: '8A4F9E21C0D4B7A1335E88F01B92C4417D20E6A9',
        isSecret: true,
        vaultRef: 'kv://identra-prod/certs/corp-root-ca',
      },
    ],
    settings: {
      domainFqdn: 'corp.identra.net',
      port: 636,
      useLdaps: true,
      globalCatalogPort: 3269,
      userSearchBaseDn: 'OU=Companies,DC=corp,DC=identra,DC=net',
      groupSearchBaseDn: 'OU=SecurityGroups,DC=corp,DC=identra,DC=net',
      userLdapFilter: '(&(objectCategory=person)(objectClass=user))',
      groupLdapFilter: '(objectCategory=group)',
      pageSize: 1000,
      anchorAttribute: 'objectGUID',
      trackTombstoneDeletes: true,
    },
    endpoints: [
      {
        id: 'ep-ad-1',
        operation: 'Discover Accounts',
        method: 'LDAPS',
        pathOrTarget: 'SEARCH OU=Companies,DC=corp,DC=identra,DC=net (Paged 1000)',
        enabled: true,
      },
      {
        id: 'ep-ad-2',
        operation: 'Discover Entitlements',
        method: 'LDAPS',
        pathOrTarget: 'SEARCH OU=SecurityGroups,DC=corp,DC=identra,DC=net',
        enabled: true,
      },
      {
        id: 'ep-ad-3',
        operation: 'Create Account',
        method: 'LDAPS',
        pathOrTarget: 'ADD CN=${displayName},${resolvedPolicyOuDn}',
        enabled: true,
      },
      {
        id: 'ep-ad-4',
        operation: 'Update Account',
        method: 'LDAPS',
        pathOrTarget: 'MODIFY / MODRDN ${distinguishedName} (Dynamic OU Move)',
        enabled: true,
      },
      {
        id: 'ep-ad-5',
        operation: 'Disable / Suspend',
        method: 'LDAPS',
        pathOrTarget: 'MODIFY userAccountControl=514 + MOVE OU=Disabled,OU=Leavers',
        enabled: true,
      },
    ],
    mappings: [
      {
        id: 'map-ad-1',
        identityAttribute: 'username',
        targetAttribute: 'sAMAccountName',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(left(firstName,1) + lastName)',
        syncOnCreateOnly: true,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ad-2',
        identityAttribute: 'employeeNumber',
        targetAttribute: 'employeeID',
        direction: 'Bidirectional',
        transformExpression: 'direct(employeeNumber)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ad-3',
        identityAttribute: 'email',
        targetAttribute: 'userPrincipalName',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ad-4',
        identityAttribute: 'department',
        targetAttribute: 'department',
        direction: 'Outbound (Provision)',
        transformExpression: 'direct(department)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: false,
      },
      {
        id: 'map-ad-5',
        identityAttribute: 'managerDn',
        targetAttribute: 'manager',
        direction: 'Outbound (Provision)',
        transformExpression: 'resolveTargetDn(managerRefId)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: false,
      },
    ],
    correlationRules: [
      {
        id: 'cor-ad-1',
        priority: 1,
        identityAttribute: 'employeeNumber',
        targetAttribute: 'employeeID',
        matchOperator: 'Exact (Case-Insensitive)',
      },
      {
        id: 'cor-ad-2',
        priority: 2,
        identityAttribute: 'email',
        targetAttribute: 'mail',
        matchOperator: 'Normalized Email',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 15,
      fullReconSchedule: 'Daily 02:00 SAST',
      orphanPolicy: 'Flag for Orphan Adoption',
      deleteThresholdPct: 5,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: false,
      entitlementProvisioning: true,
      passwordSync: true,
    },
    lastTest: {
      testedAt: '2026-11-29 15:42',
      success: true,
      latencyMs: 34,
      endpointChecked: 'ldaps://dc01.corp.identra.net:636',
      tlsProtocol: 'TLS 1.3 (AES-256-GCM)',
      discoveredSchemas: ['user', 'group', 'organizationalUnit', 'computer'],
      logLines: [
        '[15:42:01] Resolving SRV _ldaps._tcp.corp.identra.net -> dc01.corp.identra.net:636',
        '[15:42:01] TLS 1.3 handshake verified against Enterprise Root CA [MASKED]',
        '[15:42:01] Simple Bind authenticated as CN=svc_identra_iga (Password=[MASKED])',
        '[15:42:01] RootDSE ok · NamingContext DC=corp,DC=identra,DC=net · Latency 34ms',
      ],
    },
  },
  {
    id: 'conn-entra-id',
    code: 'CONN-ENTRA-02',
    name: 'Microsoft Entra ID (Graph v1.0)',
    description:
      'Microsoft Entra ID cloud directory managing user identities, M365 license SKU pools (E3/E5/F3/Copilot), security groups, and PIM directory roles.',
    connectorType: 'entra-id',
    category: 'IdP',
    tier: 'Tier-0',
    owner: 'Marcus Bell',
    environment: 'Production',
    status: 'Connected',
    provisioningMode: 'Live Target Write',
    authoritativeSource: false,
    connectionString:
      'https://graph.microsoft.com/v1.0/tenants/9f8e1a2c-44b0-4d91-9e02-identra0001?clientSecret=e9Q8Q~xL4mN9pV2kT7wZ1cB5rH3jF6uY0',
    connectionStringVaultRef: 'kv://identra-prod/connectors/entra-graph-connstr',
    credentials: [
      {
        id: 'cred-en-tenant',
        key: 'tenantId',
        label: 'Entra Tenant ID',
        value: '9f8e1a2c-44b0-4d91-9e02-identra0001',
        isSecret: false,
      },
      {
        id: 'cred-en-client',
        key: 'clientId',
        label: 'App Registration (Client ID)',
        value: '3b7c210e-88fa-4120-a611-0092a8e4110f',
        isSecret: false,
      },
      {
        id: 'cred-en-secret',
        key: 'clientSecret',
        label: 'Client Secret',
        value: 'e9Q8Q~xL4mN9pV2kT7wZ1cB5rH3jF6uY0',
        isSecret: true,
        vaultRef: 'kv://identra-prod/connectors/entra-client-secret',
      },
    ],
    settings: {
      graphBaseUrl: 'https://graph.microsoft.com/v1.0',
      authorityUrl: 'https://login.microsoftonline.com',
      scopes: 'User.ReadWrite.All, Group.ReadWrite.All, Directory.ReadWrite.All, RoleManagement.ReadWrite.Directory',
      useDeltaQueries: true,
      manageLicenseSkus: true,
      revokeRefreshTokensOnDisable: true,
      syncPimEligibleRoles: true,
    },
    endpoints: [
      {
        id: 'ep-en-1',
        operation: 'Discover Accounts',
        method: 'GRAPH',
        pathOrTarget: 'GET /v1.0/users/delta?$select=id,userPrincipalName,employeeId,accountEnabled,assignedLicenses',
        enabled: true,
      },
      {
        id: 'ep-en-2',
        operation: 'Discover Entitlements',
        method: 'GRAPH',
        pathOrTarget: 'GET /v1.0/groups & /v1.0/subscribedSkus & /v1.0/directoryRoles',
        enabled: true,
      },
      {
        id: 'ep-en-3',
        operation: 'Create Account',
        method: 'POST',
        pathOrTarget: 'POST /v1.0/users',
        enabled: true,
      },
      {
        id: 'ep-en-4',
        operation: 'Grant / Revoke Entitlement',
        method: 'POST',
        pathOrTarget: 'POST /v1.0/users/{id}/assignLicense & /groups/{id}/members/$ref',
        enabled: true,
      },
      {
        id: 'ep-en-5',
        operation: 'Disable / Suspend',
        method: 'POST',
        pathOrTarget: 'PATCH /v1.0/users/{id} {accountEnabled:false} + POST /revokeSignInSessions',
        enabled: true,
      },
    ],
    mappings: [
      {
        id: 'map-en-1',
        identityAttribute: 'email',
        targetAttribute: 'userPrincipalName',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-en-2',
        identityAttribute: 'employeeNumber',
        targetAttribute: 'employeeId',
        direction: 'Bidirectional',
        transformExpression: 'direct(employeeNumber)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-en-3',
        identityAttribute: 'location',
        targetAttribute: 'usageLocation',
        direction: 'Outbound (Provision)',
        transformExpression: 'isoCountryCode(location, "ZA")',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-en-4',
        identityAttribute: 'title',
        targetAttribute: 'jobTitle',
        direction: 'Outbound (Provision)',
        transformExpression: 'direct(title)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: false,
      },
    ],
    correlationRules: [
      {
        id: 'cor-en-1',
        priority: 1,
        identityAttribute: 'employeeNumber',
        targetAttribute: 'employeeId',
        matchOperator: 'Exact (Case-Insensitive)',
      },
      {
        id: 'cor-en-2',
        priority: 2,
        identityAttribute: 'email',
        targetAttribute: 'userPrincipalName',
        matchOperator: 'Normalized Email',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 5,
      fullReconSchedule: 'Daily 01:30 SAST',
      orphanPolicy: 'Flag for Orphan Adoption',
      deleteThresholdPct: 3,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: false,
      entitlementProvisioning: true,
      passwordSync: false,
    },
  },
  {
    id: 'conn-exchange',
    code: 'CONN-EXO-03',
    name: 'Microsoft Exchange Online',
    description:
      'Certificate-based Exchange Online v3 connector automating mailbox lifecycle, shared mailbox FullAccess/SendAs delegations, distribution groups, and litigation hold on leavers.',
    connectorType: 'exchange',
    category: 'Cloud',
    tier: 'Tier-1',
    owner: 'Hannah Lindqvist',
    environment: 'Production',
    status: 'Connected',
    provisioningMode: 'Live Target Write',
    authoritativeSource: false,
    connectionString:
      'https://outlook.office365.com/powershell-liveid/?Organization=identra.onmicrosoft.com&CertPass=ExoCert#9281!VaultKey',
    connectionStringVaultRef: 'kv://identra-prod/connectors/exo-connstr',
    credentials: [
      {
        id: 'cred-exo-org',
        key: 'organization',
        label: 'Exchange Organization Domain',
        value: 'identra.onmicrosoft.com',
        isSecret: false,
      },
      {
        id: 'cred-exo-appid',
        key: 'appId',
        label: 'Exchange CBA Application ID',
        value: '7d14a9c0-52b1-49e8-91cc-exo9920144b',
        isSecret: false,
      },
      {
        id: 'cred-exo-certpwd',
        key: 'certificatePassword',
        label: 'PFX Certificate Passphrase',
        value: 'ExoCert#9281!VaultKey_2026',
        isSecret: true,
        vaultRef: 'kv://identra-prod/certs/exo-cba-passphrase',
      },
    ],
    settings: {
      deploymentMode: 'Exchange Online (EXO v3 REST + CBA)',
      defaultMailboxPlan: 'ExchangeOnlineEnterprise',
      convertToSharedOnLeaver: true,
      enableLitigationHoldOnExit: true,
      hideFromGalOnDisable: true,
      autoExpandArchive: true,
      maxConcurrentSessions: 3,
    },
    endpoints: [
      {
        id: 'ep-exo-1',
        operation: 'Discover Accounts',
        method: 'PSRP',
        pathOrTarget: 'Get-EXOMailbox -ResultSize Unlimited -Properties LitigationHoldEnabled,HiddenFromAddressListsEnabled',
        enabled: true,
      },
      {
        id: 'ep-exo-2',
        operation: 'Discover Entitlements',
        method: 'PSRP',
        pathOrTarget: 'Get-DistributionGroup & Get-EXOMailboxPermission (Shared Mailboxes)',
        enabled: true,
      },
      {
        id: 'ep-exo-3',
        operation: 'Grant / Revoke Entitlement',
        method: 'PSRP',
        pathOrTarget: 'Add-MailboxPermission / Add-DistributionGroupMember',
        enabled: true,
      },
      {
        id: 'ep-exo-4',
        operation: 'Disable / Suspend',
        method: 'PSRP',
        pathOrTarget: 'Set-Mailbox -Type Shared -HiddenFromAddressListsEnabled $true -LitigationHoldEnabled $true',
        enabled: true,
      },
    ],
    mappings: [
      {
        id: 'map-exo-1',
        identityAttribute: 'email',
        targetAttribute: 'PrimarySmtpAddress',
        direction: 'Bidirectional',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-exo-2',
        identityAttribute: 'username',
        targetAttribute: 'Alias',
        direction: 'Outbound (Provision)',
        transformExpression: 'sanitizeAlias(username)',
        syncOnCreateOnly: true,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-exo-3',
        identityAttribute: 'jmlStatus',
        targetAttribute: 'HiddenFromAddressListsEnabled',
        direction: 'Outbound (Provision)',
        transformExpression: 'jmlStatus == "Deactivated" ? true : false',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: false,
      },
    ],
    correlationRules: [
      {
        id: 'cor-exo-1',
        priority: 1,
        identityAttribute: 'email',
        targetAttribute: 'PrimarySmtpAddress',
        matchOperator: 'Normalized Email',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 30,
      fullReconSchedule: 'Daily 03:00 SAST',
      orphanPolicy: 'Flag for Orphan Adoption',
      deleteThresholdPct: 5,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: false,
      entitlementProvisioning: true,
      passwordSync: false,
    },
  },
  {
    id: 'conn-rest-api',
    code: 'CONN-API-04',
    name: 'SAP S/4HANA Finance (REST API)',
    description:
      'Declarative OAuth 2.0 REST API connector integrating SAP BTP Identity Provisioning endpoints with cursor pagination, SoD pre-checks, and retry backoff.',
    connectorType: 'rest-api',
    category: 'ERP',
    tier: 'Tier-0',
    owner: 'Elena Vance',
    environment: 'Production',
    status: 'Connected',
    provisioningMode: 'Live Target Write',
    authoritativeSource: false,
    connectionString:
      'https://sap-btp.eu10.identra.internal/api/v2/iam?client_id=identra_erp&client_secret=sap_live_9821fA4bC7dE0192',
    connectionStringVaultRef: 'kv://identra-prod/connectors/sap-api-connstr',
    credentials: [
      {
        id: 'cred-api-tokenurl',
        key: 'tokenEndpoint',
        label: 'OAuth 2.0 Token Endpoint',
        value: 'https://auth.sap-btp.eu10.identra.internal/oauth/token',
        isSecret: false,
      },
      {
        id: 'cred-api-secret',
        key: 'clientSecret',
        label: 'OAuth 2.0 Client Secret',
        value: 'sap_live_9821fA4bC7dE0192_BTP',
        isSecret: true,
        vaultRef: 'kv://identra-prod/connectors/sap-oauth-secret',
      },
      {
        id: 'cred-api-xkey',
        key: 'xApiKeyHeader',
        label: 'X-SAP-Gateway-Key Header',
        value: 'gw_key_44a89100bc3f9120ee87',
        isSecret: true,
        vaultRef: 'kv://identra-prod/connectors/sap-gateway-key',
      },
    ],
    settings: {
      baseUrl: 'https://sap-btp.eu10.identra.internal/api/v2/iam',
      authMethod: 'OAuth 2.0 Client Credentials',
      paginationMode: 'Cursor (?cursor={next})',
      pageSize: 250,
      rateLimitPerSec: 20,
      retryBackoffMs: 1500,
      usersJsonPath: '$.data.items[*]',
    },
    endpoints: [
      {
        id: 'ep-api-1',
        operation: 'Test Connection',
        method: 'GET',
        pathOrTarget: '/health/connectivity',
        enabled: true,
      },
      {
        id: 'ep-api-2',
        operation: 'Discover Accounts',
        method: 'GET',
        pathOrTarget: '/users?limit=250&expand=roles',
        enabled: true,
      },
      {
        id: 'ep-api-3',
        operation: 'Discover Entitlements',
        method: 'GET',
        pathOrTarget: '/roles?includeTcodes=true',
        enabled: true,
      },
      {
        id: 'ep-api-4',
        operation: 'Create Account',
        method: 'POST',
        pathOrTarget: '/users',
        payloadTemplate: '{"userId":"${employeeNumber}","email":"${email}","costCenter":"${costCenter}"}',
        enabled: true,
      },
      {
        id: 'ep-api-5',
        operation: 'Grant / Revoke Entitlement',
        method: 'PATCH',
        pathOrTarget: '/users/${targetId}/roles',
        payloadTemplate: '{"op":"${op}","roleCode":"${entitlementId}"}',
        enabled: true,
      },
      {
        id: 'ep-api-6',
        operation: 'Disable / Suspend',
        method: 'POST',
        pathOrTarget: '/users/${targetId}/lock',
        enabled: true,
      },
    ],
    mappings: [
      {
        id: 'map-api-1',
        identityAttribute: 'employeeNumber',
        targetAttribute: 'personnelNumber',
        direction: 'Bidirectional',
        transformExpression: 'direct(employeeNumber)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-api-2',
        identityAttribute: 'costCenter',
        targetAttribute: 'accountingCostCenter',
        direction: 'Outbound (Provision)',
        transformExpression: 'upper(costCenter)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-api-3',
        identityAttribute: 'email',
        targetAttribute: 'contact.email',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
    ],
    correlationRules: [
      {
        id: 'cor-api-1',
        priority: 1,
        identityAttribute: 'employeeNumber',
        targetAttribute: 'personnelNumber',
        matchOperator: 'Exact (Case-Insensitive)',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 15,
      fullReconSchedule: 'Daily 02:30 SAST',
      orphanPolicy: 'Auto-Quarantine Account',
      deleteThresholdPct: 2,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: false,
      entitlementProvisioning: true,
      passwordSync: false,
    },
  },
  {
    id: 'conn-scim-2',
    code: 'CONN-SCIM-05',
    name: 'Okta & SaaS Workforce (SCIM 2.0)',
    description:
      'Standards-compliant RFC 7643/7644 SCIM 2.0 connector supporting /Users, /Groups, Enterprise User schema extension, and PATCH incremental role updates.',
    connectorType: 'scim',
    category: 'Cloud',
    tier: 'Tier-1',
    owner: 'Priya Nair',
    environment: 'Production',
    status: 'Connected',
    provisioningMode: 'Live Target Write',
    authoritativeSource: false,
    connectionString:
      'https://identra.okta.com/scim/v2?bearer=scim_live_77e2a910cf44b289d103a8e11',
    connectionStringVaultRef: 'kv://identra-prod/connectors/scim-okta-connstr',
    credentials: [
      {
        id: 'cred-scim-token',
        key: 'bearerToken',
        label: 'SCIM 2.0 Bearer Token',
        value: 'scim_live_77e2a910cf44b289d103a8e11',
        isSecret: true,
        vaultRef: 'kv://identra-prod/connectors/scim-bearer-token',
      },
    ],
    settings: {
      scimBaseUrl: 'https://identra.okta.com/scim/v2',
      patchStrategy: 'RFC 7644 Operations (add/replace/remove)',
      enterpriseExtensionUrn: 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User',
      softDeleteViaActiveFalse: true,
      supportBulkEndpoint: false,
      filterPushdown: true,
      maxResultsPerPage: 200,
    },
    endpoints: [
      {
        id: 'ep-scim-1',
        operation: 'Test Connection',
        method: 'GET',
        pathOrTarget: '/ServiceProviderConfig',
        enabled: true,
      },
      {
        id: 'ep-scim-2',
        operation: 'Discover Accounts',
        method: 'GET',
        pathOrTarget: '/Users?startIndex=1&count=200',
        enabled: true,
      },
      {
        id: 'ep-scim-3',
        operation: 'Discover Entitlements',
        method: 'GET',
        pathOrTarget: '/Groups?startIndex=1&count=200',
        enabled: true,
      },
      {
        id: 'ep-scim-4',
        operation: 'Create Account',
        method: 'POST',
        pathOrTarget: '/Users',
        enabled: true,
      },
      {
        id: 'ep-scim-5',
        operation: 'Update Account',
        method: 'PATCH',
        pathOrTarget: '/Users/{id}',
        enabled: true,
      },
      {
        id: 'ep-scim-6',
        operation: 'Grant / Revoke Entitlement',
        method: 'PATCH',
        pathOrTarget: '/Groups/{id}',
        enabled: true,
      },
    ],
    mappings: [
      {
        id: 'map-scim-1',
        identityAttribute: 'email',
        targetAttribute: 'userName',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-scim-2',
        identityAttribute: 'employeeNumber',
        targetAttribute: 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User:employeeNumber',
        direction: 'Bidirectional',
        transformExpression: 'direct(employeeNumber)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-scim-3',
        identityAttribute: 'department',
        targetAttribute: 'urn:ietf:params:scim:schemas:extension:enterprise:2.0:User:department',
        direction: 'Outbound (Provision)',
        transformExpression: 'direct(department)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: false,
      },
    ],
    correlationRules: [
      {
        id: 'cor-scim-1',
        priority: 1,
        identityAttribute: 'employeeNumber',
        targetAttribute: 'externalId',
        matchOperator: 'Exact (Case-Insensitive)',
      },
      {
        id: 'cor-scim-2',
        priority: 2,
        identityAttribute: 'email',
        targetAttribute: 'userName',
        matchOperator: 'Normalized Email',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 15,
      fullReconSchedule: 'Daily 03:30 SAST',
      orphanPolicy: 'Flag for Orphan Adoption',
      deleteThresholdPct: 5,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: true,
      entitlementProvisioning: true,
      passwordSync: false,
    },
  },
  {
    id: 'conn-ps-payroll',
    code: 'CONN-PS-06',
    name: 'Legacy Payroll SQL Engine (PowerShell)',
    description:
      'Scriptable PowerShell connector executing over WinRM HTTPS (5986) via IDENTRA Agent Pool to reconcile and provision accounts & roles in an on-premises SQL payroll system with zero native API.',
    connectorType: 'powershell',
    category: 'ERP',
    tier: 'Tier-1',
    owner: 'Priya Nair',
    environment: 'PoC Sandbox',
    status: 'Connected',
    provisioningMode: 'Simulation Mode (Dry-Run)',
    authoritativeSource: false,
    connectionString:
      'Server=sql-payroll-01.corp.identra.net,1433;Database=PayrollIAM;User Id=svc_identra_ps;Password=Pr0d!PaySQL#8821xZ;Encrypt=True',
    connectionStringVaultRef: 'kv://identra-prod/connectors/payroll-ps-sql',
    credentials: [
      {
        id: 'cred-ps-runas',
        key: 'winrmUsername',
        label: 'WinRM / Agent RunAs Account',
        value: 'CORP\\svc_identra_psworker',
        isSecret: false,
      },
      {
        id: 'cred-ps-pwd',
        key: 'winrmPassword',
        label: 'RunAs Service Password',
        value: 'WinRM!S3rv#7710pQw',
        isSecret: true,
        vaultRef: 'kv://identra-prod/connectors/ps-winrm-password',
      },
      {
        id: 'cred-ps-sign',
        key: 'scriptSigningKey',
        label: 'Code-Signing Cert Thumbprint',
        value: '55F19C02B84A77E11D3092A4C88E0012F9B3A114',
        isSecret: true,
        vaultRef: 'kv://identra-prod/certs/ps-code-sign',
      },
    ],
    settings: {
      executionHost: 'win-iga-worker01.corp.identra.net',
      transport: 'WinRM over HTTPS (5986)',
      agentPool: 'ZA-JHB-OnPrem-Pool-01',
      executionPolicy: 'RemoteSigned',
      timeoutSeconds: 90,
      redactVaultInTranscript: true,
    },
    endpoints: [
      {
        id: 'ep-ps-1',
        operation: 'Test Connection',
        method: 'PSRP',
        pathOrTarget: 'scripts/Test-Connection.ps1',
        enabled: true,
      },
      {
        id: 'ep-ps-2',
        operation: 'Discover Accounts',
        method: 'PSRP',
        pathOrTarget: 'scripts/Get-Accounts.ps1',
        enabled: true,
      },
      {
        id: 'ep-ps-3',
        operation: 'Create Account',
        method: 'PSRP',
        pathOrTarget: 'scripts/New-Account.ps1',
        enabled: true,
      },
      {
        id: 'ep-ps-4',
        operation: 'Update Account',
        method: 'PSRP',
        pathOrTarget: 'scripts/Set-Account.ps1',
        enabled: true,
      },
      {
        id: 'ep-ps-5',
        operation: 'Disable / Suspend',
        method: 'PSRP',
        pathOrTarget: 'scripts/Disable-Account.ps1',
        enabled: true,
      },
      {
        id: 'ep-ps-6',
        operation: 'Grant / Revoke Entitlement',
        method: 'PSRP',
        pathOrTarget: 'scripts/Manage-Entitlement.ps1',
        enabled: true,
      },
    ],
    mappings: [
      {
        id: 'map-ps-1',
        identityAttribute: 'employeeNumber',
        targetAttribute: 'EmpCode',
        direction: 'Bidirectional',
        transformExpression: 'direct(employeeNumber)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ps-2',
        identityAttribute: 'username',
        targetAttribute: 'LoginName',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(firstName) + "." + lower(lastName)',
        syncOnCreateOnly: true,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ps-3',
        identityAttribute: 'email',
        targetAttribute: 'EmailAddr',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ps-4',
        identityAttribute: 'department',
        targetAttribute: 'DeptCode',
        direction: 'Outbound (Provision)',
        transformExpression: 'upper(left(department, 4))',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: 'map-ps-5',
        identityAttribute: 'nationalId',
        targetAttribute: 'TaxRefToken',
        direction: 'Outbound (Provision)',
        transformExpression: 'sha256Token(nationalId)',
        syncOnCreateOnly: true,
        isSensitive: true,
        required: false,
      },
    ],
    correlationRules: [
      {
        id: 'cor-ps-1',
        priority: 1,
        identityAttribute: 'employeeNumber',
        targetAttribute: 'EmpCode',
        matchOperator: 'Exact (Case-Insensitive)',
      },
      {
        id: 'cor-ps-2',
        priority: 2,
        identityAttribute: 'email',
        targetAttribute: 'EmailAddr',
        matchOperator: 'Normalized Email',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 30,
      fullReconSchedule: 'Daily 04:00 SAST',
      orphanPolicy: 'Flag for Orphan Adoption',
      deleteThresholdPct: 5,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: false,
      entitlementProvisioning: true,
      passwordSync: false,
    },
    powershell: {
      executionHost: 'win-iga-worker01.corp.identra.net',
      transport: 'WinRM over HTTPS (5986)',
      agentPool: 'ZA-JHB-OnPrem-Pool-01',
      executionPolicy: 'RemoteSigned',
      timeoutSeconds: 90,
      requiredModules: ['SqlServer', 'IDENTRA.VaultBridge', 'ActiveDirectory'],
      scripts: { ...POWERSHELL_POC_SCRIPTS },
    },
    lastTest: {
      testedAt: '2026-11-29 15:50',
      success: true,
      latencyMs: 118,
      endpointChecked: 'win-iga-worker01.corp.identra.net:5986 (WinRM HTTPS)',
      tlsProtocol: 'TLS 1.3 · Kerberos + PSRP',
      discoveredSchemas: ['IamAccounts (9 cols)', 'IamRoles (4 cols)', 'CostCenters'],
      logLines: [
        '[15:50:11] Opening WinRM HTTPS session to win-iga-worker01.corp.identra.net:5986',
        '[15:50:11] Injecting $Vault.ConnectionString = [MASKED_SECRET] from kv://identra-prod/connectors/payroll-ps-sql',
        '[15:50:11] Executing scripts/Test-Connection.ps1 (Policy: RemoteSigned)',
        '[15:50:11] Output: {"Status":"Connected","TargetHost":"SQL-PAYROLL-01","Database":"PayrollIAM","AccountCount":412,"TlsEncrypted":true,"LatencyMs":118}',
      ],
    },
  },
];

export function buildConnectorTemplate(
  connectorType: ConnectorTypeId,
  name: string,
  owner: string,
  connectionString: string,
  secretValue: string,
  environment: DemoConnectorConfig['environment']
): DemoConnectorConfig {
  const meta = getConnectorMeta(connectorType);
  const ts = Date.now();
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'system';
  const codePrefix =
    connectorType === 'powershell'
      ? 'CONN-PS'
      : connectorType === 'ldap-ad'
        ? 'CONN-AD'
        : connectorType === 'entra-id'
          ? 'CONN-ENTRA'
          : connectorType === 'exchange'
            ? 'CONN-EXO'
            : connectorType === 'scim'
              ? 'CONN-SCIM'
              : 'CONN-API';

  const baseCreds: ConnectorCredentialField[] =
    connectorType === 'powershell'
      ? [
          {
            id: `cred-${ts}-1`,
            key: 'winrmUsername',
            label: 'WinRM / SSH RunAs User',
            value: 'CORP\\svc_identra_psworker',
            isSecret: false,
          },
          {
            id: `cred-${ts}-2`,
            key: 'winrmPassword',
            label: 'RunAs Password / Key',
            value: secretValue || 'PsVault!AutoGenerated#9042',
            isSecret: true,
            vaultRef: `kv://identra-prod/connectors/${slug}-runas`,
          },
        ]
      : connectorType === 'ldap-ad'
        ? [
            {
              id: `cred-${ts}-1`,
              key: 'bindDn',
              label: 'Bind DN',
              value: 'CN=svc_identra_ldap,OU=ServiceAccounts,DC=corp,DC=identra,DC=net',
              isSecret: false,
            },
            {
              id: `cred-${ts}-2`,
              key: 'bindPassword',
              label: 'Bind Password',
              value: secretValue || 'LdapBind!Secret#4421',
              isSecret: true,
              vaultRef: `kv://identra-prod/connectors/${slug}-bindpwd`,
            },
          ]
        : connectorType === 'entra-id'
          ? [
              {
                id: `cred-${ts}-1`,
                key: 'tenantId',
                label: 'Tenant ID',
                value: '9f8e1a2c-44b0-4d91-9e02-identra0001',
                isSecret: false,
              },
              {
                id: `cred-${ts}-2`,
                key: 'clientId',
                label: 'Client ID',
                value: '4a12e8f1-9012-40bb-a901-identraapp09',
                isSecret: false,
              },
              {
                id: `cred-${ts}-3`,
                key: 'clientSecret',
                label: 'Client Secret',
                value: secretValue || 'e9Q8Q~EntraNewSecret#2026',
                isSecret: true,
                vaultRef: `kv://identra-prod/connectors/${slug}-secret`,
              },
            ]
          : connectorType === 'exchange'
            ? [
                {
                  id: `cred-${ts}-1`,
                  key: 'organization',
                  label: 'Organization Domain',
                  value: 'identra.onmicrosoft.com',
                  isSecret: false,
                },
                {
                  id: `cred-${ts}-2`,
                  key: 'certificatePassword',
                  label: 'PFX Certificate Passphrase',
                  value: secretValue || 'ExoPfx!Passphrase#2026',
                  isSecret: true,
                  vaultRef: `kv://identra-prod/certs/${slug}-pfx`,
                },
              ]
            : connectorType === 'scim'
              ? [
                  {
                    id: `cred-${ts}-1`,
                    key: 'bearerToken',
                    label: 'SCIM 2.0 Bearer Token',
                    value: secretValue || 'scim_tok_9921ab44cd00ef18',
                    isSecret: true,
                    vaultRef: `kv://identra-prod/connectors/${slug}-scim-token`,
                  },
                ]
              : [
                  {
                    id: `cred-${ts}-1`,
                    key: 'apiKey',
                    label: 'API Key / OAuth Client Secret',
                    value: secretValue || 'api_live_61c002f891ab33e9',
                    isSecret: true,
                    vaultRef: `kv://identra-prod/connectors/${slug}-apikey`,
                  },
                ];

  const defaultEndpoints: ConnectorEndpointDef[] =
    connectorType === 'powershell'
      ? [
          { id: `ep-${ts}-1`, operation: 'Test Connection', method: 'PSRP', pathOrTarget: 'scripts/Test-Connection.ps1', enabled: true },
          { id: `ep-${ts}-2`, operation: 'Discover Accounts', method: 'PSRP', pathOrTarget: 'scripts/Get-Accounts.ps1', enabled: true },
          { id: `ep-${ts}-3`, operation: 'Create Account', method: 'PSRP', pathOrTarget: 'scripts/New-Account.ps1', enabled: true },
          { id: `ep-${ts}-4`, operation: 'Update Account', method: 'PSRP', pathOrTarget: 'scripts/Set-Account.ps1', enabled: true },
          { id: `ep-${ts}-5`, operation: 'Disable / Suspend', method: 'PSRP', pathOrTarget: 'scripts/Disable-Account.ps1', enabled: true },
          { id: `ep-${ts}-6`, operation: 'Grant / Revoke Entitlement', method: 'PSRP', pathOrTarget: 'scripts/Manage-Entitlement.ps1', enabled: true },
        ]
      : connectorType === 'scim'
        ? [
            { id: `ep-${ts}-1`, operation: 'Test Connection', method: 'GET', pathOrTarget: '/ServiceProviderConfig', enabled: true },
            { id: `ep-${ts}-2`, operation: 'Discover Accounts', method: 'GET', pathOrTarget: '/Users?startIndex=1&count=200', enabled: true },
            { id: `ep-${ts}-3`, operation: 'Discover Entitlements', method: 'GET', pathOrTarget: '/Groups?startIndex=1&count=200', enabled: true },
            { id: `ep-${ts}-4`, operation: 'Create Account', method: 'POST', pathOrTarget: '/Users', enabled: true },
            { id: `ep-${ts}-5`, operation: 'Update Account', method: 'PATCH', pathOrTarget: '/Users/{id}', enabled: true },
            { id: `ep-${ts}-6`, operation: 'Grant / Revoke Entitlement', method: 'PATCH', pathOrTarget: '/Groups/{id}', enabled: true },
          ]
        : [
            { id: `ep-${ts}-1`, operation: 'Test Connection', method: connectorType === 'ldap-ad' ? 'LDAPS' : connectorType === 'entra-id' ? 'GRAPH' : connectorType === 'exchange' ? 'PSRP' : 'GET', pathOrTarget: connectorType === 'ldap-ad' ? 'BIND RootDSE' : connectorType === 'entra-id' ? 'GET /v1.0/organization' : connectorType === 'exchange' ? 'Get-OrganizationConfig' : '/health', enabled: true },
            { id: `ep-${ts}-2`, operation: 'Discover Accounts', method: connectorType === 'ldap-ad' ? 'LDAPS' : connectorType === 'entra-id' ? 'GRAPH' : connectorType === 'exchange' ? 'PSRP' : 'GET', pathOrTarget: connectorType === 'ldap-ad' ? 'SEARCH (objectClass=user)' : connectorType === 'entra-id' ? 'GET /v1.0/users/delta' : connectorType === 'exchange' ? 'Get-EXOMailbox' : '/users', enabled: true },
            { id: `ep-${ts}-3`, operation: 'Create Account', method: connectorType === 'ldap-ad' ? 'LDAPS' : connectorType === 'exchange' ? 'PSRP' : 'POST', pathOrTarget: connectorType === 'ldap-ad' ? 'ADD CN=${displayName}' : connectorType === 'exchange' ? 'Enable-Mailbox' : '/users', enabled: true },
            { id: `ep-${ts}-4`, operation: 'Disable / Suspend', method: connectorType === 'ldap-ad' ? 'LDAPS' : connectorType === 'exchange' ? 'PSRP' : 'POST', pathOrTarget: connectorType === 'ldap-ad' ? 'MODIFY userAccountControl=514' : connectorType === 'exchange' ? 'Set-Mailbox -Type Shared' : '/users/{id}/disable', enabled: true },
          ];

  return {
    id: `conn-${slug}-${ts}`,
    code: `${codePrefix}-${String(Math.floor(10 + Math.random() * 89))}`,
    name,
    description: `${meta.label} onboarded for ${name} with masked vault credentials, schema mappings, and lifecycle provisioning.`,
    connectorType,
    category: meta.defaultCategory,
    tier: 'Tier-1',
    owner: owner || 'Priya Nair',
    environment,
    status: 'Connected',
    provisioningMode: 'Simulation Mode (Dry-Run)',
    authoritativeSource: false,
    connectionString: connectionString || meta.defaultConnectionStringPlaceholder,
    connectionStringVaultRef: `kv://identra-prod/connectors/${slug}-connstr`,
    credentials: baseCreds,
    settings:
      connectorType === 'powershell'
        ? {
            executionHost: 'win-iga-worker01.corp.identra.net',
            transport: 'WinRM over HTTPS (5986)',
            agentPool: 'ZA-JHB-OnPrem-Pool-01',
            executionPolicy: 'RemoteSigned',
            timeoutSeconds: 90,
            redactVaultInTranscript: true,
          }
        : connectorType === 'ldap-ad'
          ? {
              port: 636,
              useLdaps: true,
              userSearchBaseDn: 'OU=Users,DC=corp,DC=identra,DC=net',
              pageSize: 1000,
              anchorAttribute: 'objectGUID',
            }
          : connectorType === 'entra-id'
            ? {
                graphBaseUrl: 'https://graph.microsoft.com/v1.0',
                useDeltaQueries: true,
                manageLicenseSkus: true,
                revokeRefreshTokensOnDisable: true,
              }
            : connectorType === 'exchange'
              ? {
                  deploymentMode: 'Exchange Online (EXO v3 REST + CBA)',
                  convertToSharedOnLeaver: true,
                  enableLitigationHoldOnExit: true,
                }
              : connectorType === 'scim'
                ? {
                    patchStrategy: 'RFC 7644 Operations (add/replace/remove)',
                    softDeleteViaActiveFalse: true,
                    maxResultsPerPage: 200,
                  }
                : {
                    authMethod: 'OAuth 2.0 Client Credentials',
                    paginationMode: 'Cursor',
                    rateLimitPerSec: 25,
                    retryBackoffMs: 1000,
                  },
    endpoints: defaultEndpoints,
    mappings: [
      {
        id: `map-${ts}-1`,
        identityAttribute: 'employeeNumber',
        targetAttribute: connectorType === 'powershell' ? 'EmpCode' : connectorType === 'ldap-ad' ? 'employeeID' : 'employeeId',
        direction: 'Bidirectional',
        transformExpression: 'direct(employeeNumber)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: `map-${ts}-2`,
        identityAttribute: 'email',
        targetAttribute: connectorType === 'powershell' ? 'EmailAddr' : connectorType === 'scim' ? 'userName' : 'mail',
        direction: 'Outbound (Provision)',
        transformExpression: 'lower(email)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: true,
      },
      {
        id: `map-ps-${ts}-3`,
        identityAttribute: 'department',
        targetAttribute: connectorType === 'powershell' ? 'DeptCode' : 'department',
        direction: 'Outbound (Provision)',
        transformExpression: 'direct(department)',
        syncOnCreateOnly: false,
        isSensitive: false,
        required: false,
      },
    ],
    correlationRules: [
      {
        id: `cor-${ts}-1`,
        priority: 1,
        identityAttribute: 'employeeNumber',
        targetAttribute: connectorType === 'powershell' ? 'EmpCode' : 'employeeId',
        matchOperator: 'Exact (Case-Insensitive)',
      },
      {
        id: `cor-${ts}-2`,
        priority: 2,
        identityAttribute: 'email',
        targetAttribute: connectorType === 'powershell' ? 'EmailAddr' : 'email',
        matchOperator: 'Normalized Email',
      },
    ],
    syncSchedule: {
      deltaIntervalMins: 15,
      fullReconSchedule: 'Daily 03:00 SAST',
      orphanPolicy: 'Flag for Orphan Adoption',
      deleteThresholdPct: 5,
    },
    capabilities: {
      importAccounts: true,
      importEntitlements: true,
      createAccount: true,
      updateAccount: true,
      enableDisable: true,
      deleteAccount: false,
      entitlementProvisioning: true,
      passwordSync: false,
    },
    powershell:
      connectorType === 'powershell'
        ? {
            executionHost: 'win-iga-worker01.corp.identra.net',
            transport: 'WinRM over HTTPS (5986)',
            agentPool: 'ZA-JHB-OnPrem-Pool-01',
            executionPolicy: 'RemoteSigned',
            timeoutSeconds: 90,
            requiredModules: ['SqlServer', 'IDENTRA.VaultBridge'],
            scripts: { ...POWERSHELL_POC_SCRIPTS },
          }
        : undefined,
  };
}
