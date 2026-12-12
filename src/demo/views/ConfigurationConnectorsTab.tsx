import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Link2,
  Lock,
  Play,
  Plus,
  RefreshCw,
  Save,
  Server,
  Settings2,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
} from 'lucide-react';
import {
  CONNECTOR_TYPE_CATALOG,
  buildConnectorTemplate,
  getConnectorMeta,
  maskConnectionString,
  maskSecretValue,
  type ConnectorEndpointDef,
  type ConnectorTypeId,
  type DemoConnectorConfig,
  type MappingDirection,
  type PowerShellOperationKey,
} from '@/data/connectorCatalogData';
import { Dialog, Switch, Tabs } from '@/components/ui/Primitives';
import { ActiveDirectoryOnboardingWizard } from '@/demo/views/ActiveDirectoryOnboardingWizard';
import { ApiSystemOnboardingWizard } from '@/demo/views/ApiSystemOnboardingWizard';
import { PowerShellPocPanel } from '@/demo/views/PowerShellPocPanel';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

const PS_SCRIPT_KEYS: { key: PowerShellOperationKey; label: string }[] = [
  { key: 'test', label: 'Test-Connection.ps1' },
  { key: 'import', label: 'Get-Accounts.ps1' },
  { key: 'create', label: 'New-Account.ps1' },
  { key: 'update', label: 'Set-Account.ps1' },
  { key: 'disable', label: 'Disable-Account.ps1' },
  { key: 'entitlement', label: 'Manage-Entitlement.ps1' },
];

