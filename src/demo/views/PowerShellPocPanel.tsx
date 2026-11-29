import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Code2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Play,
  Rocket,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react';
import {
  POWERSHELL_POC_SCRIPTS,
  maskConnectionString,
  maskSecretValue,
  redactSecretsInText,
  type ConnectorAttributeMapping,
  type DemoConnectorConfig,
  type PowerShellOperationKey,
} from '@/data/connectorCatalogData';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

const SCRIPT_TABS: { key: PowerShellOperationKey; filename: string; label: string }[] = [
  { key: 'test', filename: 'Test-Connection.ps1', label: 'Test Connection' },
  { key: 'import', filename: 'Get-Accounts.ps1', label: 'Import / Discover' },
  { key: 'create', filename: 'New-Account.ps1', label: 'Create Account' },
  { key: 'update', filename: 'Set-Account.ps1', label: 'Update Account' },
  { key: 'disable', filename: 'Disable-Account.ps1', label: 'Disable Account' },
  { key: 'entitlement', filename: 'Manage-Entitlement.ps1', label: 'Grant / Revoke Role' },
];

const DISCOVERED_SAMPLE_ACCOUNTS = [
  {
    UserId: 'PAY-10042',
    LoginName: 'priya.nair',
    EmpCode: 'EMP-10042',
    FullName: 'Priya Nair',
    EmailAddr: 'priya.nair@identra.io',
    DeptCode: 'ENG',
    IsActive: true,
    AssignedRoles: ['PAYROLL_APPROVER', 'COST_CENTER_VIEW'],
  },
  {
    UserId: 'PAY-10088',
    LoginName: 'elena.vance',
    EmpCode: 'EMP-10088',
    FullName: 'Elena Vance',
    EmailAddr: 'elena.vance@identra.io',
    DeptCode: 'FIN',
    IsActive: true,
    AssignedRoles: ['PAYROLL_ADMIN', 'GL_RECONCILER'],
  },
  {
    UserId: 'PAY-10119',
    LoginName: 'marcus.bell',
    EmpCode: 'EMP-10119',
    FullName: 'Marcus Bell',
    EmailAddr: 'marcus.bell@identra.io',
    DeptCode: 'SEC',
    IsActive: true,
    AssignedRoles: ['PAYROLL_AUDIT_READ'],
  },
  {
    UserId: 'PAY-99401',
    LoginName: 'legacy_batch_01',
    EmpCode: null,
    FullName: 'Legacy Payroll Batch Runner',
    EmailAddr: null,
    DeptCode: 'OPS',
    IsActive: true,
    AssignedRoles: ['PAYROLL_BATCH_EXEC'],
  },
];

const DISCOVERED_SCHEMA_FIELDS = [
  { name: 'UserId', type: 'String (Primary Key)', sample: 'PAY-10042' },
  { name: 'LoginName', type: 'String (Unique)', sample: 'priya.nair' },
  { name: 'EmpCode', type: 'String (Correlation Key)', sample: 'EMP-10042' },
  { name: 'FullName', type: 'String', sample: 'Priya Nair' },
  { name: 'EmailAddr', type: 'Email', sample: 'priya.nair@identra.io' },
  { name: 'DeptCode', type: 'String', sample: 'ENG' },
  { name: 'CostCenter', type: 'String', sample: 'CC-4100' },
  { name: 'IsActive', type: 'Boolean', sample: 'true' },
  { name: 'AssignedRoles', type: 'String[] (Entitlements)', sample: 'PAYROLL_APPROVER' },
];

