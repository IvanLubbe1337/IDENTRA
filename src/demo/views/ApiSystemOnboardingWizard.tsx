import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Cloud,
  Code2,
  Database,
  Eye,
  FlaskConical,
  Globe,
  KeyRound,
  Layers,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import {
  identraApi,
  type AdCategoryRuleDto,
  type AdMappingRuleDto,
  type ApiConnectorConfigDto,
  type ApiPresetDto,
  type ApiPreviewImportResponse,
  type ApiProvisioningOperationDto,
  type DbSystemRecord,
} from '@/lib/apiClient';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

const STEPS = [
  { id: 1, title: 'Preset & Auth Vault', icon: KeyRound },
  { id: 2, title: 'Endpoints & Discovery', icon: Globe },
  { id: 3, title: 'Object Categorization', icon: Layers },
  { id: 4, title: 'Attribute Mappings', icon: Code2 },
  { id: 5, title: 'Provisioning Ops', icon: Send },
  { id: 6, title: 'Preview & Commit', icon: Database },
] as const;

const ALL_PROVISIONING_OPS: ApiProvisioningOperationDto[] = [
  'Create Account',
  'Update Account',
  'Disable Account',
  'Enable Account',
  'Delete Account',
  'Grant Entitlement',
  'Revoke Entitlement',
];

