import { useEffect, useMemo, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Eye,
  EyeOff,
  FileUp,
  FolderTree,
  KeyRound,
  Layers,
  Link2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Users,
} from 'lucide-react';
import { Switch } from '@/components/ui/Primitives';
import {
  identraApi,
  IdentraApiError,
  type AdCategoryRuleDto,
  type AdMappingRuleDto,
  type AdPreviewImportResponse,
  type DbSystemRecord,
} from '@/lib/apiClient';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

type WizardStep = 1 | 2 | 3 | 4 | 5 | 6;

const DEFAULT_CATEGORIES_CLIENT: AdCategoryRuleDto[] = [
  {
    priority: 10,
    name: 'Ignore Built-In System Accounts (KRBTGT / Guest)',
    description: 'Excludes non-governable built-in domain controller accounts.',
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
    description: 'Classifies AD Group Managed Service Accounts as Non-Human IDs.',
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
    description: 'Classifies AD computer objects for Machine NHI & LAPS governance.',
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
    description: 'Detects vault-sealed emergency accounts by bg_ prefix.',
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
    description: 'Dedicated admin accounts (adm_/t0_ prefix or adminCount=1).',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'sAMAccountName', operator: 'regex', value: '^(adm_|t0_|priv_)' }],
    targetEntity: 'account',
    categoryCode: 'privileged_admin',
    defaultSensitivity: 'Critical',
    autoCreateIdentity: false,
    enabled: true,
  },
  {
    priority: 60,
    name: 'Service / Non-Human Account',
    description: 'Classifies svc_/sa_ accounts and OU=ServiceAccounts.',
    ldapObjectClass: 'user',
    predicatesJson: [{ attribute: 'sAMAccountName', operator: 'regex', value: '^(svc_|sa_|app_)' }],
    targetEntity: 'account',
    categoryCode: 'service_account',
    defaultSensitivity: 'High',
    autoCreateIdentity: true,
    enabled: true,
  },
  {
    priority: 70,
    name: 'External Contractor Account',
    description: 'Classifies contractor accounts by employeeType.',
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
    description: 'Default fallback for AD person/user accounts.',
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
    description: 'Groups with security bit (0x80000000) become governed resources.',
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
    description: 'Mail distribution lists without security bit.',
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
    description: 'Discovers AD OU hierarchy for AD Structural Governance.',
    ldapObjectClass: 'organizationalunit',
    predicatesJson: [],
    targetEntity: 'org_unit',
    categoryCode: 'ou',
    defaultSensitivity: 'Standard',
    autoCreateIdentity: false,
    enabled: true,
  },
];

const DEFAULT_MAPPINGS_CLIENT: AdMappingRuleDto[] = [
  { mappingScope: 'account', sourceAttribute: 'objectGUID', targetField: 'externalId', direction: 'inbound', transformExpr: 'guid', priority: 10, isAnchor: true, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'sAMAccountName', targetField: 'accountName', direction: 'bidirectional', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'userPrincipalName', targetField: 'upn', direction: 'bidirectional', transformExpr: 'lower', priority: 30, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'account', sourceAttribute: 'distinguishedName', targetField: 'distinguishedName', direction: 'inbound', transformExpr: 'direct', priority: 40, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'userAccountControl', targetField: 'status', direction: 'inbound', transformExpr: 'uac_status', priority: 50, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'account', sourceAttribute: 'lastLogonTimestamp', targetField: 'lastLoginAt', direction: 'inbound', transformExpr: 'ad_timestamp', priority: 60, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'resource', sourceAttribute: 'objectGUID', targetField: 'externalId', direction: 'inbound', transformExpr: 'guid', priority: 10, isAnchor: true, isSensitive: false, required: true },
  { mappingScope: 'resource', sourceAttribute: 'cn', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'resource', sourceAttribute: 'distinguishedName', targetField: 'technicalId', direction: 'inbound', transformExpr: 'direct', priority: 30, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'resource', sourceAttribute: 'managedBy', targetField: 'ownerName', direction: 'inbound', transformExpr: 'dn_cn', priority: 40, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'assignment', sourceAttribute: 'member', targetField: 'accountDn', direction: 'inbound', transformExpr: 'dn_ref', priority: 10, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'assignment', sourceAttribute: 'memberOf', targetField: 'resourceDn', direction: 'inbound', transformExpr: 'dn_ref', priority: 20, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'org_unit', sourceAttribute: 'objectGUID', targetField: 'externalId', direction: 'inbound', transformExpr: 'guid', priority: 10, isAnchor: true, isSensitive: false, required: true },
  { mappingScope: 'org_unit', sourceAttribute: 'ou', targetField: 'name', direction: 'inbound', transformExpr: 'direct', priority: 20, isAnchor: false, isSensitive: false, required: true },
  { mappingScope: 'correlation', sourceAttribute: 'employeeID', targetField: 'employeeNumber', direction: 'inbound', transformExpr: 'exact_ci', priority: 10, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'correlation', sourceAttribute: 'mail', targetField: 'email', direction: 'inbound', transformExpr: 'exact_ci', priority: 20, isAnchor: false, isSensitive: false, required: false },
  { mappingScope: 'correlation', sourceAttribute: 'userPrincipalName', targetField: 'upn', direction: 'inbound', transformExpr: 'exact_ci', priority: 30, isAnchor: false, isSensitive: false, required: false },
];

const STEPS: { id: WizardStep; title: string; subtitle: string }[] = [
  { id: 1, title: 'Connection & Vault', subtitle: 'LDAPS / Push Collector' },
  { id: 2, title: 'Source Discovery', subtitle: 'Live / LDIF / JSON' },
  { id: 3, title: 'Object Categories', subtitle: 'Users, Admins, Groups, PCs' },
  { id: 4, title: 'Attribute Mapping', subtitle: 'Accounts, Resources & Links' },
  { id: 5, title: 'Correlation', subtitle: 'HR Match & Orphan Policy' },
  { id: 6, title: 'Preview & Commit', subtitle: 'Dry-Run Diff & Persist' },
];