export function ConfigurationConnectorsTab() {
  const configuredConnectors = useDemoStore((s) => s.configuredConnectors);
  const addConfiguredConnector = useDemoStore((s) => s.addConfiguredConnector);
  const updateConfiguredConnector = useDemoStore((s) => s.updateConfiguredConnector);
  const deleteConfiguredConnector = useDemoStore((s) => s.deleteConfiguredConnector);
  const testConnectorConnection = useDemoStore((s) => s.testConnectorConnection);
  const addConnectorMapping = useDemoStore((s) => s.addConnectorMapping);
  const updateConnectorMapping = useDemoStore((s) => s.updateConnectorMapping);
  const deleteConnectorMapping = useDemoStore((s) => s.deleteConnectorMapping);
  const addConnectorEndpoint = useDemoStore((s) => s.addConnectorEndpoint);
  const toggleConnectorEndpoint = useDemoStore((s) => s.toggleConnectorEndpoint);
  const updateConnectorScript = useDemoStore((s) => s.updateConnectorScript);
  const logSecretRevealAudit = useDemoStore((s) => s.logSecretRevealAudit);

  const [mode, setMode] = useState<'registry' | 'ad-onboarding' | 'api-onboarding' | 'powershell-poc'>('registry');
  const [typeFilter, setTypeFilter] = useState<'all' | ConnectorTypeId>('all');
  const [selectedId, setSelectedId] = useState<string>(
    configuredConnectors[0]?.id ?? ''
  );
  const [detailTab, setDetailTab] = useState<
    'connection' | 'endpoints' | 'mappings' | 'policies'
  >('connection');

  // Masked secret reveal map (always defaults to hidden/masked)
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [activePsScript, setActivePsScript] = useState<PowerShellOperationKey>('test');

  // New mapping inline draft
  const [newMapIdentity, setNewMapIdentity] = useState('costCenter');
  const [newMapTarget, setNewMapTarget] = useState('CostCenterCode');
  const [newMapDir, setNewMapDir] = useState<MappingDirection>('Outbound (Provision)');
  const [newMapTransform, setNewMapTransform] = useState('upper(costCenter)');
  const [newMapSensitive, setNewMapSensitive] = useState(false);

  // New endpoint inline draft
  const [newEpOp, setNewEpOp] =
    useState<ConnectorEndpointDef['operation']>('Discover Entitlements');
  const [newEpMethod, setNewEpMethod] = useState<ConnectorEndpointDef['method']>('GET');
  const [newEpPath, setNewEpPath] = useState('/api/v2/entitlements');

  // Onboard New App / System Dialog state
  const [onboardOpen, setOnboardOpen] = useState(false);
  const [draftType, setDraftType] = useState<ConnectorTypeId>('powershell');
  const [draftName, setDraftName] = useState('');
  const [draftOwner, setDraftOwner] = useState('Priya Nair');
  const [draftEnv, setDraftEnv] =
    useState<DemoConnectorConfig['environment']>('Production');
  const [draftConnStr, setDraftConnStr] = useState('');
  const [draftSecret, setDraftSecret] = useState('');
  const [revealWizardSecrets, setRevealWizardSecrets] = useState(false);

  const filteredConnectors = useMemo(() => {
    return configuredConnectors.filter(
      (c) => typeFilter === 'all' || c.connectorType === typeFilter
    );
  }, [configuredConnectors, typeFilter]);

  const selected = useMemo(
    () =>
      configuredConnectors.find((c) => c.id === selectedId) ??
      filteredConnectors[0] ??
      configuredConnectors[0] ??
      null,
    [configuredConnectors, filteredConnectors, selectedId]
  );

  const toggleReveal = (key: string, label: string) => {
    const next = !revealedIds[key];
    setRevealedIds((prev) => ({ ...prev, [key]: next }));
    if (next && selected) {
      logSecretRevealAudit(selected.name, label);
    }
  };

  const handleCreateOnboardedSystem = () => {
    const trimmedName = draftName.trim();
    if (!trimmedName) return;
    const created = buildConnectorTemplate(
      draftType,
      trimmedName,
      draftOwner.trim() || 'Priya Nair',
      draftConnStr.trim(),
      draftSecret.trim(),
      draftEnv
    );
    addConfiguredConnector(created);
    setSelectedId(created.id);
    setMode('registry');
    setDetailTab('connection');
    setOnboardOpen(false);
    setDraftName('');
    setDraftConnStr('');
    setDraftSecret('');
    setRevealWizardSecrets(false);
  };

  const handleAddMapping = () => {
    if (!selected || !newMapIdentity.trim() || !newMapTarget.trim()) return;
    addConnectorMapping(selected.id, {
      identityAttribute: newMapIdentity.trim(),
      targetAttribute: newMapTarget.trim(),
      direction: newMapDir,
      transformExpression: newMapTransform.trim() || `direct(${newMapIdentity.trim()})`,
      syncOnCreateOnly: false,
      isSensitive: newMapSensitive,
      required: false,
    });
    setNewMapIdentity('');
    setNewMapTarget('');
    setNewMapTransform('');
    setNewMapSensitive(false);
  };

  const handleAddEndpoint = () => {
    if (!selected || !newEpPath.trim()) return;
    addConnectorEndpoint(selected.id, {
      operation: newEpOp,
      method: newEpMethod,
      pathOrTarget: newEpPath.trim(),
      enabled: true,
    });
    setNewEpPath('');
  };

  return (
    <div className="space-y-5">
      {/* Top Action Bar & Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMode('registry')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all',
              mode === 'registry'
                ? 'bg-[#0F172A] text-white shadow-xs'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
          >
            <Server className="h-3.5 w-3.5" />
            <span>Onboarded Apps &amp; Connectors ({configuredConnectors.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('ad-onboarding')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all',
              mode === 'ad-onboarding'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
            )}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Active Directory Onboarding Studio</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('api-onboarding')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all',
              mode === 'api-onboarding'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
            )}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Entra ID, SCIM &amp; REST API Studio</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('powershell-poc')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all',
              mode === 'powershell-poc'
                ? 'bg-[#0EA5E9] text-white shadow-xs'
                : 'border border-sky-200 bg-sky-50 text-[#0284C7] hover:bg-sky-100'
            )}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>PowerShell Connector Onboarding PoC</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-mono text-[10px] font-semibold text-amber-800 md:inline-flex">
            <Lock className="h-3 w-3 text-amber-600" />
            <span>Connection Strings &amp; Credentials Masked</span>
          </span>
          <Dialog.Root open={onboardOpen} onOpenChange={setOnboardOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0284C7]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Onboard New System</span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
              <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[95vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <Dialog.Title className="font-display text-lg font-extrabold text-[#0F172A]">
                      Onboard Target System / Application Connector
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 text-xs text-slate-500">
                      Select a connector type, supply masked Vault connection details, and auto-provision default endpoints &amp; attribute mappings.
                    </Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Connector Type Picker */}
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      1. Connector Type
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {CONNECTOR_TYPE_CATALOG.map((ct) => (
                        <button
                          key={ct.id}
                          type="button"
                          onClick={() => setDraftType(ct.id)}
                          className={cn(
                            'cursor-pointer rounded-xl border p-2.5 text-left transition-all',
                            draftType === ct.id
                              ? 'border-[#0EA5E9] bg-sky-50/70 ring-1 ring-[#0EA5E9]'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          )}
                        >
                          <div className="text-xs font-bold text-[#0F172A]">{ct.shortLabel}</div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {ct.protocol}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* System Details */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        2. Application / System Name
                      </label>
                      <input
                        type="text"
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        placeholder={`e.g. ${
                          draftType === 'powershell'
                            ? 'On-Prem Billing SQL (PowerShell)'
                            : draftType === 'ldap-ad'
                              ? 'Subsidiary AD Forest (LDAPS)'
                              : draftType === 'scim'
                                ? 'Slack Enterprise (SCIM 2.0)'
                                : draftType === 'exchange'
                                  ? 'Exchange Hybrid Mailboxes'
                                  : draftType === 'entra-id'
                                    ? 'Entra B2B Partner Tenant'
                                    : 'Workday Custom API'
                        }`}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Environment
                      </label>
                      <select
                        value={draftEnv}
                        onChange={(e) =>
                          setDraftEnv(
                            e.target.value as DemoConnectorConfig['environment']
                          )
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                      >
                        <option value="Production">Production</option>
                        <option value="Staging">Staging</option>
                        <option value="PoC Sandbox">PoC Sandbox</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Technical Owner
                      </label>
                      <input
                        type="text"
                        value={draftOwner}
                        onChange={(e) => setDraftOwner(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                      />
                    </div>
                    <div className="flex items-end justify-end">
                      <button
                        type="button"
                        onClick={() => setRevealWizardSecrets((v) => !v)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        {revealWizardSecrets ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {revealWizardSecrets ? 'Mask Inputs' : 'Temporarily Show Inputs'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Masked Connection String & Primary Secret */}
                  <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/40 p-3.5">
                    <div>
                      <label className="flex items-center gap-1 font-mono text-[10px] font-bold text-amber-900 uppercase">
                        <Lock className="h-3 w-3 text-amber-600" />
                        <span>Connection String (Masked &amp; Vault-Encrypted)</span>
                      </label>
                      <input
                        type={revealWizardSecrets ? 'text' : 'password'}
                        value={draftConnStr}
                        onChange={(e) => setDraftConnStr(e.target.value)}
                        placeholder={getConnectorMeta(draftType).defaultConnectionStringPlaceholder}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0F172A]"
                      />
                    </div>
                    <div>
                      <label className="flex items-center gap-1 font-mono text-[10px] font-bold text-amber-900 uppercase">
                        <Lock className="h-3 w-3 text-amber-600" />
                        <span>Primary Credential / Client Secret / Bearer Token (Masked)</span>
                      </label>
                      <input
                        type={revealWizardSecrets ? 'text' : 'password'}
                        value={draftSecret}
                        onChange={(e) => setDraftSecret(e.target.value)}
                        placeholder="Stored encrypted in IDENTRA Vault (leave blank to auto-generate PoC secret)"
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0F172A]"
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-end gap-2 border-t border-slate-100 pt-4">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={handleCreateOnboardedSystem}
                    disabled={!draftName.trim()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Onboard &amp; Configure System</span>
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        </div>
      </div>

      {/* MODE B: DEDICATED ACTIVE DIRECTORY ONBOARDING & CATEGORIZATION STUDIO */}
      {mode === 'ad-onboarding' ? (
        <ActiveDirectoryOnboardingWizard onClose={() => setMode('registry')} />
      ) : mode === 'api-onboarding' ? (
        <ApiSystemOnboardingWizard />
      ) : mode === 'powershell-poc' ? (
        <PowerShellPocPanel
          onPublished={(newId) => {
            setSelectedId(newId);
            setTypeFilter('all');
          }}
        />
      ) : (
        /* MODE A: FULL CONNECTOR REGISTRY & CONFIGURATION STUDIO */
        <div className="space-y-4">
          {/* Connector Type Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTypeFilter('all')}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors',
                typeFilter === 'all'
                  ? 'border-[#0F172A] bg-[#0F172A] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              )}
            >
              All Connectors ({configuredConnectors.length})
            </button>
            {CONNECTOR_TYPE_CATALOG.map((ct) => {
              const count = configuredConnectors.filter(
                (c) => c.connectorType === ct.id
              ).length;
              return (
                <button
                  key={ct.id}
                  type="button"
                  onClick={() => setTypeFilter(ct.id)}
                  className={cn(
                    'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors',
                    typeFilter === ct.id
                      ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {ct.shortLabel} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Left Rail: Onboarded Systems List */}
            <div className="space-y-2.5 lg:col-span-4">
              {filteredConnectors.map((conn) => {
                const meta = getConnectorMeta(conn.connectorType);
                const isActive = selected?.id === conn.id;
                return (
                  <button
                    key={conn.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(conn.id);
                      setRevealedIds({});
                    }}
                    className={cn(
                      'w-full cursor-pointer rounded-2xl border p-4 text-left transition-all',
                      isActive
                        ? 'border-[#0EA5E9] bg-sky-50/40 shadow-xs ring-1 ring-sky-200'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className={cn(
                          'rounded-md border px-2 py-0.5 font-mono text-[10px] font-bold',
                          meta.accentBg,
                          meta.accentText,
                          meta.accentBorder
                        )}
                      >
                        {meta.shortLabel}
                      </span>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                          conn.status === 'Connected'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        )}
                      >
                        <CheckCircle2 className="h-2.5 w-2.5" />
                        {conn.status}
                      </span>
                    </div>
                    <div className="mt-2 font-heading text-sm font-bold text-[#0F172A]">
                      {conn.name}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                      {conn.code} · {meta.protocol}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5">
                        <Lock className="h-2.5 w-2.5 text-amber-600" />
                        Masked Vault
                      </span>
                      <span>{conn.mappings.length} mappings</span>
                      <span>·</span>
                      <span>{conn.endpoints.length} ops</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right Workspace: Deep System Configuration */}
            {selected && (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
                {/* System Detail Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {selected.code}
                      </span>
                      <span className="rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[#0284C7]">
                        {getConnectorMeta(selected.connectorType).label}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                        {selected.environment}
                      </span>
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-extrabold text-[#0F172A]">
                      {selected.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">{selected.description}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selected.connectorType === 'ldap-ad' && (
                      <button
                        type="button"
                        onClick={() => setMode('ad-onboarding')}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>AD Mapping &amp; Categorization Studio</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => testConnectorConnection(selected.id)}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Test Connection</span>
                    </button>
                    {configuredConnectors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteConfiguredConnector(selected.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        title="Remove connector"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Inner Radix Tabs for Selected Connector */}
                <Tabs.Root
                  value={detailTab}
                  onValueChange={(v) =>
                    setDetailTab(v as 'connection' | 'endpoints' | 'mappings' | 'policies')
                  }
                  className="space-y-4"
                >
                  <Tabs.List className="flex flex-wrap gap-1.5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-1.5">
                    {[
                      { id: 'connection' as const, label: 'Connection & Masked Vault', icon: Lock },
                      {
                        id: 'endpoints' as const,
                        label:
                          selected.connectorType === 'powershell'
                            ? 'PowerShell Scripts & Ops'
                            : 'Endpoints & Operations',
                        icon: selected.connectorType === 'powershell' ? Code2 : Globe,
                      },
                      {
                        id: 'mappings' as const,
                        label: `Attribute Mappings (${selected.mappings.length})`,
                        icon: Link2,
                      },
                      {
                        id: 'policies' as const,
                        label: 'Sync, Correlation & Provisioning',
                        icon: Settings2,
                      },
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <Tabs.Trigger
                          key={t.id}
                          value={t.id}
                          className={cn(
                            'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all focus:outline-none',
                            detailTab === t.id
                              ? 'bg-white text-[#0284C7] shadow-xs ring-1 ring-slate-200'
                              : 'text-slate-600 hover:text-[#0F172A]'
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{t.label}</span>
                        </Tabs.Trigger>
                      );
                    })}
                  </Tabs.List>

                  {/* SUB-TAB 1: CONNECTION STRING, CREDENTIALS & CONNECTOR SETTINGS */}
                  <Tabs.Content value="connection" className="space-y-4 focus:outline-none">
                    {/* Masked Connection String */}
                    <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-900 uppercase">
                          <Lock className="h-3.5 w-3.5 text-amber-600" />
                          <span>Primary Connection String (Always Masked at Rest &amp; Display)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            toggleReveal(`connstr-${selected.id}`, 'Connection String')
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-amber-800 hover:bg-amber-50"
                        >
                          {revealedIds[`connstr-${selected.id}`] ? (
                            <EyeOff className="h-3 w-3" />
                          ) : (
                            <Eye className="h-3 w-3" />
                          )}
                          <span>
                            {revealedIds[`connstr-${selected.id}`]
                              ? 'Re-Mask'
                              : 'Reveal (Audit Logged)'}
                          </span>
                        </button>
                      </div>
                      <input
                        type={revealedIds[`connstr-${selected.id}`] ? 'text' : 'password'}
                        value={selected.connectionString}
                        onChange={(e) =>
                          updateConfiguredConnector(selected.id, {
                            connectionString: e.target.value,
                          })
                        }
                        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:outline-none"
                      />
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-500">
                        <span>Masked Display: {maskConnectionString(selected.connectionString)}</span>
                        {selected.connectionStringVaultRef && (
                          <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                            Vault: {selected.connectionStringVaultRef}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Credentials Matrix */}
                    <div className="space-y-2.5">
                      <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                        Authentication Credentials &amp; Vault Secrets
                      </div>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {selected.credentials.map((cred) => {
                          const isShown = !cred.isSecret || Boolean(revealedIds[cred.id]);
                          return (
                            <div
                              key={cred.id}
                              className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <label className="flex items-center gap-1 font-mono text-[10px] font-semibold text-slate-600 uppercase">
                                  {cred.isSecret && <Lock className="h-3 w-3 text-amber-600" />}
                                  <span>{cred.label}</span>
                                </label>
                                {cred.isSecret && (
                                  <button
                                    type="button"
                                    onClick={() => toggleReveal(cred.id, cred.label)}
                                    className="inline-flex cursor-pointer items-center gap-1 font-mono text-[10px] font-semibold text-[#0284C7] hover:underline"
                                  >
                                    {isShown ? (
                                      <EyeOff className="h-3 w-3" />
                                    ) : (
                                      <Eye className="h-3 w-3" />
                                    )}
                                    <span>{isShown ? 'Mask' : 'Reveal'}</span>
                                  </button>
                                )}
                              </div>
                              <input
                                type={isShown ? 'text' : 'password'}
                                value={cred.value}
                                onChange={(e) => {
                                  const nextCreds = selected.credentials.map((c) =>
                                    c.id === cred.id ? { ...c, value: e.target.value } : c
                                  );
                                  updateConfiguredConnector(selected.id, {
                                    credentials: nextCreds,
                                  });
                                }}
                                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-[#0F172A]"
                              />
                              {cred.isSecret && (
                                <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-slate-400">
                                  <span>{maskSecretValue(cred.value)}</span>
                                  {cred.vaultRef && (
                                    <span className="truncate text-emerald-700">
                                      {cred.vaultRef}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Connector-Specific Protocol Settings */}
                    <div className="space-y-2.5">
                      <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                        Connector-Specific Protocol &amp; Discovery Settings
                      </div>
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {Object.entries(selected.settings).map(([key, val]) => (
                          <div
                            key={key}
                            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs"
                          >
                            <span className="font-mono text-[11px] font-semibold text-slate-600">
                              {key}
                            </span>
                            {typeof val === 'boolean' ? (
                              <Switch.Root
                                checked={val}
                                onCheckedChange={(checked) =>
                                  updateConfiguredConnector(selected.id, {
                                    settings: { ...selected.settings, [key]: checked },
                                  })
                                }
                                className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                              >
                                <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                              </Switch.Root>
                            ) : (
                              <input
                                type="text"
                                value={String(val)}
                                onChange={(e) =>
                                  updateConfiguredConnector(selected.id, {
                                    settings: {
                                      ...selected.settings,
                                      [key]:
                                        typeof val === 'number'
                                          ? Number(e.target.value) || 0
                                          : e.target.value,
                                    },
                                  })
                                }
                                className="w-44 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-right font-mono text-[11px] text-[#0F172A]"
                              />
                            )}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Last Connectivity Test Output (Strictly Redacted) */}
                    {selected.lastTest && (
                      <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0B1120] p-4 font-mono text-[11px] text-emerald-300">
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2 text-[10px] text-slate-400">
                          <span>
                            Last Test: {selected.lastTest.testedAt} · {selected.lastTest.tlsProtocol} ·{' '}
                            {selected.lastTest.latencyMs}ms
                          </span>
                          <span className="text-emerald-400">
                            Schemas: {selected.lastTest.discoveredSchemas.join(', ')}
                          </span>
                        </div>
                        {selected.lastTest.logLines.map((line, i) => (
                          <div
                            key={i}
                            className={cn(
                              line.includes('[MASKED') ? 'text-amber-300' : 'text-emerald-300'
                            )}
                          >
                            {line}
                          </div>
                        ))}
                      </div>
                    )}
                  </Tabs.Content>

                  {/* SUB-TAB 2: ENDPOINTS OR POWERSHELL SCRIPTS */}
                  <Tabs.Content value="endpoints" className="space-y-4 focus:outline-none">
                    {/* PowerShell Script Editor when connector is PowerShell */}
                    {selected.connectorType === 'powershell' && selected.powershell && (
                      <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/30 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 font-heading text-xs font-bold text-[#0F172A]">
                              <Terminal className="h-3.5 w-3.5 text-[#0EA5E9]" />
                              <span>PowerShell Lifecycle Script Studio</span>
                            </div>
                            <div className="font-mono text-[10px] text-slate-500">
                              Host: {selected.powershell.executionHost} · Modules:{' '}
                              {selected.powershell.requiredModules.join(', ')}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setMode('powershell-poc')}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                          >
                            <Play className="h-3 w-3" />
                            <span>Open Full PowerShell PoC Sandbox</span>
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {PS_SCRIPT_KEYS.map((sk) => (
                            <button
                              key={sk.key}
                              type="button"
                              onClick={() => setActivePsScript(sk.key)}
                              className={cn(
                                'cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] font-semibold',
                                activePsScript === sk.key
                                  ? 'border-[#0EA5E9] bg-white text-[#0284C7]'
                                  : 'border-slate-200 bg-slate-50 text-slate-600'
                              )}
                            >
                              {sk.label}
                            </button>
                          ))}
                        </div>

                        <textarea
                          value={selected.powershell.scripts[activePsScript]}
                          onChange={(e) =>
                            updateConnectorScript(
                              selected.id,
                              activePsScript,
                              e.target.value
                            )
                          }
                          rows={12}
                          spellCheck={false}
                          className="w-full rounded-xl border border-slate-800 bg-[#0B1120] p-3.5 font-mono text-[11px] leading-relaxed text-sky-100 focus:outline-none"
                        />
                      </div>
                    )}

                    {/* Endpoints & Operations Table */}
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                          <tr>
                            <th className="px-3.5 py-2.5">Operation</th>
                            <th className="px-3.5 py-2.5">Method</th>
                            <th className="px-3.5 py-2.5">Endpoint / Target Command</th>
                            <th className="px-3.5 py-2.5 text-right">Enabled</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selected.endpoints.map((ep) => (
                            <tr key={ep.id} className="hover:bg-slate-50/70">
                              <td className="px-3.5 py-2.5 font-semibold text-[#0F172A]">
                                {ep.operation}
                              </td>
                              <td className="px-3.5 py-2.5">
                                <span className="rounded bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                                  {ep.method}
                                </span>
                              </td>
                              <td className="max-w-sm px-3.5 py-2.5 font-mono text-[11px] text-slate-600">
                                {ep.pathOrTarget}
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                <Switch.Root
                                  checked={ep.enabled}
                                  onCheckedChange={() =>
                                    toggleConnectorEndpoint(selected.id, ep.id)
                                  }
                                  className="relative inline-flex h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                                >
                                  <Switch.Thumb className="block h-4 w-4 translate-x-0.5 translate-y-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                                </Switch.Root>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Add Endpoint Inline Form */}
                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 sm:grid-cols-12">
                      <select
                        value={newEpOp}
                        onChange={(e) =>
                          setNewEpOp(e.target.value as ConnectorEndpointDef['operation'])
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                      >
                        <option value="Discover Accounts">Discover Accounts</option>
                        <option value="Discover Entitlements">Discover Entitlements</option>
                        <option value="Create Account">Create Account</option>
                        <option value="Update Account">Update Account</option>
                        <option value="Disable / Suspend">Disable / Suspend</option>
                        <option value="Delete Account">Delete Account</option>
                        <option value="Grant / Revoke Entitlement">Grant / Revoke Entitlement</option>
                      </select>
                      <select
                        value={newEpMethod}
                        onChange={(e) =>
                          setNewEpMethod(e.target.value as ConnectorEndpointDef['method'])
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-xs sm:col-span-2"
                      >
                        <option value="GET">GET</option>
                        <option value="POST">POST</option>
                        <option value="PATCH">PATCH</option>
                        <option value="PUT">PUT</option>
                        <option value="DELETE">DELETE</option>
                        <option value="LDAPS">LDAPS</option>
                        <option value="PSRP">PSRP</option>
                        <option value="GRAPH">GRAPH</option>
                      </select>
                      <input
                        type="text"
                        value={newEpPath}
                        onChange={(e) => setNewEpPath(e.target.value)}
                        placeholder="/v2/roles or scripts/Sync-Roles.ps1"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-4"
                      />
                      <button
                        type="button"
                        onClick={handleAddEndpoint}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0EA5E9] sm:col-span-2"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add</span>
                      </button>
                    </div>
                  </Tabs.Content>

                  {/* SUB-TAB 3: ATTRIBUTE MAPPINGS & TRANSFORMS */}
                  <Tabs.Content value="mappings" className="space-y-4 focus:outline-none">
                    <div className="overflow-x-auto rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                          <tr>
                            <th className="px-3 py-2.5">Identity Field</th>
                            <th className="px-3 py-2.5">Target Attribute</th>
                            <th className="px-3 py-2.5">Direction</th>
                            <th className="px-3 py-2.5">Transform</th>
                            <th className="px-3 py-2.5 text-center">Sensitive</th>
                            <th className="px-3 py-2.5 text-right">Remove</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selected.mappings.map((m) => (
                            <tr key={m.id} className="hover:bg-slate-50/70">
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
                                    updateConnectorMapping(selected.id, m.id, {
                                      direction: e.target.value as MappingDirection,
                                    })
                                  }
                                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px]"
                                >
                                  <option value="Bidirectional">Bidirectional</option>
                                  <option value="Outbound (Provision)">Outbound (Provision)</option>
                                  <option value="Inbound (Import)">Inbound (Import)</option>
                                </select>
                              </td>
                              <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600">
                                {m.transformExpression}
                              </td>
                              <td className="px-3 py-2.5 text-center">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateConnectorMapping(selected.id, m.id, {
                                      isSensitive: !m.isSensitive,
                                    })
                                  }
                                  className={cn(
                                    'cursor-pointer rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                                    m.isSensitive
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-slate-100 text-slate-500'
                                  )}
                                >
                                  {m.isSensitive ? 'Masked' : 'Plain'}
                                </button>
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => deleteConnectorMapping(selected.id, m.id)}
                                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Add Mapping Form */}
                    <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 sm:grid-cols-12">
                      <input
                        type="text"
                        value={newMapIdentity}
                        onChange={(e) => setNewMapIdentity(e.target.value)}
                        placeholder="Identity attr (e.g. title)"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-3"
                      />
                      <input
                        type="text"
                        value={newMapTarget}
                        onChange={(e) => setNewMapTarget(e.target.value)}
                        placeholder="Target attr (e.g. jobTitle)"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-2"
                      />
                      <select
                        value={newMapDir}
                        onChange={(e) => setNewMapDir(e.target.value as MappingDirection)}
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs sm:col-span-2"
                      >
                        <option value="Outbound (Provision)">Outbound</option>
                        <option value="Bidirectional">Bidirectional</option>
                        <option value="Inbound (Import)">Inbound</option>
                      </select>
                      <input
                        type="text"
                        value={newMapTransform}
                        onChange={(e) => setNewMapTransform(e.target.value)}
                        placeholder="Transform expr"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-2"
                      />
                      <button
                        type="button"
                        onClick={() => setNewMapSensitive((v) => !v)}
                        className={cn(
                          'inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg border px-2 py-1.5 font-mono text-[10px] font-bold sm:col-span-1',
                          newMapSensitive
                            ? 'border-amber-300 bg-amber-100 text-amber-800'
                            : 'border-slate-200 bg-white text-slate-500'
                        )}
                        title="Toggle sensitive masking for this mapped attribute"
                      >
                        <Lock className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={handleAddMapping}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] sm:col-span-2"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Map</span>
                      </button>
                    </div>
                  </Tabs.Content>

                  {/* SUB-TAB 4: SYNC, CORRELATION & PROVISIONING CAPABILITIES */}
                  <Tabs.Content value="policies" className="space-y-4 focus:outline-none">
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                          Provisioning Execution Mode
                        </label>
                        <select
                          value={selected.provisioningMode}
                          onChange={(e) =>
                            updateConfiguredConnector(selected.id, {
                              provisioningMode: e.target
                                .value as DemoConnectorConfig['provisioningMode'],
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="Live Target Write">Live Target Write</option>
                          <option value="Simulation Mode (Dry-Run)">
                            Simulation Mode (Dry-Run)
                          </option>
                          <option value="Read-Only Import">Read-Only Import</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                          Orphan Account Policy
                        </label>
                        <select
                          value={selected.syncSchedule.orphanPolicy}
                          onChange={(e) =>
                            updateConfiguredConnector(selected.id, {
                              syncSchedule: {
                                ...selected.syncSchedule,
                                orphanPolicy: e.target
                                  .value as DemoConnectorConfig['syncSchedule']['orphanPolicy'],
                              },
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="Flag for Orphan Adoption">
                            Flag for Orphan Adoption
                          </option>
                          <option value="Auto-Quarantine Account">
                            Auto-Quarantine Account
                          </option>
                          <option value="Alert Owner Only">Alert Owner Only</option>
                        </select>
                      </div>
                    </div>

                    {/* Correlation Priority Rules */}
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-slate-500 uppercase">
                        <KeyRound className="h-3.5 w-3.5 text-[#0EA5E9]" />
                        <span>Identity Correlation Rules (Evaluated in Priority Order)</span>
                      </div>
                      <div className="mt-2.5 space-y-2">
                        {selected.correlationRules.map((cr) => (
                          <div
                            key={cr.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2 font-mono">
                              <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-[#0284C7]">
                                P{cr.priority}
                              </span>
                              <span className="font-semibold text-[#0F172A]">
                                {cr.identityAttribute}
                              </span>
                              <span className="text-slate-400">==</span>
                              <span className="font-semibold text-[#0284C7]">
                                {cr.targetAttribute}
                              </span>
                            </div>
                            <span className="font-mono text-[10px] text-slate-500">
                              {cr.matchOperator}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Capability Switches */}
                    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      {(
                        [
                          ['importAccounts', 'Import Accounts'],
                          ['importEntitlements', 'Import Entitlements'],
                          ['createAccount', 'Create Account'],
                          ['updateAccount', 'Update Account'],
                          ['enableDisable', 'Enable / Disable'],
                          ['deleteAccount', 'Hard Delete'],
                          ['entitlementProvisioning', 'Entitlement Grants'],
                          ['passwordSync', 'Password Sync'],
                        ] as const
                      ).map(([capKey, label]) => (
                        <div
                          key={capKey}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-[11px]"
                        >
                          <span className="font-medium text-slate-700">{label}</span>
                          <Switch.Root
                            checked={selected.capabilities[capKey]}
                            onCheckedChange={(checked) =>
                              updateConfiguredConnector(selected.id, {
                                capabilities: {
                                  ...selected.capabilities,
                                  [capKey]: checked,
                                },
                              })
                            }
                            className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                          >
                            <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                          </Switch.Root>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/50 px-4 py-3 text-xs">
                      <div className="flex items-center gap-2 text-emerald-900">
                        <ShieldCheck className="h-4 w-4 text-emerald-600" />
                        <span>
                          Delta sync every <strong>{selected.syncSchedule.deltaIntervalMins}m</strong> · Full recon{' '}
                          <strong>{selected.syncSchedule.fullReconSchedule}</strong> · Delete safety cap{' '}
                          <strong>{selected.syncSchedule.deleteThresholdPct}%</strong>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateConfiguredConnector(selected.id, {
                            status: 'Connected',
                          })
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Save className="h-3 w-3" />
                        <span>Save Policies</span>
                      </button>
                    </div>
                  </Tabs.Content>
                </Tabs.Root>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