export function ApiSystemOnboardingWizard({ initialSystemId }: { initialSystemId?: string }) {
  const dbSystems = useDemoStore((s) => s.dbSystems);
  const dataSourceMode = useDemoStore((s) => s.dataSourceMode);
  const hydrateFromDatabase = useDemoStore((s) => s.hydrateFromDatabase);

  const apiSystems = useMemo(
    () =>
      dbSystems.filter(
        (s) =>
          s.connectorType === 'entra-id' ||
          s.connectorType === 'scim' ||
          s.connectorType === 'rest-api'
      ),
    [dbSystems]
  );

  const [presets, setPresets] = useState<ApiPresetDto[]>([]);
  const [selectedSystemId, setSelectedSystemId] = useState<string>(initialSystemId ?? '');
  const [step, setStep] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [busyMsg, setBusyMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  // Create new API system inline drawer
  const [creatingNew, setCreatingNew] = useState(false);
  const [newPresetId, setNewPresetId] = useState<'entra-id' | 'scim' | 'rest-api'>('entra-id');
  const [newName, setNewName] = useState('');
  const [newOwner, setNewOwner] = useState('IAM Operations');

  // Loaded connector state
  const [systemMeta, setSystemMeta] = useState<DbSystemRecord | null>(null);
  const [secretsMeta, setSecretsMeta] = useState<DbSystemRecord['secretsMeta']>([]);
  const [config, setConfig] = useState<ApiConnectorConfigDto | null>(null);
  const [provisioningMode, setProvisioningMode] =
    useState<DbSystemRecord['provisioningMode']>('Simulation Mode (Dry-Run)');
  const [authoritativeSource, setAuthoritativeSource] = useState(false);
  const [categories, setCategories] = useState<AdCategoryRuleDto[]>([]);
  const [mappings, setMappings] = useState<AdMappingRuleDto[]>([]);

  // Secret draft input (write-only; never read back in plaintext)
  const [secretInput, setSecretInput] = useState('');

  // Step 1 Test Connection result
  const [testResult, setTestResult] = useState<{
    success: boolean;
    latencyMs: number;
    httpStatus?: number;
    authSummary?: string;
    endpointTested?: string;
    samplePreview?: string;
    error?: string;
  } | null>(null);

  // Step 2 Discovery & Upload state
  const [discoverSource, setDiscoverSource] = useState<'sample_snapshot' | 'live_api' | 'json_upload'>(
    'sample_snapshot'
  );
  const [uploadedJsonText, setUploadedJsonText] = useState('');
  const [discoveryResult, setDiscoveryResult] = useState<{
    accountFields: { path: string; sampleValue: string; valueType: string }[];
    resourceFields: { path: string; sampleValue: string; valueType: string }[];
    sampleAccounts: Record<string, unknown>[];
    sampleResources: Record<string, unknown>[];
  } | null>(null);

  // Step 4 Mapping filter
  const [mappingScopeTab, setMappingScopeTab] = useState<'account' | 'resource' | 'correlation'>(
    'account'
  );

  // Step 5 Provisioning operation editor + dry-run simulator
  const [activeOp, setActiveOp] = useState<ApiProvisioningOperationDto>('Create Account');
  const [opBodyText, setOpBodyText] = useState<string>('');
  const [opBodyError, setOpBodyError] = useState<string | null>(null);
  const [simProvResult, setSimProvResult] = useState<{
    jobCode: string;
    method: string;
    url: string;
    payload: Record<string, unknown> | null;
    message: string;
  } | null>(null);

  // Step 6 Import Preview / Commit result
  const [previewResult, setPreviewResult] = useState<ApiPreviewImportResponse | null>(null);

  // Load presets once
  useEffect(() => {
    if (dataSourceMode !== 'database') return;
    identraApi
      .listApiPresets()
      .then((res) => setPresets(res.presets))
      .catch(() => {});
  }, [dataSourceMode]);

  // Default selected system
  useEffect(() => {
    if (initialSystemId) {
      setSelectedSystemId(initialSystemId);
      return;
    }
    if (!selectedSystemId && apiSystems.length > 0) {
      setSelectedSystemId(apiSystems[0].id);
    }
  }, [initialSystemId, apiSystems, selectedSystemId]);

  // Load selected system configuration from Postgres
  useEffect(() => {
    if (!selectedSystemId || dataSourceMode !== 'database') return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    setTestResult(null);
    setPreviewResult(null);
    setSimProvResult(null);

    identraApi
      .getApiConfig(selectedSystemId)
      .then((res) => {
        if (!active) return;
        setSystemMeta(res.system);
        setSecretsMeta(res.secretsMeta ?? []);
        setConfig(res.resolvedConfig);
        setProvisioningMode(res.system.provisioningMode);
        setAuthoritativeSource(res.system.authoritativeSource);
        setCategories(res.categories);
        setMappings(res.mappings);
        setSecretInput('');
        const opCfg = res.resolvedConfig.provisioning.operations['Create Account'];
        setOpBodyText(opCfg?.bodyTemplate ? JSON.stringify(opCfg.bodyTemplate, null, 2) : '');
        setOpBodyError(null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(err instanceof Error ? err.message : 'Failed to load API connector config');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedSystemId, dataSourceMode]);

  // Sync JSON textarea when switching active provisioning operation
  useEffect(() => {
    if (!config) return;
    const opCfg = config.provisioning.operations[activeOp];
    setOpBodyText(opCfg?.bodyTemplate ? JSON.stringify(opCfg.bodyTemplate, null, 2) : '');
    setOpBodyError(null);
  }, [activeOp, config?.presetId]);

  const activeSecretKey = useMemo(() => {
    if (!config) return 'api_key';
    if (config.auth.type === 'oauth2_client_credentials') return 'client_secret';
    if (config.auth.type === 'bearer') return 'bearer_token';
    if (config.auth.type === 'basic') return 'basic_password';
    return 'api_key';
  }, [config]);

  const parseUploadedPayload = () => {
    if (!uploadedJsonText.trim()) return undefined;
    try {
      const parsed = JSON.parse(uploadedJsonText);
      if (Array.isArray(parsed)) {
        return { accounts: parsed as Record<string, unknown>[], resources: [] };
      }
      return {
        accounts: Array.isArray(parsed.accounts)
          ? parsed.accounts
          : Array.isArray(parsed.value)
            ? parsed.value
            : Array.isArray(parsed.Resources)
              ? parsed.Resources
              : [],
        resources: Array.isArray(parsed.resources) ? parsed.resources : [],
        assignments: Array.isArray(parsed.assignments) ? parsed.assignments : [],
      };
    } catch {
      throw new Error('Uploaded JSON payload is not valid JSON.');
    }
  };

  const handleCreateSystem = async () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    const preset = presets.find((p) => p.id === newPresetId);
    setBusyMsg('Creating API connector in PostgreSQL...');
    setErrorMsg(null);
    try {
      const created = await identraApi.createSystem({
        name: trimmed,
        description: preset?.subtitle ?? 'REST API / SCIM 2.0 Integration',
        connectorType: newPresetId,
        category: preset?.defaultCategory ?? 'SaaS',
        tier: newPresetId === 'entra-id' ? 'Tier-0' : 'Tier-1',
        environment: 'Production',
        provisioningMode: 'Simulation Mode (Dry-Run)',
        owner: newOwner.trim() || 'IAM Operations',
        configJson: (preset?.config ?? {}) as unknown as Record<string, unknown>,
      });
      await hydrateFromDatabase();
      setSelectedSystemId(created.system.id);
      setCreatingNew(false);
      setNewName('');
      setStep(1);
      setInfoMsg(`Created ${created.system.name} (${created.system.code}) in Simulation Mode.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create system');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleSaveConfig = async (silent = false) => {
    if (!selectedSystemId || !config) return false;
    setBusyMsg('Encrypting secrets & saving configuration...');
    setErrorMsg(null);
    try {
      const secretsToSave = secretInput.trim()
        ? [{ key: activeSecretKey, value: secretInput.trim() }]
        : [];
      await identraApi.saveApiConfig(selectedSystemId, {
        configJson: config as unknown as Record<string, unknown>,
        provisioningMode,
        authoritativeSource,
        secrets: secretsToSave,
        categories,
        mappings,
      });
      setSecretInput('');
      const reloaded = await identraApi.getApiConfig(selectedSystemId);
      setSecretsMeta(reloaded.secretsMeta ?? []);
      setSystemMeta(reloaded.system);
      await hydrateFromDatabase();
      if (!silent) {
        setInfoMsg('Configuration, vault secrets, categories, mappings, and provisioning ops saved to PostgreSQL.');
      }
      return true;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save configuration');
      return false;
    } finally {
      setBusyMsg(null);
    }
  };

  const handleTestConnection = async () => {
    if (!selectedSystemId || !config) return;
    setBusyMsg('Testing authenticated HTTPS connection...');
    setErrorMsg(null);
    setTestResult(null);
    try {
      const overrideSecrets = secretInput.trim()
        ? { [activeSecretKey]: secretInput.trim() }
        : undefined;
      const res = await identraApi.testSystem(selectedSystemId, {
        overrideConfig: config as unknown as Record<string, unknown>,
        overrideSecrets,
      });
      setTestResult(res.result);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleDiscoverSchema = async (mode: 'sample_snapshot' | 'live_api' | 'json_upload') => {
    if (!selectedSystemId || !config) return;
    setBusyMsg(`Discovering JSON schema (${mode})...`);
    setErrorMsg(null);
    try {
      const uploadedPayload = mode === 'json_upload' ? parseUploadedPayload() : undefined;
      const res = await identraApi.discoverApiSchema(selectedSystemId, {
        sourceMode: mode,
        overrideConfig: config as unknown as Record<string, unknown>,
        uploadedPayload,
      });
      setDiscoverSource(mode);
      setDiscoveryResult(res);
      setInfoMsg(
        `Discovered ${res.accountFields.length} account JSONPaths and ${res.resourceFields.length} resource JSONPaths.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Schema discovery failed');
    } finally {
      setBusyMsg(null);
    }
  };

  const handleSimulateProvisioning = async () => {
    if (!selectedSystemId || !config) return;
    const saved = await handleSaveConfig(true);
    if (!saved) return;
    setBusyMsg(`Simulating ${activeOp} HTTP payload...`);
    setErrorMsg(null);
    try {
      const res = await identraApi.createProvisioningJob({
        systemId: selectedSystemId,
        operation: activeOp,
        identityOverride: {
          displayName: 'Marcus Sterling',
          firstName: 'Marcus',
          lastName: 'Sterling',
          email: 'marcus.sterling@identra-corp.io',
          upn: 'msterling@corp.identra.net',
          employeeNumber: 'EMP-10001',
          department: 'Engineering',
          title: 'VP Engineering',
        },
        accountExternalIdOverride: 'demo-ext-acc-001',
        resourceExternalIdOverride: 'demo-ext-grp-001',
        targetObjectName:
          activeOp === 'Grant Entitlement' || activeOp === 'Revoke Entitlement'
            ? 'SG-Engineering-Prod'
            : 'msterling@corp.identra.net',
        triggeredBy: 'API Onboarding Studio Dry-Run Test',
        forceDryRun: true,
      });
      setSimProvResult({
        jobCode: res.job.jobCode,
        method: res.job.requestMethod,
        url: res.job.requestUrl,
        payload: res.job.requestPayloadJson ?? null,
        message: res.message,
      });
      await hydrateFromDatabase();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Provisioning simulation failed');
    } finally {
      setBusyMsg(null);
    }
  };

  const handlePreviewOrCommitImport = async (commit: boolean) => {
    if (!selectedSystemId || !config) return;
    if (commit) {
      const ok = await handleSaveConfig(true);
      if (!ok) return;
    }
    setBusyMsg(commit ? 'Committing import to PostgreSQL...' : 'Running dry-run import preview...');
    setErrorMsg(null);
    try {
      const uploadedPayload = discoverSource === 'json_upload' ? parseUploadedPayload() : undefined;
      const payload = {
        sourceMode: discoverSource,
        uploadedPayload,
        overrideConfig: config as unknown as Record<string, unknown>,
        overrideCategories: categories,
        overrideMappings: mappings,
      };
      const res = commit
        ? await identraApi.commitApiImport(selectedSystemId, payload)
        : await identraApi.previewApiImport(selectedSystemId, payload);
      setPreviewResult(res);
      if (commit) {
        await hydrateFromDatabase();
        setInfoMsg(
          `Committed ${res.summary.accounts} accounts, ${res.summary.resources} resources, and ${res.summary.assignments} assignments (${res.runCode}) to PostgreSQL!`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Import operation failed');
    } finally {
      setBusyMsg(null);
    }
  };

  const applyOpBodyChange = (nextText: string) => {
    setOpBodyText(nextText);
    if (!config) return;
    if (!nextText.trim()) {
      setOpBodyError(null);
      setConfig({
        ...config,
        provisioning: {
          operations: {
            ...config.provisioning.operations,
            [activeOp]: { ...config.provisioning.operations[activeOp], bodyTemplate: null },
          },
        },
      });
      return;
    }
    try {
      const parsed = JSON.parse(nextText);
      setOpBodyError(null);
      setConfig({
        ...config,
        provisioning: {
          operations: {
            ...config.provisioning.operations,
            [activeOp]: { ...config.provisioning.operations[activeOp], bodyTemplate: parsed },
          },
        },
      });
    } catch {
      setOpBodyError('Invalid JSON template');
    }
  };

  if (dataSourceMode !== 'database') {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          PostgreSQL Live Mode Required
        </div>
        <p className="mt-1 text-xs text-amber-800">
          Connect your Supabase or local PostgreSQL database (`DATABASE_URL` or `IDENTRA_POSTGRES_URL`) to configure encrypted vault credentials, run live Entra ID / SCIM 2.0 / REST API imports, and persist outbound provisioning jobs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Studio Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7] ring-1 ring-sky-200">
            <Cloud className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base font-extrabold text-[#0F172A]">
                Entra ID, SCIM 2.0 & REST API Onboarding Studio
              </h2>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                Imports + Provisioning
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Configure Microsoft Graph, SCIM 2.0 apps, and Custom REST APIs with AES-256-GCM vault auth, JSONPath categorization, and Dry-Run/Live provisioning.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select API connector"
            value={selectedSystemId}
            onChange={(e) => {
              setSelectedSystemId(e.target.value);
              setCreatingNew(false);
            }}
            className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
          >
            {apiSystems.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.connectorType.toUpperCase()})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setCreatingNew((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New API / Entra / SCIM System</span>
          </button>

          <button
            type="button"
            disabled={!config || Boolean(busyMsg)}
            onClick={() => void handleSaveConfig(false)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0284C7] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>Save to Postgres</span>
          </button>
        </div>
      </div>

      {/* Inline New Connector Creator */}
      {creatingNew && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0F172A]">
              Onboard New Cloud / API Integration
            </h3>
            <button
              type="button"
              onClick={() => setCreatingNew(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Cancel
            </button>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            {(
              [
                {
                  id: 'entra-id',
                  label: 'Microsoft Entra ID / Graph',
                  desc: 'OAuth 2.0 Client Credentials · Users, Groups, Tier-0 Roles, Licenses & Graph Provisioning',
                },
                {
                  id: 'scim',
                  label: 'SCIM 2.0 Application',
                  desc: 'RFC 7643/7644 · Slack, GitHub, Salesforce, Snowflake, Atlassian, Okta & PatchOp writes',
                },
                {
                  id: 'rest-api',
                  label: 'Custom REST API / HRIS',
                  desc: 'OAuth2 / Bearer / API Key / Basic · Declarative JSONPath imports & custom HTTP provisioning',
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setNewPresetId(opt.id)}
                className={cn(
                  'cursor-pointer rounded-xl border p-3.5 text-left transition-all',
                  newPresetId === opt.id
                    ? 'border-[#0EA5E9] bg-white ring-2 ring-sky-200'
                    : 'border-slate-200 bg-white/70 hover:border-slate-300'
                )}
              >
                <div className="text-xs font-bold text-[#0F172A]">{opt.label}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{opt.desc}</p>
              </button>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                Integration Name
              </label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Prod Entra ID Tenant, GitHub Enterprise SCIM, BambooHR REST..."
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
              />
            </div>
            <div className="w-48">
              <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                System Owner
              </label>
              <input
                type="text"
                value={newOwner}
                onChange={(e) => setNewOwner(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={!newName.trim() || Boolean(busyMsg)}
              onClick={() => void handleCreateSystem()}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Create & Configure
            </button>
          </div>
        </div>
      )}

      {/* Alerts / Busy Indicator */}
      {busyMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-[#0284C7]">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>{busyMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}
      {infoMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{infoMsg}</span>
        </div>
      )}

      {/* 6-Step Progress Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = step === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={cn(
                'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-all',
                active
                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7] shadow-2xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-lg font-mono text-[10px] font-bold',
                  active ? 'bg-[#0EA5E9] text-white' : 'bg-slate-100 text-slate-500'
                )}
              >
                {s.id}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1 truncate text-[11px] font-bold">
                  <Icon className="h-3 w-3 shrink-0" />
                  <span className="truncate">{s.title}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {loading || !config || !systemMeta ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12 text-xs text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0EA5E9]" />
          Loading connector configuration from PostgreSQL...
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {/* STEP 1: PRESET, AUTH & ENCRYPTED VAULT */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    1. Connection Endpoint, Authentication & AES-256-GCM Vault
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Credentials are encrypted server-side with per-row IV + AAD binding (`system_secrets`) and never returned in plaintext.
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-600">
                  {systemMeta.code} · {systemMeta.connectorType.toUpperCase()}
                </span>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Base HTTPS API URL
                  </label>
                  <input
                    type="url"
                    value={config.baseUrl}
                    onChange={(e) => setConfig({ ...config, baseUrl: e.target.value })}
                    placeholder="https://graph.microsoft.com/v1.0"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Connection Health Test Endpoint
                  </label>
                  <input
                    type="text"
                    value={config.testEndpointPath}
                    onChange={(e) => setConfig({ ...config, testEndpointPath: e.target.value })}
                    placeholder="/organization?$top=1 or /Users?count=1"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Authentication Scheme
                  </label>
                  <select
                    value={config.auth.type}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        auth: {
                          ...config.auth,
                          type: e.target.value as ApiConnectorConfigDto['auth']['type'],
                        },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                  >
                    <option value="oauth2_client_credentials">OAuth 2.0 Client Credentials (Entra ID / Graph / SaaS)</option>
                    <option value="bearer">Bearer Token (SCIM 2.0 / Okta / GitHub / Slack)</option>
                    <option value="api_key_header">API Key in Custom Header</option>
                    <option value="api_key_query">API Key in Query Parameter</option>
                    <option value="basic">HTTP Basic Auth</option>
                    <option value="none">None (Public Test Endpoint)</option>
                  </select>
                </div>

                {config.auth.type === 'oauth2_client_credentials' && (
                  <>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Microsoft Entra Tenant ID (GUID or domain)
                      </label>
                      <input
                        type="text"
                        value={config.auth.entraTenantId ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            auth: { ...config.auth, entraTenantId: e.target.value },
                          })
                        }
                        placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        OAuth 2.0 Token URL (auto-filled for Entra Tenant ID)
                      </label>
                      <input
                        type="url"
                        value={config.auth.tokenUrl ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            auth: { ...config.auth, tokenUrl: e.target.value },
                          })
                        }
                        placeholder="https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Application (Client) ID
                      </label>
                      <input
                        type="text"
                        value={config.auth.clientId ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            auth: { ...config.auth, clientId: e.target.value },
                          })
                        }
                        placeholder="App Registration Client ID"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        OAuth 2.0 Scope
                      </label>
                      <input
                        type="text"
                        value={config.auth.scope ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            auth: { ...config.auth, scope: e.target.value },
                          })
                        }
                        placeholder="https://graph.microsoft.com/.default"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </>
                )}

                {config.auth.type === 'api_key_header' && (
                  <>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Header Name
                      </label>
                      <input
                        type="text"
                        value={config.auth.headerName ?? 'X-API-Key'}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            auth: { ...config.auth, headerName: e.target.value },
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Optional Prefix (e.g. &quot;SSWS &quot; or &quot;Token &quot;)
                      </label>
                      <input
                        type="text"
                        value={config.auth.headerPrefix ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            auth: { ...config.auth, headerPrefix: e.target.value },
                          })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </>
                )}

                {config.auth.type === 'api_key_query' && (
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Query Parameter Name
                    </label>
                    <input
                      type="text"
                      value={config.auth.queryParamName ?? 'api_key'}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          auth: { ...config.auth, queryParamName: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                    />
                  </div>
                )}

                {config.auth.type === 'basic' && (
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Basic Auth Username
                    </label>
                    <input
                      type="text"
                      value={config.auth.username ?? ''}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          auth: { ...config.auth, username: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                    />
                  </div>
                )}

                {config.auth.type !== 'none' && (
                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between">
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Vaulted Secret ({activeSecretKey}) — Leave Blank to Keep Existing Encrypted Secret
                      </label>
                      {secretsMeta?.find((s) => s.secretKey === activeSecretKey) && (
                        <span className="font-mono text-[10px] font-semibold text-emerald-700">
                          Stored in Vault:{' '}
                          {secretsMeta.find((s) => s.secretKey === activeSecretKey)?.maskedPreview}
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      autoComplete="new-password"
                      value={secretInput}
                      onChange={(e) => setSecretInput(e.target.value)}
                      placeholder={`Enter new ${activeSecretKey} to encrypt with AES-256-GCM...`}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-[#0F172A]">Live Authenticated Probe:</span> Acquires OAuth2 token / applies vaulted auth and validates the test endpoint through the SSRF guard.
                </div>
                <button
                  type="button"
                  disabled={Boolean(busyMsg)}
                  onClick={() => void handleTestConnection()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Zap className="h-3.5 w-3.5 text-sky-400" />
                  <span>Test Live Connection</span>
                </button>
              </div>

              {testResult && (
                <div
                  className={cn(
                    'rounded-xl border p-4 text-xs',
                    testResult.success
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  )}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>
                      {testResult.success ? 'Connection Verified' : 'Connection Test Failed'} (
                      {testResult.latencyMs}ms{testResult.httpStatus ? ` · HTTP ${testResult.httpStatus}` : ''})
                    </span>
                    {testResult.authSummary && (
                      <span className="font-mono text-[10px] opacity-80">
                        {testResult.authSummary}
                      </span>
                    )}
                  </div>
                  {testResult.endpointTested && (
                    <div className="mt-1 font-mono text-[11px] opacity-80">
                      GET {testResult.endpointTested}
                    </div>
                  )}
                  {testResult.error && <div className="mt-1.5 font-mono text-[11px]">{testResult.error}</div>}
                  {testResult.samplePreview && (
                    <pre className="mt-2 max-h-28 overflow-auto rounded-lg bg-white/80 p-2 font-mono text-[10px] text-slate-700">
                      {testResult.samplePreview}
                    </pre>
                  )}
                </div>
              )}
            </div>
          )}

          {/* STEP 2: IMPORT ENDPOINTS & PAYLOAD DISCOVERY */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    2. Import Endpoints, Pagination & Live JSON Schema Discovery
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Configure Accounts, Resources (Groups/Roles/Licenses), and Assignment extraction paths. Test against live endpoints, uploaded JSON, or built-in sample payloads.
                  </p>
                </div>

                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]">
                  <input
                    type="checkbox"
                    checked={authoritativeSource}
                    onChange={(e) => setAuthoritativeSource(e.target.checked)}
                    className="h-3.5 w-3.5 rounded border-slate-300 accent-[#0EA5E9]"
                  />
                  <span>Authoritative HRIS Source (auto-create Identities)</span>
                </label>
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {/* Accounts Endpoint */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="text-xs font-bold text-[#0F172A]">Accounts Endpoint (Users / Identities)</div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Endpoint Path
                    </label>
                    <input
                      type="text"
                      value={config.importEndpoints.accounts.path}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          importEndpoints: {
                            ...config.importEndpoints,
                            accounts: { ...config.importEndpoints.accounts, path: e.target.value },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        Items JSONPath
                      </label>
                      <input
                        type="text"
                        value={config.importEndpoints.accounts.itemsPath}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            importEndpoints: {
                              ...config.importEndpoints,
                              accounts: {
                                ...config.importEndpoints.accounts,
                                itemsPath: e.target.value,
                              },
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        Pagination
                      </label>
                      <select
                        value={config.importEndpoints.accounts.pagination}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            importEndpoints: {
                              ...config.importEndpoints,
                              accounts: {
                                ...config.importEndpoints.accounts,
                                pagination: e.target.value as ApiConnectorConfigDto['importEndpoints']['accounts']['pagination'],
                              },
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="odata_next_link">OData @odata.nextLink</option>
                        <option value="scim">SCIM 2.0 startIndex</option>
                        <option value="link_header">RFC 5988 Link Header</option>
                        <option value="cursor">Cursor Token</option>
                        <option value="page_offset">Page / Limit</option>
                        <option value="none">Single Page</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        Max Pages
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={config.importEndpoints.accounts.maxPages}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            importEndpoints: {
                              ...config.importEndpoints,
                              accounts: {
                                ...config.importEndpoints.accounts,
                                maxPages: Number(e.target.value) || 50,
                              },
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>

                {/* Resources Endpoint */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="text-xs font-bold text-[#0F172A]">
                    Resources Endpoint (Groups / Roles / Licenses)
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Endpoint Path
                    </label>
                    <input
                      type="text"
                      value={config.importEndpoints.resources.path}
                      onChange={(e) =>
                        setConfig({
                          ...config,
                          importEndpoints: {
                            ...config.importEndpoints,
                            resources: { ...config.importEndpoints.resources, path: e.target.value },
                          },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        Items JSONPath
                      </label>
                      <input
                        type="text"
                        value={config.importEndpoints.resources.itemsPath}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            importEndpoints: {
                              ...config.importEndpoints,
                              resources: {
                                ...config.importEndpoints.resources,
                                itemsPath: e.target.value,
                              },
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        Members Sub-Endpoint (Optional)
                      </label>
                      <input
                        type="text"
                        value={config.importEndpoints.resources.membersSubEndpointPath ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            importEndpoints: {
                              ...config.importEndpoints,
                              resources: {
                                ...config.importEndpoints.resources,
                                membersSubEndpointPath: e.target.value,
                              },
                            },
                          })
                        }
                        placeholder="/groups/{{id}}/members?$select=id"
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Assignment Extraction Paths */}
              <div className="grid gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 md:grid-cols-2">
                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Embedded Account → Resource IDs JSONPath
                  </label>
                  <input
                    type="text"
                    value={config.assignmentDiscovery.accountResourceIdsPath ?? ''}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        assignmentDiscovery: {
                          ...config.assignmentDiscovery,
                          accountResourceIdsPath: e.target.value,
                        },
                      })
                    }
                    placeholder="assignedLicenses[*].skuId or groups[*].value"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Embedded Resource → Member Account IDs JSONPath
                  </label>
                  <input
                    type="text"
                    value={config.assignmentDiscovery.resourceMemberIdsPath ?? ''}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        assignmentDiscovery: {
                          ...config.assignmentDiscovery,
                          resourceMemberIdsPath: e.target.value,
                        },
                      })
                    }
                    placeholder="_members[*].id or members[*].value"
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                  />
                </div>
              </div>

              {/* Discovery Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={Boolean(busyMsg)}
                  onClick={() => void handleDiscoverSchema('live_api')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Globe className="h-3.5 w-3.5 text-sky-400" />
                  <span>Discover Live API Schema</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(busyMsg)}
                  onClick={() => void handleDiscoverSchema('sample_snapshot')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-[#0EA5E9]" />
                  <span>Load Built-In {config.presetId.toUpperCase()} Sample</span>
                </button>
                <button
                  type="button"
                  disabled={!uploadedJsonText.trim() || Boolean(busyMsg)}
                  onClick={() => void handleDiscoverSchema('json_upload')}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7] disabled:opacity-40"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Parse Pasted JSON</span>
                </button>
              </div>

              <div>
                <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                  Optional Raw JSON Payload Paste ({'{ "accounts": [...], "resources": [...] }'})
                </label>
                <textarea
                  rows={3}
                  value={uploadedJsonText}
                  onChange={(e) => setUploadedJsonText(e.target.value)}
                  placeholder='Paste sample JSON export from Microsoft Graph, SCIM /Users, or custom REST API...'
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-2.5 font-mono text-[11px] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>

              {discoveryResult && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="mb-2 text-xs font-bold text-[#0F172A]">
                      Discovered Account JSONPaths ({discoveryResult.accountFields.length})
                    </div>
                    <div className="max-h-48 space-y-1 overflow-auto font-mono text-[11px]">
                      {discoveryResult.accountFields.map((f) => (
                        <div
                          key={f.path}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-2 py-1"
                        >
                          <span className="font-semibold text-[#0284C7]">{f.path}</span>
                          <span className="truncate text-slate-500">{f.sampleValue}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <div className="mb-2 text-xs font-bold text-[#0F172A]">
                      Discovered Resource JSONPaths ({discoveryResult.resourceFields.length})
                    </div>
                    <div className="max-h-48 space-y-1 overflow-auto font-mono text-[11px]">
                      {discoveryResult.resourceFields.map((f) => (
                        <div
                          key={f.path}
                          className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-2 py-1"
                        >
                          <span className="font-semibold text-emerald-700">{f.path}</span>
                          <span className="truncate text-slate-500">{f.sampleValue}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: OBJECT CATEGORIZATION RULES */}
          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    3. JSONPath Object Categorization Rules (Priority First-Match)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Classify incoming Entra/SCIM/REST objects into Member Users, B2B Guests, Privileged Admins, Service Accounts, Security Groups, Directory Roles, License SKUs, or Ignored.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCategories((prev) => [
                      ...prev,
                      {
                        priority: (prev[prev.length - 1]?.priority ?? 100) + 10,
                        name: 'Custom API Rule',
                        description: '',
                        ldapObjectClass: 'user',
                        predicatesJson: [{ attribute: 'userType', operator: 'equals', value: '' }],
                        targetEntity: 'account',
                        categoryCode: 'human_user',
                        defaultSensitivity: 'Standard',
                        autoCreateIdentity: false,
                        enabled: true,
                      },
                    ])
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Category Rule
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Prio</th>
                      <th className="px-3 py-2.5">Rule Name</th>
                      <th className="px-3 py-2.5">Object Type</th>
                      <th className="px-3 py-2.5">JSONPath Predicate</th>
                      <th className="px-3 py-2.5">Target Entity</th>
                      <th className="px-3 py-2.5">Category Code</th>
                      <th className="px-3 py-2.5">Sensitivity</th>
                      <th className="px-3 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {categories.map((cat, idx) => {
                      const firstPred = cat.predicatesJson[0];
                      return (
                        <tr key={`${cat.name}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2">
                            <input
                              type="number"
                              value={cat.priority}
                              onChange={(e) => {
                                const next = [...categories];
                                next[idx] = { ...cat, priority: Number(e.target.value) || 10 };
                                setCategories(next);
                              }}
                              className="w-14 rounded-lg border border-slate-200 px-1.5 py-1 font-mono text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={cat.name}
                              onChange={(e) => {
                                const next = [...categories];
                                next[idx] = { ...cat, name: e.target.value };
                                setCategories(next);
                              }}
                              className="w-44 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={cat.ldapObjectClass}
                              onChange={(e) => {
                                const next = [...categories];
                                next[idx] = { ...cat, ldapObjectClass: e.target.value };
                                setCategories(next);
                              }}
                              className="w-24 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-1">
                              <input
                                type="text"
                                value={firstPred?.attribute ?? ''}
                                placeholder="(match all)"
                                onChange={(e) => {
                                  const next = [...categories];
                                  const attr = e.target.value;
                                  next[idx] = {
                                    ...cat,
                                    predicatesJson: attr
                                      ? [
                                          {
                                            attribute: attr,
                                            operator: firstPred?.operator ?? 'equals',
                                            value: firstPred?.value ?? '',
                                          },
                                        ]
                                      : [],
                                  };
                                  setCategories(next);
                                }}
                                className="w-32 rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px]"
                              />
                              {firstPred && (
                                <>
                                  <select
                                    value={firstPred.operator}
                                    onChange={(e) => {
                                      const next = [...categories];
                                      next[idx] = {
                                        ...cat,
                                        predicatesJson: [
                                          {
                                            ...firstPred,
                                            operator: e.target
                                              .value as AdCategoryRuleDto['predicatesJson'][number]['operator'],
                                          },
                                        ],
                                      };
                                      setCategories(next);
                                    }}
                                    className="rounded-lg border border-slate-200 px-1.5 py-1 text-[11px]"
                                  >
                                    <option value="equals">==</option>
                                    <option value="not_equals">!=</option>
                                    <option value="contains">contains</option>
                                    <option value="starts_with">starts</option>
                                    <option value="exists">exists</option>
                                    <option value="regex">regex</option>
                                  </select>
                                  <input
                                    type="text"
                                    value={firstPred.value ?? ''}
                                    onChange={(e) => {
                                      const next = [...categories];
                                      next[idx] = {
                                        ...cat,
                                        predicatesJson: [
                                          { ...firstPred, value: e.target.value },
                                        ],
                                      };
                                      setCategories(next);
                                    }}
                                    className="w-24 rounded-lg border border-slate-200 px-2 py-1 font-mono text-[11px]"
                                  />
                                </>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={cat.targetEntity}
                              onChange={(e) => {
                                const next = [...categories];
                                next[idx] = {
                                  ...cat,
                                  targetEntity: e.target
                                    .value as AdCategoryRuleDto['targetEntity'],
                                };
                                setCategories(next);
                              }}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                            >
                              <option value="account">account</option>
                              <option value="resource">resource</option>
                              <option value="ignore">ignore</option>
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={cat.categoryCode}
                              onChange={(e) => {
                                const next = [...categories];
                                next[idx] = { ...cat, categoryCode: e.target.value };
                                setCategories(next);
                              }}
                              className="w-28 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={cat.defaultSensitivity}
                              onChange={(e) => {
                                const next = [...categories];
                                next[idx] = { ...cat, defaultSensitivity: e.target.value };
                                setCategories(next);
                              }}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                            >
                              <option value="Standard">Standard</option>
                              <option value="High">High</option>
                              <option value="Critical">Critical</option>
                            </select>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setCategories((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 4: INBOUND & OUTBOUND ATTRIBUTE MAPPINGS */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    4. Inbound & Outbound Attribute Mappings
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Map JSONPaths to IDENTRA canonical fields. Bidirectional and Outbound rules automatically drive attribute diffs in Provisioning Engine.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {(['account', 'resource', 'correlation'] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => setMappingScopeTab(sc)}
                      className={cn(
                        'cursor-pointer rounded-full px-3 py-1 text-xs font-semibold capitalize',
                        mappingScopeTab === sc
                          ? 'bg-[#0EA5E9] text-white'
                          : 'border border-slate-200 bg-white text-slate-600'
                      )}
                    >
                      {sc}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setMappings((prev) => [
                        ...prev,
                        {
                          mappingScope: mappingScopeTab,
                          sourceAttribute: 'department',
                          targetField: 'department',
                          direction: 'bidirectional',
                          transformExpr: 'direct',
                          priority: 95,
                          isAnchor: false,
                          isSensitive: false,
                          required: false,
                        },
                      ])
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Mapping
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F8FAFC] font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    <tr>
                      <th className="px-3 py-2.5">Target JSONPath (API)</th>
                      <th className="px-3 py-2.5">IDENTRA Field</th>
                      <th className="px-3 py-2.5">Direction</th>
                      <th className="px-3 py-2.5">Transform</th>
                      <th className="px-3 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {mappings
                      .map((m, idx) => ({ m, idx }))
                      .filter(({ m }) => m.mappingScope === mappingScopeTab)
                      .map(({ m, idx }) => (
                        <tr key={`${m.sourceAttribute}-${idx}`} className="hover:bg-slate-50/70">
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={m.sourceAttribute}
                              onChange={(e) => {
                                const next = [...mappings];
                                next[idx] = { ...m, sourceAttribute: e.target.value };
                                setMappings(next);
                              }}
                              className="w-56 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <input
                              type="text"
                              value={m.targetField}
                              onChange={(e) => {
                                const next = [...mappings];
                                next[idx] = { ...m, targetField: e.target.value };
                                setMappings(next);
                              }}
                              className="w-40 rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs"
                            />
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={m.direction}
                              onChange={(e) => {
                                const next = [...mappings];
                                next[idx] = {
                                  ...m,
                                  direction: e.target.value as AdMappingRuleDto['direction'],
                                };
                                setMappings(next);
                              }}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-xs"
                            >
                              <option value="inbound">Inbound (Import)</option>
                              <option value="bidirectional">Bidirectional</option>
                              <option value="outbound">Outbound (Provision)</option>
                            </select>
                          </td>
                          <td className="px-3 py-2">
                            <select
                              value={m.transformExpr}
                              onChange={(e) => {
                                const next = [...mappings];
                                next[idx] = { ...m, transformExpr: e.target.value };
                                setMappings(next);
                              }}
                              className="rounded-lg border border-slate-200 px-2 py-1 font-mono text-xs"
                            >
                              <option value="direct">direct</option>
                              <option value="lowercase">lowercase</option>
                              <option value="uppercase">uppercase</option>
                              <option value="boolean_status">boolean_status</option>
                              <option value="iso_date">iso_date</option>
                              <option value="first_item">first_item</option>
                              <option value="join_comma">join_comma</option>
                            </select>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setMappings((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* STEP 5: OUTBOUND PROVISIONING OPERATIONS & SAFETY MODE */}
          {step === 5 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    5. Outbound Provisioning Operations & Execution Safety Gate
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Customize the HTTP Method, Path template, and JSON Payload for every lifecycle operation. Supports Microsoft Graph `$ref`, RFC 7644 SCIM `PatchOp`, and custom REST bodies.
                  </p>
                </div>

                <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] p-1">
                  {(
                    [
                      'Read-Only Import',
                      'Simulation Mode (Dry-Run)',
                      'Live Target Write',
                    ] as const
                  ).map((modeOpt) => (
                    <button
                      key={modeOpt}
                      type="button"
                      onClick={() => setProvisioningMode(modeOpt)}
                      className={cn(
                        'cursor-pointer rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-all',
                        provisioningMode === modeOpt
                          ? modeOpt === 'Live Target Write'
                            ? 'bg-emerald-600 text-white'
                            : modeOpt === 'Simulation Mode (Dry-Run)'
                              ? 'bg-amber-500 text-white'
                              : 'bg-slate-700 text-white'
                          : 'text-slate-600 hover:text-[#0F172A]'
                      )}
                    >
                      {modeOpt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-12">
                {/* Operation selector rail */}
                <div className="space-y-1.5 lg:col-span-4">
                  {ALL_PROVISIONING_OPS.map((op) => {
                    const opCfg = config.provisioning.operations[op];
                    const active = activeOp === op;
                    return (
                      <button
                        key={op}
                        type="button"
                        onClick={() => setActiveOp(op)}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-left text-xs transition-all',
                          active
                            ? 'border-[#0EA5E9] bg-sky-50 font-semibold text-[#0284C7]'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        )}
                      >
                        <span>{op}</span>
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-600">
                          {opCfg?.method ?? 'POST'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected operation template editor */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 lg:col-span-8">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-[#0F172A]">{activeOp}</div>
                      <div className="text-[11px] text-slate-500">
                        {config.provisioning.operations[activeOp]?.description}
                      </div>
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={config.provisioning.operations[activeOp]?.enabled ?? true}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            provisioning: {
                              operations: {
                                ...config.provisioning.operations,
                                [activeOp]: {
                                  ...config.provisioning.operations[activeOp],
                                  enabled: e.target.checked,
                                },
                              },
                            },
                          })
                        }
                        className="accent-[#0EA5E9]"
                      />
                      Enabled
                    </label>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-4">
                    <div>
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        HTTP Method
                      </label>
                      <select
                        value={config.provisioning.operations[activeOp]?.method ?? 'POST'}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            provisioning: {
                              operations: {
                                ...config.provisioning.operations,
                                [activeOp]: {
                                  ...config.provisioning.operations[activeOp],
                                  method: e.target.value as 'POST' | 'PUT' | 'PATCH' | 'DELETE',
                                },
                              },
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs font-bold"
                      >
                        <option value="POST">POST</option>
                        <option value="PATCH">PATCH</option>
                        <option value="PUT">PUT</option>
                        <option value="DELETE">DELETE</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        Path Template (placeholders: {'{{account.externalId}}'}, {'{{resource.externalId}}'})
                      </label>
                      <input
                        type="text"
                        value={config.provisioning.operations[activeOp]?.pathTemplate ?? ''}
                        onChange={(e) =>
                          setConfig({
                            ...config,
                            provisioning: {
                              operations: {
                                ...config.provisioning.operations,
                                [activeOp]: {
                                  ...config.provisioning.operations[activeOp],
                                  pathTemplate: e.target.value,
                                },
                              },
                            },
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <label className="block font-mono text-[10px] text-slate-500 uppercase">
                        JSON Body Template (leave empty for DELETE)
                      </label>
                      {opBodyError && (
                        <span className="text-[11px] font-semibold text-rose-600">
                          {opBodyError}
                        </span>
                      )}
                    </div>
                    <textarea
                      rows={9}
                      value={opBodyText}
                      onChange={(e) => applyOpBodyChange(e.target.value)}
                      placeholder="{}"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white p-3 font-mono text-[11px] text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="font-mono text-[10px] text-slate-500">
                      Available tokens: {'{{identity.displayName}}'}, {'{{identity.email}}'}, {'{{identity.upn}}'}, {'{{account.externalId}}'}, {'{{resource.externalId}}'}
                    </span>
                    <button
                      type="button"
                      disabled={Boolean(busyMsg) || Boolean(opBodyError)}
                      onClick={() => void handleSimulateProvisioning()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-600 disabled:opacity-50"
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      <span>Test Dry-Run Provisioning</span>
                    </button>
                  </div>

                  {simProvResult && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <div className="flex items-center justify-between font-bold">
                        <span>Staged Job {simProvResult.jobCode} (Simulation Mode)</span>
                        <span className="font-mono text-[10px]">
                          {simProvResult.method} {simProvResult.url}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px]">{simProvResult.message}</p>
                      {simProvResult.payload && (
                        <pre className="mt-2 max-h-40 overflow-auto rounded-lg bg-white p-2 font-mono text-[10px] text-slate-700">
                          {JSON.stringify(simProvResult.payload, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: DRY-RUN IMPORT PREVIEW & COMMIT */}
          {step === 6 && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0F172A]">
                    6. Dry-Run Import Preview & Commit to PostgreSQL
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Validate categorized accounts, correlated vs. orphaned counts, resources, and assignments before committing into PostgreSQL.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={discoverSource}
                    onChange={(e) =>
                      setDiscoverSource(
                        e.target.value as 'sample_snapshot' | 'live_api' | 'json_upload'
                      )
                    }
                    className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="sample_snapshot">Source: Built-In Sample Snapshot</option>
                    <option value="live_api">Source: Live Authenticated API</option>
                    <option value="json_upload">Source: Pasted JSON Upload (Step 2)</option>
                  </select>

                  <button
                    type="button"
                    disabled={Boolean(busyMsg)}
                    onClick={() => void handlePreviewOrCommitImport(false)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Run Dry-Run Preview</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(busyMsg)}
                    onClick={() => void handlePreviewOrCommitImport(true)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Commit Import to PostgreSQL</span>
                  </button>
                </div>
              </div>

              {previewResult ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      { label: 'Accounts', val: previewResult.summary.accounts, tone: 'text-[#0284C7]' },
                      { label: 'Correlated', val: previewResult.summary.correlatedAccounts, tone: 'text-emerald-600' },
                      { label: 'Orphaned', val: previewResult.summary.orphanedAccounts, tone: 'text-rose-600' },
                      { label: 'Resources', val: previewResult.summary.resources, tone: 'text-indigo-600' },
                      { label: 'Assignments', val: previewResult.summary.assignments, tone: 'text-[#0F172A]' },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                        <div className="font-mono text-[10px] font-semibold text-slate-500 uppercase">
                          {stat.label}
                        </div>
                        <div className={cn('mt-1 font-display text-xl font-extrabold', stat.tone)}>
                          {stat.val}
                        </div>
                      </div>
                    ))}
                  </div>

                  {previewResult.warnings.length > 0 && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                      <div className="font-bold">Import Warnings ({previewResult.warnings.length})</div>
                      <ul className="mt-1 list-disc pl-4">
                        {previewResult.warnings.map((w, i) => (
                          <li key={i}>{w}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="mb-2 text-xs font-bold text-[#0F172A]">
                        Categorized Accounts Preview ({previewResult.sampleAccounts.length})
                      </div>
                      <div className="max-h-56 space-y-1.5 overflow-auto text-xs">
                        {previewResult.sampleAccounts.map((a) => (
                          <div
                            key={a.externalId}
                            className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-2"
                          >
                            <div>
                              <div className="font-semibold text-[#0F172A]">{a.displayName}</div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {a.accountName} · {a.accountCategory}
                              </div>
                            </div>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                                a.correlationState === 'correlated'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              )}
                            >
                              {a.correlationState}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 p-3">
                      <div className="mb-2 text-xs font-bold text-[#0F172A]">
                        Resources & Entitlements Preview ({previewResult.sampleResources.length})
                      </div>
                      <div className="max-h-56 space-y-1.5 overflow-auto text-xs">
                        {previewResult.sampleResources.map((r) => (
                          <div
                            key={r.externalId}
                            className="flex items-center justify-between rounded-lg bg-[#F8FAFC] px-2.5 py-2"
                          >
                            <div>
                              <div className="font-semibold text-[#0F172A]">{r.name}</div>
                              <div className="font-mono text-[10px] text-slate-500">
                                {r.resourceType} · {r.memberCount} member(s)
                              </div>
                            </div>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                                r.isPrivileged
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-sky-50 text-[#0284C7]'
                              )}
                            >
                              {r.sensitivity}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-10 text-center">
                  <ShieldCheck className="h-8 w-8 text-[#0EA5E9]" />
                  <p className="mt-2 text-xs font-semibold text-[#0F172A]">
                    Ready to preview or commit your {systemMeta.name} import
                  </p>
                  <p className="mt-1 max-w-md text-[11px] text-slate-500">
                    Click &ldquo;Run Dry-Run Preview&rdquo; to inspect categorized accounts, resources, and memberships first, or &ldquo;Commit Import to PostgreSQL&rdquo; to hydrate the live console.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              Previous Step
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSaveConfig(false)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Save Progress
              </button>
              {step < 6 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(6, s + 1))}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <span>Next Step</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