export function PowerShellPocPanel({
  onPublished,
}: {
  onPublished?: (connectorId: string) => void;
}) {
  const people = useDemoStore((s) => s.people);
  const addConfiguredConnector = useDemoStore((s) => s.addConfiguredConnector);
  const logSecretRevealAudit = useDemoStore((s) => s.logSecretRevealAudit);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [systemName, setSystemName] = useState('Core Payroll & Billing ERP (PowerShell)');
  const [owner, setOwner] = useState('Priya Nair');
  const [executionHost, setExecutionHost] = useState('win-iga-worker01.corp.identra.net');
  const [transport, setTransport] = useState<
    'WinRM over HTTPS (5986)' | 'SSH (OpenSSH 22)' | 'Local IDENTRA Agent Worker'
  >('WinRM over HTTPS (5986)');
  const [executionPolicy, setExecutionPolicy] = useState<
    'RemoteSigned' | 'AllSigned' | 'Bypass (Sandboxed)'
  >('RemoteSigned');
  const [agentPool, setAgentPool] = useState('ZA-JHB-OnPrem-Pool-01');
  const [connectionString, setConnectionString] = useState(
    'Server=sql-payroll-02.corp.identra.net,1433;Database=CorePayrollIAM;User Id=svc_identra_ps;Password=ZaPr0d!Pay#9920kL;Encrypt=True'
  );
  const [runAsUser, setRunAsUser] = useState('CORP\\svc_identra_psworker');
  const [runAsPassword, setRunAsPassword] = useState('WinRM!Vault#8812xQ');
  const [revealConnStr, setRevealConnStr] = useState(false);
  const [revealRunAsPwd, setRevealRunAsPwd] = useState(false);

  const [activeScriptKey, setActiveScriptKey] = useState<PowerShellOperationKey>('test');
  const [scripts, setScripts] = useState<Record<PowerShellOperationKey, string>>({
    ...POWERSHELL_POC_SCRIPTS,
  });

  const [discoveryRan, setDiscoveryRan] = useState(false);
  const [discoveryLog, setDiscoveryLog] = useState<string[]>([]);

  const [mappings, setMappings] = useState<ConnectorAttributeMapping[]>([
    {
      id: 'poc-m1',
      identityAttribute: 'employeeNumber',
      targetAttribute: 'EmpCode',
      direction: 'Bidirectional',
      transformExpression: 'direct(employeeNumber)',
      syncOnCreateOnly: false,
      isSensitive: false,
      required: true,
    },
    {
      id: 'poc-m2',
      identityAttribute: 'username',
      targetAttribute: 'LoginName',
      direction: 'Outbound (Provision)',
      transformExpression: 'lower(firstName) + "." + lower(lastName)',
      syncOnCreateOnly: true,
      isSensitive: false,
      required: true,
    },
    {
      id: 'poc-m3',
      identityAttribute: 'email',
      targetAttribute: 'EmailAddr',
      direction: 'Outbound (Provision)',
      transformExpression: 'lower(email)',
      syncOnCreateOnly: false,
      isSensitive: false,
      required: true,
    },
    {
      id: 'poc-m4',
      identityAttribute: 'department',
      targetAttribute: 'DeptCode',
      direction: 'Outbound (Provision)',
      transformExpression: 'upper(left(department, 4))',
      syncOnCreateOnly: false,
      isSensitive: false,
      required: true,
    },
    {
      id: 'poc-m5',
      identityAttribute: 'nationalId',
      targetAttribute: 'TaxIdentityHash',
      direction: 'Outbound (Provision)',
      transformExpression: 'sha256(nationalId)',
      syncOnCreateOnly: true,
      isSensitive: true,
      required: false,
    },
  ]);

  const [selectedPersonId, setSelectedPersonId] = useState<string>(people[0]?.id ?? '');
  const [simOperation, setSimOperation] = useState<'create' | 'disable'>('create');
  const [simOutput, setSimOutput] = useState<string[] | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);

  const selectedPerson = useMemo(
    () => people.find((p) => p.id === selectedPersonId) ?? people[0],
    [people, selectedPersonId]
  );

  const toggleRevealConnStr = () => {
    const next = !revealConnStr;
    setRevealConnStr(next);
    if (next) {
      logSecretRevealAudit(systemName, 'PowerShell PoC Connection String');
    }
  };

  const toggleRevealRunAs = () => {
    const next = !revealRunAsPwd;
    setRevealRunAsPwd(next);
    if (next) {
      logSecretRevealAudit(systemName, 'PowerShell PoC WinRM RunAs Password');
    }
  };

  const runLiveDiscovery = () => {
    const stamp = new Date().toTimeString().slice(0, 8);
    const rawLines = [
      `[${stamp}] [AGENT:${agentPool}] Opening ${transport} session to ${executionHost}`,
      `[${stamp}] [VAULT] Resolved kv://identra-prod/poc/connstr -> $Vault.ConnectionString=${connectionString}`,
      `[${stamp}] [VAULT] Resolved kv://identra-prod/poc/runas -> RunAs=${runAsUser} Password=${runAsPassword}`,
      `[${stamp}] [PSRP] Executing Test-Connection.ps1 (ExecutionPolicy=${executionPolicy})...`,
      `[${stamp}] [STDOUT] {"Status":"Connected","TargetHost":"SQL-PAYROLL-02","Database":"CorePayrollIAM","AccountCount":412,"TlsEncrypted":true,"LatencyMs":109}`,
      `[${stamp}] [PSRP] Executing Get-Accounts.ps1 -SampleLimit 4 for Schema Discovery...`,
      `[${stamp}] [SCHEMA] Auto-detected 9 target attributes (UserId, LoginName, EmpCode, FullName, EmailAddr, DeptCode, CostCenter, IsActive, AssignedRoles)`,
      `[${stamp}] [CORRELATE] 3/4 sample accounts matched IDENTRA identities via EmpCode; 1 account (legacy_batch_01) flagged for Orphaned Account Adoption.`,
    ];
    const sanitized = rawLines.map((line) =>
      redactSecretsInText(line, [connectionString, runAsPassword])
    );
    setDiscoveryLog(sanitized);
    setDiscoveryRan(true);
  };

  const runProvisioningSimulation = () => {
    if (!selectedPerson) return;
    const stamp = new Date().toTimeString().slice(0, 8);
    const username = selectedPerson.email.split('@')[0];
    const rawLines =
      simOperation === 'create'
        ? [
            `[${stamp}] [SIMULATION MODE] Dry-running New-Account.ps1 on ${executionHost}`,
            `[${stamp}] [VAULT] $Vault.ConnectionString=${connectionString} (redacted before stdout)`,
            `[${stamp}] [PARAMS] Identity = { employeeNumber: "${selectedPerson.employeeNumber}", username: "${username}", displayName: "${selectedPerson.name}", email: "${selectedPerson.email}", department: "${selectedPerson.department}" }`,
            `[${stamp}] [PSRP] EXEC dbo.sp_Identra_CreateAccount @LoginName='${username}', @EmpCode='${selectedPerson.employeeNumber}', @DeptCode='${selectedPerson.department.slice(0, 4).toUpperCase()}'`,
            `[${stamp}] [STDOUT] {"Operation":"Create","AccountId":"PAY-${selectedPerson.employeeNumber}","LoginName":"${username}","AssignedRoles":["PAYROLL_VIEWER"],"Result":"Success (Dry-Run)"}`,
          ]
        : [
            `[${stamp}] [SIMULATION MODE] Dry-running Disable-Account.ps1 on ${executionHost}`,
            `[${stamp}] [VAULT] $Vault.ConnectionString=${connectionString} (redacted before stdout)`,
            `[${stamp}] [PARAMS] AccountId="PAY-${selectedPerson.employeeNumber}", Reason="IDENTRA Leaver Offboarding"`,
            `[${stamp}] [PSRP] EXEC dbo.sp_Identra_DisableAndRevokeSessions @AccountId='PAY-${selectedPerson.employeeNumber}'`,
            `[${stamp}] [STDOUT] {"Operation":"Disable","AccountId":"PAY-${selectedPerson.employeeNumber}","SessionsRevoked":true,"Result":"Disabled (Dry-Run)"}`,
          ];

    setSimOutput(
      rawLines.map((l) => redactSecretsInText(l, [connectionString, runAsPassword]))
    );
  };

  const handlePublishSystem = () => {
    const ts = Date.now();
    const id = `conn-ps-poc-${ts}`;
    const slug = systemName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const newConnector: DemoConnectorConfig = {
      id,
      code: `CONN-PS-${String(Math.floor(20 + Math.random() * 79))}`,
      name: systemName.trim() || 'Custom PowerShell System',
      description: `Onboarded via IDENTRA PowerShell Connector PoC executing on ${executionHost} (${transport}) with masked vault credentials and 6 lifecycle script hooks.`,
      connectorType: 'powershell',
      category: 'ERP',
      tier: 'Tier-1',
      owner: owner.trim() || 'Priya Nair',
      environment: 'PoC Sandbox',
      status: 'Connected',
      provisioningMode: 'Simulation Mode (Dry-Run)',
      authoritativeSource: false,
      connectionString,
      connectionStringVaultRef: `kv://identra-prod/connectors/${slug}-connstr`,
      credentials: [
        {
          id: `cred-${ts}-1`,
          key: 'winrmUsername',
          label: 'WinRM / Agent RunAs Account',
          value: runAsUser,
          isSecret: false,
        },
        {
          id: `cred-${ts}-2`,
          key: 'winrmPassword',
          label: 'RunAs Service Password',
          value: runAsPassword,
          isSecret: true,
          vaultRef: `kv://identra-prod/connectors/${slug}-runas`,
        },
      ],
      settings: {
        executionHost,
        transport,
        agentPool,
        executionPolicy,
        timeoutSeconds: 90,
        redactVaultInTranscript: true,
      },
      endpoints: [
        { id: `ep-${ts}-1`, operation: 'Test Connection', method: 'PSRP', pathOrTarget: 'scripts/Test-Connection.ps1', enabled: true },
        { id: `ep-${ts}-2`, operation: 'Discover Accounts', method: 'PSRP', pathOrTarget: 'scripts/Get-Accounts.ps1', enabled: true },
        { id: `ep-${ts}-3`, operation: 'Create Account', method: 'PSRP', pathOrTarget: 'scripts/New-Account.ps1', enabled: true },
        { id: `ep-${ts}-4`, operation: 'Update Account', method: 'PSRP', pathOrTarget: 'scripts/Set-Account.ps1', enabled: true },
        { id: `ep-${ts}-5`, operation: 'Disable / Suspend', method: 'PSRP', pathOrTarget: 'scripts/Disable-Account.ps1', enabled: true },
        { id: `ep-${ts}-6`, operation: 'Grant / Revoke Entitlement', method: 'PSRP', pathOrTarget: 'scripts/Manage-Entitlement.ps1', enabled: true },
      ],
      mappings,
      correlationRules: [
        {
          id: `cor-${ts}-1`,
          priority: 1,
          identityAttribute: 'employeeNumber',
          targetAttribute: 'EmpCode',
          matchOperator: 'Exact (Case-Insensitive)',
        },
        {
          id: `cor-${ts}-2`,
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
        executionHost,
        transport,
        agentPool,
        executionPolicy,
        timeoutSeconds: 90,
        requiredModules: ['SqlServer', 'IDENTRA.VaultBridge'],
        scripts: { ...scripts },
      },
      lastTest: discoveryRan
        ? {
            testedAt: `${new Date().toISOString().slice(0, 10)} ${new Date().toTimeString().slice(0, 5)}`,
            success: true,
            latencyMs: 109,
            endpointChecked: `${executionHost} (${transport})`,
            tlsProtocol: 'TLS 1.3 · Kerberos + PSRP',
            discoveredSchemas: ['IamAccounts (9 cols)', 'IamRoles (4 cols)'],
            logLines: discoveryLog,
          }
        : undefined,
    };

    addConfiguredConnector(newConnector);
    setPublishedId(id);
    onPublished?.(id);
  };

  const STEPS = [
    { id: 1 as const, label: '1. Host & Masked Vault', icon: Lock },
    { id: 2 as const, label: '2. PowerShell Scripts', icon: Code2 },
    { id: 3 as const, label: '3. Test & Discover Schema', icon: Terminal },
    { id: 4 as const, label: '4. Attribute Mappings', icon: KeyRound },
    { id: 5 as const, label: '5. Dry-Run & Publish', icon: Rocket },
  ];

  return (
    <div className="space-y-5">
      {/* Banner */}
      <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0C4A6E] p-5 text-white shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-sky-300 uppercase">
              <Terminal className="h-3 w-3" />
              <span>Interactive Proof of Concept · PowerShell Connector</span>
            </div>
            <h2 className="mt-2 font-display text-xl font-extrabold">
              Onboard Any Legacy or Custom System via PowerShell
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              Walk through how IDENTRA connects to systems without native REST/SCIM APIs: credentials &amp; connection strings stay strictly masked in the Vault (<code className="text-sky-300">$Vault</code>), PowerShell lifecycle hooks return JSON payloads for automatic schema discovery, and provisioning can be dry-run against a live identity before publishing.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 font-mono text-[11px]">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <div>
              <div className="font-semibold text-white">Zero Clear-Text Secrets</div>
              <div className="text-[10px] text-slate-300">Auto-redacted in logs &amp; UI</div>
            </div>
          </div>
        </div>

        {/* 5-Step Progress Strip */}
        <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-5">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-[11px] font-semibold transition-all',
                  active
                    ? 'border-sky-400 bg-sky-500/25 text-white'
                    : completed
                      ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                      : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
                )}
              >
                {completed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : (
                  <Icon className={cn('h-3.5 w-3.5 shrink-0', active ? 'text-sky-300' : 'text-slate-400')} />
                )}
                <span className="truncate">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* STEP 1: HOST & MASKED CREDENTIALS */}
      {step === 1 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Step 1 — Execution Host, Transport &amp; Masked Vault Credentials
              </h3>
              <p className="text-xs text-slate-500">
                Configure the on-prem IDENTRA PowerShell worker pool and target connection string. All secrets are encrypted into the Vault and masked by default.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  System / Application Name
                </label>
                <input
                  type="text"
                  value={systemName}
                  onChange={(e) => setSystemName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  System Owner
                </label>
                <input
                  type="text"
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  PowerShell Execution Host
                </label>
                <input
                  type="text"
                  value={executionHost}
                  onChange={(e) => setExecutionHost(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  Remote Transport Protocol
                </label>
                <select
                  value={transport}
                  onChange={(e) =>
                    setTransport(
                      e.target.value as
                        | 'WinRM over HTTPS (5986)'
                        | 'SSH (OpenSSH 22)'
                        | 'Local IDENTRA Agent Worker'
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-medium text-[#0F172A]"
                >
                  <option value="WinRM over HTTPS (5986)">WinRM over HTTPS (5986)</option>
                  <option value="SSH (OpenSSH 22)">SSH (OpenSSH 22)</option>
                  <option value="Local IDENTRA Agent Worker">Local IDENTRA Agent Worker</option>
                </select>
              </div>
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  Agent Worker Pool
                </label>
                <input
                  type="text"
                  value={agentPool}
                  onChange={(e) => setAgentPool(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  PowerShell Execution Policy
                </label>
                <select
                  value={executionPolicy}
                  onChange={(e) =>
                    setExecutionPolicy(
                      e.target.value as 'RemoteSigned' | 'AllSigned' | 'Bypass (Sandboxed)'
                    )
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
                >
                  <option value="RemoteSigned">RemoteSigned (Recommended)</option>
                  <option value="AllSigned">AllSigned (Strict PKI)</option>
                  <option value="Bypass (Sandboxed)">Bypass (Sandboxed Worker)</option>
                </select>
              </div>
            </div>

            {/* Strictly Masked Connection String */}
            <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-900 uppercase">
                  <Lock className="h-3 w-3 text-amber-600" />
                  <span>Target Connection String (Masked · Injected as $Vault.ConnectionString)</span>
                </label>
                <button
                  type="button"
                  onClick={toggleRevealConnStr}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-50"
                >
                  {revealConnStr ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  <span>{revealConnStr ? 'Re-Mask' : 'Reveal (Audit Logged)'}</span>
                </button>
              </div>
              <input
                type={revealConnStr ? 'text' : 'password'}
                value={connectionString}
                onChange={(e) => setConnectionString(e.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
              />
              <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-slate-500">
                <span>Stored Preview: {maskConnectionString(connectionString)}</span>
                <span className="text-emerald-700">Vault Ref: kv://identra-prod/poc/connstr</span>
              </div>
            </div>

            {/* RunAs Credentials */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  WinRM / Agent RunAs Service Account
                </label>
                <input
                  type="text"
                  value={runAsUser}
                  onChange={(e) => setRunAsUser(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1 font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    <Lock className="h-3 w-3 text-amber-600" />
                    <span>RunAs Password (Masked)</span>
                  </label>
                  <button
                    type="button"
                    onClick={toggleRevealRunAs}
                    className="cursor-pointer font-mono text-[10px] font-semibold text-[#0284C7] hover:underline"
                  >
                    {revealRunAsPwd ? 'Mask' : 'Reveal'}
                  </button>
                </div>
                <input
                  type={revealRunAsPwd ? 'text' : 'password'}
                  value={runAsPassword}
                  onChange={(e) => setRunAsPassword(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
                />
                <div className="mt-1 font-mono text-[10px] text-slate-400">
                  Masked: {maskSecretValue(runAsPassword)}
                </div>
              </div>
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
              >
                <span>Next: Review PowerShell Lifecycle Scripts</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Architecture Sidebar */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
            <div className="flex items-center gap-2 font-heading text-xs font-bold text-[#0F172A]">
              <Server className="h-4 w-4 text-[#0EA5E9]" />
              <span>How IDENTRA Executes PowerShell Safely</span>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-600">
              <li className="rounded-xl bg-[#F8FAFC] p-3">
                <div className="font-semibold text-[#0F172A]">1. Outbound Agent Pull (No Firewall Holes)</div>
                <p className="mt-0.5 text-[11px]">
                  The on-prem worker in <code className="font-mono text-[#0284C7]">{agentPool}</code> polls IDENTRA over TLS 1.3 and runs scripts locally over WinRM/SSH.
                </p>
              </li>
              <li className="rounded-xl bg-[#F8FAFC] p-3">
                <div className="font-semibold text-[#0F172A]">2. Ephemeral $Vault Secret Injection</div>
                <p className="mt-0.5 text-[11px]">
                  Connection strings &amp; passwords are injected only in memory as <code className="font-mono">$Vault</code> and automatically redacted from stdout/stderr transcripts.
                </p>
              </li>
              <li className="rounded-xl bg-[#F8FAFC] p-3">
                <div className="font-semibold text-[#0F172A]">3. Standard JSON Contract</div>
                <p className="mt-0.5 text-[11px]">
                  Any script emitting <code className="font-mono">ConvertTo-Json</code> automatically populates IDENTRA&apos;s schema discovery, correlation, and provisioning engine.
                </p>
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* STEP 2: EDITABLE POWERSHELL LIFECYCLE SCRIPTS */}
      {step === 2 && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Step 2 — PowerShell Lifecycle Script Hooks
              </h3>
              <p className="text-xs text-slate-500">
                Inspect or customize the 6 PowerShell lifecycle scripts. Notice that credentials are never hardcoded—every script consumes <code className="font-mono text-[#0284C7]">$Vault.ConnectionString</code>.
              </p>
            </div>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 font-mono text-[10px] font-semibold text-emerald-700">
              6 Lifecycle Hooks Configured
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SCRIPT_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveScriptKey(t.key)}
                className={cn(
                  'cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all',
                  activeScriptKey === t.key
                    ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                )}
              >
                <span className="font-mono text-[11px]">{t.filename}</span>
              </button>
            ))}
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120]">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2 font-mono text-[11px] text-slate-400">
              <span>
                scripts/{SCRIPT_TABS.find((t) => t.key === activeScriptKey)?.filename}
              </span>
              <span className="text-emerald-400">Runtime: PowerShell 7.4 · $Vault Masked</span>
            </div>
            <textarea
              value={scripts[activeScriptKey]}
              onChange={(e) =>
                setScripts((prev) => ({ ...prev, [activeScriptKey]: e.target.value }))
              }
              rows={15}
              spellCheck={false}
              className="w-full resize-y bg-[#0B1120] p-4 font-mono text-xs leading-relaxed text-sky-100 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                setStep(3);
                if (!discoveryRan) runLiveDiscovery();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Next: Run Test &amp; Discover Schema</span>
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: LIVE DRY-RUN DISCOVERY & SCHEMA DETECTION */}
      {step === 3 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  Step 3 — Live PowerShell Test &amp; Automatic Schema Discovery
                </h3>
                <p className="text-xs text-slate-500">
                  Executes <code className="font-mono">Test-Connection.ps1</code> &amp; <code className="font-mono">Get-Accounts.ps1</code> against the worker host with automatic secret redaction.
                </p>
              </div>
              <button
                type="button"
                onClick={runLiveDiscovery}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{discoveryRan ? 'Re-Run Discovery' : 'Execute Discovery Now'}</span>
              </button>
            </div>

            {/* Simulated Terminal Output */}
            <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120] p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
              {discoveryLog.length === 0 ? (
                <div className="text-slate-400">
                  Click &quot;Execute Discovery Now&quot; to run Test-Connection.ps1 and inspect redacted output...
                </div>
              ) : (
                discoveryLog.map((line, i) => (
                  <div
                    key={i}
                    className={cn(
                      line.includes('[MASKED') ? 'text-amber-300' : 'text-emerald-300'
                    )}
                  >
                    {line}
                  </div>
                ))
              )}
            </div>

            {/* Discovered Schema & Sample Accounts */}
            {discoveryRan && (
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <span className="font-heading text-xs font-bold text-[#0F172A]">
                      Auto-Discovered Target Schema (9 Attributes)
                    </span>
                    <Sparkles className="h-3.5 w-3.5 text-[#0EA5E9]" />
                  </div>
                  <div className="mt-2.5 divide-y divide-slate-200/70 text-xs">
                    {DISCOVERED_SCHEMA_FIELDS.map((f) => (
                      <div key={f.name} className="flex items-center justify-between py-1.5">
                        <span className="font-mono font-semibold text-[#0F172A]">{f.name}</span>
                        <span className="font-mono text-[10px] text-slate-500">{f.type}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 lg:col-span-7">
                  <div className="font-heading text-xs font-bold text-[#0F172A]">
                    Sample Accounts Returned by Get-Accounts.ps1
                  </div>
                  <div className="mt-2.5 overflow-x-auto">
                    <table className="w-full text-left text-[11px]">
                      <thead className="border-b border-slate-200 font-mono text-[9px] text-slate-500 uppercase">
                        <tr>
                          <th className="py-1.5 pr-3">LoginName</th>
                          <th className="py-1.5 pr-3">EmpCode</th>
                          <th className="py-1.5 pr-3">Discovered Roles</th>
                          <th className="py-1.5 text-right">Correlation Preview</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200/70">
                        {DISCOVERED_SAMPLE_ACCOUNTS.map((acc) => (
                          <tr key={acc.UserId}>
                            <td className="py-2 pr-3 font-mono font-semibold text-[#0F172A]">
                              {acc.LoginName}
                            </td>
                            <td className="py-2 pr-3 font-mono text-slate-600">
                              {acc.EmpCode ?? '—'}
                            </td>
                            <td className="py-2 pr-3 font-mono text-[10px] text-slate-600">
                              {acc.AssignedRoles.join(', ')}
                            </td>
                            <td className="py-2 text-right">
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                                  acc.EmpCode
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-700'
                                )}
                              >
                                {acc.EmpCode ? 'Correlated' : 'Orphan Detected'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
              >
                <span>Next: Review Attribute Mappings</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STEP 4: AUTO-MAPPED ATTRIBUTES */}
      {step === 4 && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-heading text-sm font-bold text-[#0F172A]">
              Step 4 — Attribute Mappings &amp; Transform Expressions
            </h3>
            <p className="text-xs text-slate-500">
              Auto-populated from the discovered PowerShell JSON schema. Toggle sensitive masking or adjust transforms before provisioning.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">IDENTRA Attribute</th>
                  <th className="px-3 py-2.5">Target PowerShell Field</th>
                  <th className="px-3 py-2.5">Direction</th>
                  <th className="px-3 py-2.5">Transform Expression</th>
                  <th className="px-3 py-2.5 text-center">Sensitive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mappings.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0284C7]">
                      {m.identityAttribute}
                    </td>
                    <td className="px-3 py-2.5 font-mono font-semibold text-[#0F172A]">
                      {m.targetAttribute}
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        value={m.direction}
                        onChange={(e) =>
                          setMappings((prev) =>
                            prev.map((row) =>
                              row.id === m.id
                                ? {
                                    ...row,
                                    direction: e.target.value as ConnectorAttributeMapping['direction'],
                                  }
                                : row
                            )
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[11px]"
                      >
                        <option value="Bidirectional">Bidirectional</option>
                        <option value="Outbound (Provision)">Outbound (Provision)</option>
                        <option value="Inbound (Import)">Inbound (Import)</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5">
                      <input
                        type="text"
                        value={m.transformExpression}
                        onChange={(e) =>
                          setMappings((prev) =>
                            prev.map((row) =>
                              row.id === m.id
                                ? { ...row, transformExpression: e.target.value }
                                : row
                            )
                          )
                        }
                        className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 font-mono text-[11px]"
                      />
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <button
                        type="button"
                        onClick={() =>
                          setMappings((prev) =>
                            prev.map((row) =>
                              row.id === m.id
                                ? { ...row, isSensitive: !row.isSensitive }
                                : row
                            )
                          )
                        }
                        className={cn(
                          'cursor-pointer rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                          m.isSensitive
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-500'
                        )}
                      >
                        {m.isSensitive ? 'Masked' : 'Standard'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => setStep(5)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
            >
              <span>Next: Dry-Run Provisioning &amp; Publish</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: SIMULATE PROVISIONING & PUBLISH */}
      {step === 5 && (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="font-heading text-sm font-bold text-[#0F172A]">
              Step 5 — Simulate Lifecycle Provisioning &amp; Publish PowerShell System
            </h3>
            <p className="text-xs text-slate-500">
              Test <code className="font-mono">New-Account.ps1</code> or <code className="font-mono">Disable-Account.ps1</code> against any live IDENTRA identity before onboarding the connector into the live catalog.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                Test Identity
              </label>
              <select
                value={selectedPersonId}
                onChange={(e) => setSelectedPersonId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.employeeNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                Lifecycle Operation
              </label>
              <select
                value={simOperation}
                onChange={(e) => setSimOperation(e.target.value as 'create' | 'disable')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="create">Joiner — New-Account.ps1</option>
                <option value="disable">Leaver — Disable-Account.ps1</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={runProvisioningSimulation}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Simulate PowerShell Run</span>
              </button>
            </div>
          </div>

          {simOutput && (
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 font-mono text-[11px] leading-relaxed text-sky-200">
              {simOutput.map((line, idx) => (
                <div
                  key={idx}
                  className={cn(
                    line.includes('[MASKED')
                      ? 'text-amber-300'
                      : line.includes('[STDOUT]')
                        ? 'text-emerald-300'
                        : 'text-sky-200'
                  )}
                >
                  {line}
                </div>
              ))}
            </div>
          )}

          {publishedId && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span>
                <strong>{systemName}</strong> has been onboarded into the IDENTRA Connector Registry &amp; Applications Inventory with all credentials masked in the Vault!
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setStep(4)}
              className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handlePublishSystem}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
            >
              <Rocket className="h-3.5 w-3.5" />
              <span>Publish &amp; Onboard PowerShell System</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