export function ActiveDirectoryOnboardingWizard({
  initialSystemId,
  onClose,
}: {
  initialSystemId?: string | null;
  onClose?: () => void;
}) {
  const dataSourceMode = useDemoStore((s) => s.dataSourceMode);
  const dbSystems = useDemoStore((s) => s.dbSystems);
  const hydrateFromDatabase = useDemoStore((s) => s.hydrateFromDatabase);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const adSystems = useMemo(
    () => dbSystems.filter((s) => s.connectorType === 'ldap-ad'),
    [dbSystems]
  );

  const [step, setStep] = useState<WizardStep>(1);
  const [selectedSystemId, setSelectedSystemId] = useState<string>(
    initialSystemId ?? adSystems[0]?.id ?? 'new'
  );

  // Step 1: Connection & Vault settings
  const [systemName, setSystemName] = useState('Active Directory (corp.identra.net)');
  const [ingestionMode, setIngestionMode] = useState<'agent_push' | 'ldaps_direct' | 'ldif_upload'>(
    'agent_push'
  );
  const [domainFqdn, setDomainFqdn] = useState('corp.identra.net');
  const [ldapsUrl, setLdapsUrl] = useState('ldaps://dc01.corp.identra.net:636');
  const [baseDn, setBaseDn] = useState('DC=corp,DC=identra,DC=net');
  const [userSearchBaseDn, setUserSearchBaseDn] = useState('OU=Companies,DC=corp,DC=identra,DC=net');
  const [groupSearchBaseDn, setGroupSearchBaseDn] = useState(
    'OU=SecurityGroups,DC=corp,DC=identra,DC=net'
  );
  const [bindDn, setBindDn] = useState(
    'CN=svc_identra_iga,OU=ServiceAccounts,OU=IT,DC=corp,DC=identra,DC=net'
  );
  const [bindPassword, setBindPassword] = useState('');
  const [showBindPwd, setShowBindPwd] = useState(false);
  const [rejectUnauthorized, setRejectUnauthorized] = useState(true);
  const [generatedIngestSecret, setGeneratedIngestSecret] = useState<string | null>(null);
  const [testOutput, setTestOutput] = useState<{
    success: boolean;
    latencyMs: number;
    tlsProtocol: string;
    logLines: string[];
    networkHint?: string;
  } | null>(null);

  // Step 2: Source Discovery Payload
  const [sourceMode, setSourceMode] = useState<'sample' | 'ldif_or_json' | 'ldaps_direct'>('sample');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [rawUploadText, setRawUploadText] = useState<string>('');

  // Step 3: Categorization Rules
  const [categories, setCategories] = useState<AdCategoryRuleDto[]>(DEFAULT_CATEGORIES_CLIENT);
  const [newCatName, setNewCatName] = useState('');
  const [newCatClass, setNewCatClass] = useState('user');
  const [newCatAttr, setNewCatAttr] = useState('distinguishedName');
  const [newCatOp, setNewCatOp] =
    useState<AdCategoryRuleDto['predicatesJson'][number]['operator']>('dn_under_ou');
  const [newCatVal, setNewCatVal] = useState('OU=SpecialAdmins');
  const [newCatEntity, setNewCatEntity] = useState<AdCategoryRuleDto['targetEntity']>('account');
  const [newCatCode, setNewCatCode] = useState('privileged_admin');

  // Step 4: Mappings (Accounts / Resources / Assignments / OUs)
  const [mappingTab, setMappingTab] = useState<'account' | 'resource' | 'assignment' | 'org_unit'>(
    'account'
  );
  const [mappings, setMappings] = useState<AdMappingRuleDto[]>(DEFAULT_MAPPINGS_CLIENT);
  const [newSrcAttr, setNewSrcAttr] = useState('');
  const [newTargetField, setNewTargetField] = useState('');
  const [newTransform, setNewTransform] = useState('direct');

  // Step 5: Correlation & Orphan Policy
  const [orphanPolicy, setOrphanPolicy] = useState<string>('Flag for Orphan Adoption');
  const [newCorrSrc, setNewCorrSrc] = useState('sAMAccountName');
  const [newCorrTarget, setNewCorrTarget] = useState('upn');

  // Step 6: Dry-Run Preview & Commit state
  const [previewResult, setPreviewResult] = useState<AdPreviewImportResponse | null>(null);
  const [previewTab, setPreviewTab] = useState<'accounts' | 'resources' | 'assignments' | 'ous'>(
    'accounts'
  );
  const [commitResult, setCommitResult] = useState<AdPreviewImportResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{ tone: 'emerald' | 'rose' | 'sky'; text: string } | null>(
    null
  );

  // Hydrate existing AD system config when selecting an existing DB system
  useEffect(() => {
    if (dataSourceMode !== 'database' || !selectedSystemId || selectedSystemId === 'new') return;
    let cancelled = false;
    identraApi
      .getAdConfig(selectedSystemId)
      .then((res) => {
        if (cancelled) return;
        const cfg = res.system.configJson ?? {};
        setSystemName(res.system.name);
        setDomainFqdn(String(cfg.domainFqdn ?? 'corp.identra.net'));
        setLdapsUrl(String(cfg.url ?? 'ldaps://dc01.corp.identra.net:636'));
        setBaseDn(String(cfg.baseDn ?? 'DC=corp,DC=identra,DC=net'));
        setUserSearchBaseDn(String(cfg.userSearchBaseDn ?? cfg.baseDn ?? 'DC=corp,DC=identra,DC=net'));
        setGroupSearchBaseDn(
          String(cfg.groupSearchBaseDn ?? cfg.baseDn ?? 'DC=corp,DC=identra,DC=net')
        );
        setBindDn(String(cfg.bindDn ?? ''));
        setIngestionMode(
          (cfg.ingestionMode as 'agent_push' | 'ldaps_direct' | 'ldif_upload') ?? 'agent_push'
        );
        setRejectUnauthorized(cfg.rejectUnauthorized !== false);
        setOrphanPolicy(res.system.syncScheduleJson?.orphanPolicy ?? 'Flag for Orphan Adoption');
        if (res.categories.length > 0) setCategories(res.categories);
        if (res.mappings.length > 0) setMappings(res.mappings);
      })
      .catch(() => {
        // keep defaults
      });
    return () => {
      cancelled = true;
    };
  }, [dataSourceMode, selectedSystemId]);

  const ensureSystemCreated = async (): Promise<string> => {
    if (selectedSystemId !== 'new') return selectedSystemId;
    const created = await identraApi.createSystem({
      name: systemName.trim() || `Active Directory (${domainFqdn})`,
      description: `Active Directory integration for ${domainFqdn} (${ingestionMode})`,
      connectorType: 'ldap-ad',
      category: 'IdP',
      tier: 'Tier-0',
      environment: 'Production',
      provisioningMode: 'Read-Only Import',
      configJson: {
        ingestionMode,
        domainFqdn,
        url: ldapsUrl,
        port: 636,
        useLdaps: ldapsUrl.toLowerCase().startsWith('ldaps://'),
        baseDn,
        userSearchBaseDn,
        groupSearchBaseDn,
        bindDn,
        rejectUnauthorized,
      },
      secrets: [
        { key: 'connection_string', value: `${ldapsUrl}/${baseDn}` },
        ...(bindPassword.trim() ? [{ key: 'bind_password', value: bindPassword.trim() }] : []),
      ],
    });
    if (created.generatedIngestSecret) {
      setGeneratedIngestSecret(created.generatedIngestSecret);
    }
    setSelectedSystemId(created.system.id);
    await hydrateFromDatabase();
    return created.system.id;
  };

  const handleSaveConnectionAndTest = async (runTest: boolean) => {
    if (dataSourceMode !== 'database') {
      setBanner({
        tone: 'sky',
        text: 'Running in Local POC mode (DATABASE_URL not configured). Configure Supabase DATABASE_URL on Vercel to persist live AD integrations & test LDAPS.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const sysId = await ensureSystemCreated();
      await identraApi.saveAdConfig(sysId, {
        configJson: {
          ingestionMode,
          domainFqdn,
          url: ldapsUrl,
          baseDn,
          userSearchBaseDn,
          groupSearchBaseDn,
          bindDn,
          rejectUnauthorized,
        },
        categories,
        mappings,
      });

      if (runTest) {
        const res = await identraApi.testSystem(sysId, {
          overrideConfig: { url: ldapsUrl, baseDn, bindDn, rejectUnauthorized },
          overrideBindPassword: bindPassword || undefined,
        });
        setTestOutput({
          success: res.result.success,
          latencyMs: res.result.latencyMs,
          tlsProtocol: res.result.tlsProtocol ?? 'TLS 1.3',
          logLines: res.result.logLines ?? (res.result.error ? [res.result.error] : []),
          networkHint: res.result.networkHint,
        });
        setBanner({
          tone: res.result.success ? 'emerald' : 'sky',
          text: res.result.success
            ? `LDAPS connection verified in ${res.result.latencyMs}ms.`
            : res.result.networkHint ?? 'LDAPS probe failed — see diagnostic output below.',
        });
      } else {
        setBanner({ tone: 'emerald', text: 'Saved AD connection settings & Vault references to PostgreSQL.' });
      }
    } catch (err) {
      setBanner({
        tone: 'rose',
        text: err instanceof IdentraApiError ? err.message : 'Failed to save AD connection.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRotateSecret = async () => {
    if (dataSourceMode !== 'database') return;
    setBusy(true);
    try {
      const sysId = await ensureSystemCreated();
      const res = await identraApi.rotateIngestSecret(sysId);
      setGeneratedIngestSecret(res.secret);
      setBanner({
        tone: 'emerald',
        text: 'Generated new AES-256-GCM encrypted HMAC-SHA256 ingest secret. Copy it now — it will not be displayed again.',
      });
    } catch (err) {
      setBanner({
        tone: 'rose',
        text: err instanceof IdentraApiError ? err.message : 'Secret rotation failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setRawUploadText(String(reader.result ?? ''));
      setSourceMode('ldif_or_json');
      setBanner({
        tone: 'emerald',
        text: `Loaded "${file.name}" (${Math.round(file.size / 1024)} KB) ready for live categorization & mapping preview.`,
      });
    };
    reader.readAsText(file);
  };

  const handleRunPreview = async () => {
    if (dataSourceMode !== 'database') {
      setBanner({
        tone: 'sky',
        text: 'Connect Supabase DATABASE_URL to execute server-side categorization, correlation, and PostgreSQL persistence.',
      });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const sysId = await ensureSystemCreated();
      const res = await identraApi.previewAdImport(sysId, {
        sourceMode,
        payload: sourceMode === 'ldif_or_json' ? rawUploadText : undefined,
        categories,
        mappings,
      });
      setPreviewResult(res);
      setCommitResult(null);
      setBanner({
        tone: 'emerald',
        text: `Dry-Run Preview analyzed ${res.recordsRead} AD objects in ${res.durationMs}ms: ${res.summary.accounts} accounts (${res.summary.orphanedAccounts} orphans), ${res.summary.resources} resources, ${res.summary.assignments} assignments, ${res.summary.orgUnits} OUs.`,
      });
    } catch (err) {
      setBanner({
        tone: 'rose',
        text: err instanceof IdentraApiError ? err.message : 'Dry-Run preview failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCommitImport = async () => {
    if (dataSourceMode !== 'database') return;
    setBusy(true);
    setBanner(null);
    try {
      const sysId = await ensureSystemCreated();
      // Save categorization + mapping rules atomically first
      await identraApi.saveAdConfig(sysId, {
        configJson: {
          ingestionMode,
          domainFqdn,
          url: ldapsUrl,
          baseDn,
          userSearchBaseDn,
          groupSearchBaseDn,
          bindDn,
          rejectUnauthorized,
        },
        categories,
        mappings,
      });

      const res = await identraApi.commitAdImport(sysId, {
        sourceMode,
        payload: sourceMode === 'ldif_or_json' ? rawUploadText : undefined,
        categories,
        mappings,
      });
      setCommitResult(res);
      setPreviewResult(res);
      await hydrateFromDatabase();
      setBanner({
        tone: 'emerald',
        text: `Committed AD Import ${res.runCode} to PostgreSQL! Hydrated Accounts, Resources, Assignments, Computers, OUs, Governance Assurance & Audit Log.`,
      });
    } catch (err) {
      setBanner({
        tone: 'rose',
        text: err instanceof IdentraApiError ? err.message : 'Live AD import commit failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const addCustomCategoryRule = () => {
    if (!newCatName.trim() || !newCatCode.trim()) return;
    const nextPriority = Math.max(5, Math.min(...categories.map((c) => c.priority), 50) - 5);
    setCategories((prev) => [
      {
        priority: nextPriority,
        name: newCatName.trim(),
        description: `Custom AD rule: ${newCatAttr} ${newCatOp} ${newCatVal}`,
        ldapObjectClass: newCatClass,
        predicatesJson: newCatVal.trim()
          ? [{ attribute: newCatAttr, operator: newCatOp, value: newCatVal.trim() }]
          : [],
        targetEntity: newCatEntity,
        categoryCode: newCatCode.trim(),
        defaultSensitivity: newCatEntity === 'account' ? 'High' : 'Medium',
        autoCreateIdentity: newCatCode === 'service_account' || newCatCode === 'computer',
        enabled: true,
      },
      ...prev,
    ]);
    setNewCatName('');
  };

  const addCustomMapping = (scope: AdMappingRuleDto['mappingScope']) => {
    const src = scope === 'correlation' ? newCorrSrc.trim() : newSrcAttr.trim();
    const tgt = scope === 'correlation' ? newCorrTarget.trim() : newTargetField.trim();
    if (!src || !tgt) return;
    setMappings((prev) => [
      ...prev,
      {
        mappingScope: scope,
        sourceAttribute: src,
        targetField: tgt,
        direction: 'inbound',
        transformExpr: scope === 'correlation' ? 'exact_ci' : newTransform,
        priority: (prev.filter((m) => m.mappingScope === scope).length + 1) * 10,
        isAnchor: false,
        isSensitive: false,
        required: false,
      },
    ]);
    if (scope !== 'correlation') {
      setNewSrcAttr('');
      setNewTargetField('');
    }
  };

  const scopeMappings = mappings.filter((m) => m.mappingScope === mappingTab);
  const correlationMappings = mappings.filter((m) => m.mappingScope === 'correlation');

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      {/* Studio Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700 uppercase">
            <Server className="h-3 w-3" />
            <span>Active Directory Onboarding &amp; Categorization Studio</span>
          </div>
          <h2 className="mt-1.5 font-display text-xl font-extrabold text-[#0F172A]">
            Map Accounts, Resources, Assignments &amp; AD Object Categories
          </h2>
          <p className="text-xs text-slate-500">
            Configure how Active Directory objects are discovered, categorized, mapped, correlated
            to identities, and persisted to PostgreSQL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSystemId}
            onChange={(e) => setSelectedSystemId(e.target.value)}
            aria-label="Select Active Directory integration"
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
          >
            {adSystems.map((s: DbSystemRecord) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.code})
              </option>
            ))}
            <option value="new">+ New Active Directory Forest</option>
          </select>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Connectors</span>
            </button>
          )}
        </div>
      </div>

      {/* Step Progress Rail */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((st) => {
          const active = step === st.id;
          const completed = step > st.id;
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setStep(st.id)}
              className={cn(
                'cursor-pointer rounded-xl border p-2.5 text-left transition-all',
                active
                  ? 'border-[#0EA5E9] bg-sky-50/70 ring-1 ring-[#0EA5E9]/30'
                  : completed
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
              )}
            >
              <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                <span className={active ? 'text-[#0284C7]' : completed ? 'text-emerald-700' : 'text-slate-400'}>
                  STEP 0{st.id}
                </span>
                {completed && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
              </div>
              <div className="mt-1 truncate text-xs font-bold text-[#0F172A]">{st.title}</div>
              <div className="truncate text-[10px] text-slate-500">{st.subtitle}</div>
            </button>
          );
        })}
      </div>

      {/* Status Banner */}
      {banner && (
        <div
          className={cn(
            'flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-medium',
            banner.tone === 'emerald'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : banner.tone === 'rose'
                ? 'border-rose-200 bg-rose-50 text-rose-800'
                : 'border-sky-200 bg-sky-50 text-sky-900'
          )}
        >
          {banner.tone === 'rose' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* ===================== STEP 1: CONNECTION & ENCRYPTED VAULT ===================== */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {(
              [
                {
                  id: 'agent_push' as const,
                  title: 'On-Prem PowerShell Collector',
                  badge: 'Recommended for Vercel',
                  desc: 'Runs inside your AD domain and pushes HMAC-SHA256 signed snapshots over HTTPS. Zero inbound firewall ports.',
                },
                {
                  id: 'ldaps_direct' as const,
                  title: 'Direct LDAPS (Port 636)',
                  badge: 'VPN / On-Prem Host',
                  desc: 'Direct TLS 1.2+ paged LDAP bind to Domain Controller when IDENTRA has network line-of-sight.',
                },
                {
                  id: 'ldif_upload' as const,
                  title: 'LDIF / JSON Snapshot Upload',
                  badge: 'Air-Gapped / Instant',
                  desc: 'Upload exported LDIF or JSON directly in Step 2 to test categorization rules and commit imports.',
                },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setIngestionMode(m.id)}
                className={cn(
                  'cursor-pointer rounded-xl border p-3.5 text-left transition-all',
                  ingestionMode === m.id
                    ? 'border-[#0EA5E9] bg-sky-50/50 ring-1 ring-[#0EA5E9]/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-heading text-xs font-bold text-[#0F172A]">{m.title}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                    {m.badge}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{m.desc}</p>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div>
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Integration Name
              </label>
              <input
                type="text"
                value={systemName}
                onChange={(e) => setSystemName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Domain FQDN
              </label>
              <input
                type="text"
                value={domainFqdn}
                onChange={(e) => setDomainFqdn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                LDAPS Server URL
              </label>
              <input
                type="text"
                value={ldapsUrl}
                onChange={(e) => setLdapsUrl(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Root Base DN
              </label>
              <input
                type="text"
                value={baseDn}
                onChange={(e) => setBaseDn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Users Search Base DN
              </label>
              <input
                type="text"
                value={userSearchBaseDn}
                onChange={(e) => setUserSearchBaseDn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Groups Search Base DN
              </label>
              <input
                type="text"
                value={groupSearchBaseDn}
                onChange={(e) => setGroupSearchBaseDn(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A]"
              />
            </div>
          </div>

          {/* Encrypted Vault Credentials Box */}
          <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-900 uppercase">
                <Lock className="h-3.5 w-3.5 text-amber-600" />
                <span>AES-256-GCM Vault Credentials (Never Stored in Plaintext)</span>
              </div>
              <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-slate-700">
                <span>Verify TLS Certificate</span>
                <Switch.Root
                  checked={rejectUnauthorized}
                  onCheckedChange={setRejectUnauthorized}
                  className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 data-[state=checked]:bg-[#0EA5E9]"
                >
                  <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                </Switch.Root>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-600 uppercase">
                  Service Account Bind DN
                </label>
                <input
                  type="text"
                  value={bindDn}
                  onChange={(e) => setBindDn(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label className="font-mono text-[10px] font-semibold text-slate-600 uppercase">
                    Bind Password (Encrypted on Save)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowBindPwd((v) => !v)}
                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] text-[#0284C7]"
                  >
                    {showBindPwd ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                    <span>{showBindPwd ? 'Mask' : 'Show'}</span>
                  </button>
                </div>
                <input
                  type={showBindPwd ? 'text' : 'password'}
                  value={bindPassword}
                  onChange={(e) => setBindPassword(e.target.value)}
                  placeholder="Leave blank to keep existing vaulted password"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            {/* Push Collector Secret & Download */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/70 pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveConnectionAndTest(false)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
                >
                  <Database className="h-3.5 w-3.5" />
                  <span>Save to Vault</span>
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSaveConnectionAndTest(true)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                >
                  <RefreshCw className={cn('h-3.5 w-3.5', busy && 'animate-spin')} />
                  <span>Test LDAPS Connection</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busy || dataSourceMode !== 'database'}
                  onClick={() => void handleRotateSecret()}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-50 disabled:opacity-50"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>Generate HMAC Collector Key</span>
                </button>
                {selectedSystemId !== 'new' && dataSourceMode === 'database' && (
                  <a
                    href={`/api/systems/${selectedSystemId}/collector-script`}
                    download
                    className="inline-flex items-center gap-1 rounded-xl bg-[#0EA5E9] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download Export-IdentraAD.ps1</span>
                  </a>
                )}
              </div>
            </div>

            {generatedIngestSecret && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 font-mono text-[11px] text-emerald-950">
                <div className="flex items-center justify-between">
                  <span className="font-bold">ONE-TIME HMAC INGEST SECRET (SET $env:IDENTRA_INGEST_SECRET):</span>
                  <button
                    type="button"
                    onClick={() => void navigator.clipboard.writeText(generatedIngestSecret)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded bg-white px-2 py-0.5 text-[10px] font-semibold text-emerald-700 ring-1 ring-emerald-200"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copy</span>
                  </button>
                </div>
                <div className="mt-1 break-all select-all">{generatedIngestSecret}</div>
              </div>
            )}
          </div>

          {testOutput && (
            <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 font-mono text-[11px] text-emerald-300">
              <div className="mb-2 border-b border-slate-800 pb-1.5 text-[10px] text-slate-400">
                {testOutput.tlsProtocol} · {testOutput.latencyMs}ms · Status:{' '}
                {testOutput.success ? 'CONNECTED' : 'UNREACHABLE'}
              </div>
              {testOutput.logLines.map((l, i) => (
                <div key={i} className={l.startsWith('✗') ? 'text-rose-400' : 'text-emerald-300'}>
                  {l}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================== STEP 2: SOURCE DISCOVERY / UPLOAD ===================== */}
      {step === 2 && (
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <button
              type="button"
              onClick={() => setSourceMode('sample')}
              className={cn(
                'cursor-pointer rounded-xl border p-4 text-left',
                sourceMode === 'sample'
                  ? 'border-[#0EA5E9] bg-sky-50/50 ring-1 ring-[#0EA5E9]/30'
                  : 'border-slate-200 bg-white'
              )}
            >
              <Sparkles className="h-4 w-4 text-[#0EA5E9]" />
              <div className="mt-2 font-heading text-xs font-bold text-[#0F172A]">
                Built-In Multi-Object AD Snapshot
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                24 realistic AD objects: OUs, Users, Contractors, Tier-0 Admins, Break-Glass,
                Service Accounts, gMSA, Computers, Security/Distribution Groups &amp; memberships.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSourceMode('ldif_or_json')}
              className={cn(
                'cursor-pointer rounded-xl border p-4 text-left',
                sourceMode === 'ldif_or_json'
                  ? 'border-[#0EA5E9] bg-sky-50/50 ring-1 ring-[#0EA5E9]/30'
                  : 'border-slate-200 bg-white'
              )}
            >
              <FileUp className="h-4 w-4 text-indigo-600" />
              <div className="mt-2 font-heading text-xs font-bold text-[#0F172A]">
                Upload LDIF or PowerShell JSON Export
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Upload output from <code>Export-IdentraAD.ps1 -SaveJsonOnly</code> or{' '}
                <code>ldifde.exe</code> from your live corporate domain.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setSourceMode('ldaps_direct')}
              className={cn(
                'cursor-pointer rounded-xl border p-4 text-left',
                sourceMode === 'ldaps_direct'
                  ? 'border-[#0EA5E9] bg-sky-50/50 ring-1 ring-[#0EA5E9]/30'
                  : 'border-slate-200 bg-white'
              )}
            >
              <Terminal className="h-4 w-4 text-emerald-600" />
              <div className="mt-2 font-heading text-xs font-bold text-[#0F172A]">
                Live Direct LDAPS Paged Query
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Queries your Domain Controller directly over TLS 1.2+ (requires VPN or on-prem
                host).
              </p>
            </button>
          </div>

          {sourceMode === 'ldif_or_json' && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]">
                  <FileUp className="h-3.5 w-3.5" />
                  <span>Choose .ldif or .json File</span>
                  <input
                    type="file"
                    accept=".ldif,.ldf,.json,.txt"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
                {uploadedFileName && (
                  <span className="font-mono text-[11px] font-semibold text-emerald-700">
                    Loaded: {uploadedFileName}
                  </span>
                )}
              </div>
              <textarea
                rows={7}
                value={rawUploadText}
                onChange={(e) => setRawUploadText(e.target.value)}
                placeholder="Or paste raw LDIF or JSON array from Export-IdentraAD.ps1 here..."
                className="w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
              />
            </div>
          )}
        </div>
      )}

      {/* ===================== STEP 3: OBJECT CATEGORIZATION STUDIO ===================== */}
      {step === 3 && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Priority-Ordered AD Object Categorization Rules ({categories.length})
              </h3>
              <p className="text-[11px] text-slate-500">
                Evaluated top-to-bottom (first match wins). Customize how AD users, admins, service
                accounts, gMSAs, computers, security groups, distribution lists, and OUs are
                classified.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCategories(DEFAULT_CATEGORIES_CLIENT)}
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-slate-600 hover:text-[#0F172A]"
            >
              Reset Defaults
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                <tr>
                  <th className="px-3 py-2.5">Prio</th>
                  <th className="px-3 py-2.5">Rule &amp; Predicate</th>
                  <th className="px-3 py-2.5">objectClass</th>
                  <th className="px-3 py-2.5">Target Entity</th>
                  <th className="px-3 py-2.5">Category Code</th>
                  <th className="px-3 py-2.5">Auto-ID</th>
                  <th className="px-3 py-2.5 text-right">Enabled</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories
                  .slice()
                  .sort((a, b) => a.priority - b.priority)
                  .map((cat, idx) => (
                    <tr key={`${cat.categoryCode}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="px-3 py-2 font-mono font-bold text-slate-500">
                        {cat.priority}
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-semibold text-[#0F172A]">{cat.name}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {cat.predicatesJson.length > 0
                            ? cat.predicatesJson
                                .map((p) => `${p.attribute} ${p.operator} "${p.value ?? ''}"`)
                                .join(' AND ')
                            : 'Fallback on objectClass'}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-indigo-700">
                        {cat.ldapObjectClass}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold uppercase',
                            cat.targetEntity === 'account'
                              ? 'bg-sky-50 text-[#0284C7]'
                              : cat.targetEntity === 'resource'
                                ? 'bg-violet-50 text-violet-700'
                                : cat.targetEntity === 'org_unit'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-slate-100 text-slate-500'
                          )}
                        >
                          {cat.targetEntity}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] font-semibold text-[#0F172A]">
                        {cat.categoryCode}
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          checked={cat.autoCreateIdentity}
                          disabled={cat.targetEntity !== 'account'}
                          onChange={(e) =>
                            setCategories((prev) =>
                              prev.map((c) =>
                                c === cat ? { ...c, autoCreateIdentity: e.target.checked } : c
                              )
                            )
                          }
                          className="h-3.5 w-3.5 accent-[#0EA5E9]"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Switch.Root
                            checked={cat.enabled}
                            onCheckedChange={(checked) =>
                              setCategories((prev) =>
                                prev.map((c) => (c === cat ? { ...c, enabled: checked } : c))
                              )
                            }
                            className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 data-[state=checked]:bg-[#0EA5E9]"
                          >
                            <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                          </Switch.Root>
                          <button
                            type="button"
                            onClick={() => setCategories((prev) => prev.filter((c) => c !== cat))}
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete rule"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          {/* Add Custom Rule Builder */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
              Add Custom Active Directory Categorization Rule
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-6">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Rule name (e.g. Shared Mailboxes)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-2"
              />
              <select
                value={newCatClass}
                onChange={(e) => setNewCatClass(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
              >
                <option value="user">user</option>
                <option value="computer">computer</option>
                <option value="group">group</option>
                <option value="organizationalunit">organizationalUnit</option>
                <option value="contact">contact</option>
                <option value="*">* (any)</option>
              </select>
              <input
                type="text"
                value={newCatAttr}
                onChange={(e) => setNewCatAttr(e.target.value)}
                placeholder="AD Attribute"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
              <select
                value={newCatOp}
                onChange={(e) =>
                  setNewCatOp(
                    e.target.value as AdCategoryRuleDto['predicatesJson'][number]['operator']
                  )
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
              >
                <option value="dn_under_ou">dn_under_ou</option>
                <option value="starts_with">starts_with</option>
                <option value="contains">contains</option>
                <option value="equals">equals</option>
                <option value="regex">regex</option>
                <option value="bitmask_set">bitmask_set</option>
              </select>
              <input
                type="text"
                value={newCatVal}
                onChange={(e) => setNewCatVal(e.target.value)}
                placeholder="Match value"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <select
                value={newCatEntity}
                onChange={(e) =>
                  setNewCatEntity(e.target.value as AdCategoryRuleDto['targetEntity'])
                }
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="account">Target: Account</option>
                <option value="resource">Target: Resource (Entitlement)</option>
                <option value="org_unit">Target: Organizational Unit</option>
                <option value="ignore">Target: Ignore</option>
              </select>
              <input
                type="text"
                value={newCatCode}
                onChange={(e) => setNewCatCode(e.target.value)}
                placeholder="category_code (e.g. shared_mailbox)"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
              <button
                type="button"
                onClick={addCustomCategoryRule}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Category Rule</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== STEP 4: ACCOUNTS, RESOURCES & ASSIGNMENTS MAPPING ===================== */}
      {step === 4 && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'account' as const, label: 'Accounts Mapping', icon: Users },
                { id: 'resource' as const, label: 'Resources (Groups) Mapping', icon: KeyRound },
                { id: 'assignment' as const, label: 'Resource Assignments (member/memberOf)', icon: Link2 },
                { id: 'org_unit' as const, label: 'Organizational Units', icon: FolderTree },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const cnt = mappings.filter((m) => m.mappingScope === t.id).length;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setMappingTab(t.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold',
                    mappingTab === t.id
                      ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>
                    {t.label} ({cnt})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                <tr>
                  <th className="px-3.5 py-2.5">AD Source Attribute</th>
                  <th className="px-3.5 py-2.5">IDENTRA Target Field</th>
                  <th className="px-3.5 py-2.5">Transform</th>
                  <th className="px-3.5 py-2.5">Direction</th>
                  <th className="px-3.5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopeMappings.map((m, i) => (
                  <tr key={`${m.sourceAttribute}-${m.targetField}-${i}`} className="hover:bg-slate-50/70">
                    <td className="px-3.5 py-2 font-mono font-semibold text-indigo-700">
                      {m.sourceAttribute}
                      {m.isAnchor && (
                        <span className="ml-1.5 rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                          ANCHOR
                        </span>
                      )}
                    </td>
                    <td className="px-3.5 py-2 font-mono font-semibold text-[#0F172A]">
                      {m.targetField}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[11px] text-slate-600">
                      {m.transformExpr}
                    </td>
                    <td className="px-3.5 py-2 font-mono text-[10px] text-slate-500 uppercase">
                      {m.direction}
                    </td>
                    <td className="px-3.5 py-2 text-right">
                      {!m.isAnchor && (
                        <button
                          type="button"
                          onClick={() => setMappings((prev) => prev.filter((item) => item !== m))}
                          className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
            <input
              type="text"
              value={newSrcAttr}
              onChange={(e) => setNewSrcAttr(e.target.value)}
              placeholder="AD attribute (e.g. extensionAttribute1)"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
            />
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={newTargetField}
              onChange={(e) => setNewTargetField(e.target.value)}
              placeholder="Target field (e.g. costCenter)"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
            />
            <select
              value={newTransform}
              onChange={(e) => setNewTransform(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
            >
              <option value="direct">direct</option>
              <option value="lower">lower()</option>
              <option value="upper">upper()</option>
              <option value="guid">guid()</option>
              <option value="uac_status">uac_status()</option>
              <option value="ad_timestamp">ad_timestamp()</option>
              <option value="dn_cn">dn_cn()</option>
              <option value="dn_ref">dn_ref()</option>
            </select>
            <button
              type="button"
              onClick={() => addCustomMapping(mappingTab)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Mapping</span>
            </button>
          </div>
        </div>
      )}

      {/* ===================== STEP 5: CORRELATION & ORPHAN POLICY ===================== */}
      {step === 5 && (
        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3">
            <div className="font-heading text-sm font-bold text-[#0F172A]">
              Identity Correlation Rules (Priority Order)
            </div>
            <p className="text-[11px] text-slate-500">
              Links discovered AD accounts to authoritative HR Identities. Unmatched accounts are
              flagged as Orphans and routed to <strong>Orphan Adoption</strong> &amp;{' '}
              <strong>Governance Assurance (GA-CTRL-04)</strong>.
            </p>
            <div className="space-y-2">
              {correlationMappings.map((c, idx) => (
                <div
                  key={`${c.sourceAttribute}-${idx}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2 font-mono text-xs">
                    <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0284C7]">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-indigo-700">AD.{c.sourceAttribute}</span>
                    <span className="text-slate-400">==</span>
                    <span className="font-semibold text-[#0F172A]">Identity.{c.targetField}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMappings((prev) => prev.filter((item) => item !== c))}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <input
                type="text"
                value={newCorrSrc}
                onChange={(e) => setNewCorrSrc(e.target.value)}
                placeholder="AD attribute"
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
              />
              <span className="font-mono text-slate-400">==</span>
              <select
                value={newCorrTarget}
                onChange={(e) => setNewCorrTarget(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
              >
                <option value="employeeNumber">Identity.employeeNumber</option>
                <option value="email">Identity.email</option>
                <option value="upn">Identity.upn</option>
              </select>
              <button
                type="button"
                onClick={() => addCustomMapping('correlation')}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Correlation Key</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
              Uncorrelated / Orphaned Account Policy
            </label>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              {[
                'Flag for Orphan Adoption',
                'Auto-Quarantine Account',
                'Alert Owner Only',
              ].map((pol) => (
                <button
                  key={pol}
                  type="button"
                  onClick={() => setOrphanPolicy(pol)}
                  className={cn(
                    'cursor-pointer rounded-xl border px-3 py-2 text-left text-xs font-semibold',
                    orphanPolicy === pol
                      ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  {pol}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== STEP 6: DRY-RUN PREVIEW & LIVE COMMIT ===================== */}
      {step === 6 && (
        <div className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
            <div>
              <div className="font-heading text-sm font-bold text-[#0F172A]">
                Ready to Evaluate &amp; Persist Active Directory Import
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Source: <strong className="font-mono">{sourceMode}</strong> ·{' '}
                {categories.filter((c) => c.enabled).length} categorization rules ·{' '}
                {mappings.length} mapping &amp; correlation rules.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleRunPreview()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#0EA5E9] bg-white px-4 py-2 text-xs font-semibold text-[#0284C7] hover:bg-sky-50 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{busy ? 'Evaluating...' : 'Run Dry-Run Preview'}</span>
              </button>
              <button
                type="button"
                disabled={busy || dataSourceMode !== 'database'}
                onClick={() => void handleCommitImport()}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{busy ? 'Committing...' : 'Save Rules & Commit Live Import'}</span>
              </button>
            </div>
          </div>

          {commitResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <div>
                  <div className="font-heading text-sm font-bold">
                    Import {commitResult.runCode} Persisted to PostgreSQL ({commitResult.durationMs}
                    ms)
                  </div>
                  <div className="text-[11px]">
                    All categorized accounts, resources, assignments, OUs, and governance findings
                    are now live across the IDENTRA console.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveSection('imports')}
                  className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200"
                >
                  View Imports
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('orphan-adoption')}
                  className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200"
                >
                  Orphan Adoption
                </button>
                <button
                  type="button"
                  onClick={() => setActiveSection('computers')}
                  className="cursor-pointer rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 ring-1 ring-emerald-200"
                >
                  Computers
                </button>
              </div>
            </div>
          )}

          {previewResult && (
            <div className="space-y-4">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                {[
                  { label: 'Accounts', value: previewResult.summary.accounts, sub: `${previewResult.summary.orphanedAccounts} orphans` },
                  { label: 'Resources', value: previewResult.summary.resources, sub: `${previewResult.summary.emptyResources} empty` },
                  { label: 'Assignments', value: previewResult.summary.assignments, sub: `${previewResult.summary.driftDetected} drift` },
                  { label: 'Org Units', value: previewResult.summary.orgUnits, sub: 'AD hierarchy' },
                  { label: 'Ignored', value: previewResult.summary.ignored, sub: 'Built-ins' },
                ].map((m) => (
                  <div key={m.label} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                    <div className="font-mono text-[10px] text-slate-400 uppercase">{m.label}</div>
                    <div className="mt-1 font-display text-xl font-extrabold text-[#0F172A]">
                      {m.value}
                    </div>
                    <div className="font-mono text-[10px] text-[#0284C7]">{m.sub}</div>
                  </div>
                ))}
              </div>

              {/* Category Counts Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                  Categorization Breakdown:
                </span>
                {Object.entries(previewResult.categoryCounts).map(([code, cnt]) => (
                  <span
                    key={code}
                    className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold text-slate-700"
                  >
                    {code}: <strong className="text-[#0284C7]">{cnt}</strong>
                  </span>
                ))}
              </div>

              {/* Preview Entity Tabs */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'accounts' as const, label: `Accounts (${previewResult.sampleAccounts.length})` },
                    { id: 'resources' as const, label: `Resources (${previewResult.sampleResources.length})` },
                    { id: 'assignments' as const, label: `Assignments (${previewResult.sampleAssignments.length})` },
                    { id: 'ous' as const, label: `Org Units (${previewResult.sampleOrgUnits.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPreviewTab(t.id)}
                    className={cn(
                      'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold',
                      previewTab === t.id
                        ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                        : 'border-slate-200 bg-white text-slate-600'
                    )}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                {previewTab === 'accounts' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">Account</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Status</th>
                        <th className="px-3 py-2">Correlation</th>
                        <th className="px-3 py-2">Matched Rule</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewResult.sampleAccounts.map((a) => (
                        <tr key={a.externalId}>
                          <td className="px-3 py-2 font-mono font-semibold text-[#0F172A]">
                            {a.accountName}
                            <div className="text-[10px] font-normal text-slate-400">
                              {a.upn ?? a.distinguishedName}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                              {a.accountCategory}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] uppercase">{a.status}</td>
                          <td className="px-3 py-2">
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                                a.correlationState === 'correlated'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              )}
                            >
                              {a.correlationState === 'correlated'
                                ? a.matchedIdentityName ?? 'Correlated'
                                : 'Orphaned'}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-500">{a.matchReason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {previewTab === 'resources' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">Resource Name</th>
                        <th className="px-3 py-2">Category</th>
                        <th className="px-3 py-2">Sensitivity</th>
                        <th className="px-3 py-2">Owner</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewResult.sampleResources.map((r) => (
                        <tr key={r.externalId}>
                          <td className="px-3 py-2 font-mono font-semibold text-[#0F172A]">
                            {r.name}
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] text-violet-700">
                            {r.resourceType}
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px]">{r.sensitivity}</td>
                          <td className="px-3 py-2 text-slate-600">{r.ownerName ?? 'Unassigned'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {previewTab === 'assignments' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">Account</th>
                        <th className="px-3 py-2">Assigned Resource (Group)</th>
                        <th className="px-3 py-2">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewResult.sampleAssignments.map((asgn, i) => (
                        <tr key={`${asgn.accountName}-${asgn.resourceName}-${i}`}>
                          <td className="px-3 py-2 font-mono font-semibold text-[#0F172A]">
                            {asgn.accountName}
                          </td>
                          <td className="px-3 py-2 font-mono text-[#0284C7]">{asgn.resourceName}</td>
                          <td className="px-3 py-2 text-slate-500">{asgn.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {previewTab === 'ous' && (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                      <tr>
                        <th className="px-3 py-2">OU Name</th>
                        <th className="px-3 py-2">Hierarchy Path</th>
                        <th className="px-3 py-2">Distinguished Name</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {previewResult.sampleOrgUnits.map((ou) => (
                        <tr key={ou.externalId}>
                          <td className="px-3 py-2 font-semibold text-[#0F172A]">{ou.name}</td>
                          <td className="px-3 py-2 font-mono text-[11px] text-[#0284C7]">
                            {ou.ouShort}
                          </td>
                          <td className="px-3 py-2 font-mono text-[10px] text-slate-500">
                            {ou.distinguishedName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Footer Navigation */}
      <div className="flex items-center justify-between border-t border-slate-100 pt-4">
        <button
          type="button"
          disabled={step === 1}
          onClick={() => setStep((s) => Math.max(1, s - 1) as WizardStep)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Previous</span>
        </button>

        <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
          <Layers className="h-3.5 w-3.5 text-[#0EA5E9]" />
          <span>Step {step} of 6</span>
        </div>

        {step < 6 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(6, s + 1) as WizardStep)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
          >
            <span>Next Step</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={busy || dataSourceMode !== 'database'}
            onClick={() => void handleCommitImport()}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Commit to PostgreSQL</span>
          </button>
        )}
      </div>
    </div>
  );
}
