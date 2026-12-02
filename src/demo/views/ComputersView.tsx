import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  DownloadCloud,
  Eye,
  FolderTree,
  KeyRound,
  Lock,
  Monitor,
  Plus,
  RefreshCw,
  Scissors,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { ComputerKind, DemoComputerObject } from '@/data/computerManagementData';
import { Dialog, Tabs } from '@/components/ui/Primitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

const KIND_FILTERS: ('All' | ComputerKind)[] = [
  'All',
  'Tier-0 Server',
  'Application Server',
  'Workstation',
  'Build / Runner Host',
  'Virtual Desktop (VDI)',
];

export function ComputersView() {
  const computers = useDemoStore((s) => s.computers);
  const people = useDemoStore((s) => s.people);
  const searchQuery = useDemoStore((s) => s.searchQuery);
  const importComputersFromAd = useDemoStore((s) => s.importComputersFromAd);
  const assignComputerOwner = useDemoStore((s) => s.assignComputerOwner);
  const revokeComputerLocalAdmin = useDemoStore((s) => s.revokeComputerLocalAdmin);
  const addComputerGroupMembership = useDemoStore((s) => s.addComputerGroupMembership);
  const removeComputerGroupMembership = useDemoStore(
    (s) => s.removeComputerGroupMembership
  );
  const rotateComputerLaps = useDemoStore((s) => s.rotateComputerLaps);
  const quarantineComputer = useDemoStore((s) => s.quarantineComputer);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const [kindFilter, setKindFilter] = useState<'All' | ComputerKind>('All');
  const [riskOnly, setRiskOnly] = useState(false);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<
    'overview' | 'local-admins' | 'groups' | 'governance'
  >('overview');

  // Inline Owner Assignment draft inside inspector
  const [draftOwner, setDraftOwner] = useState('Priya Nair');
  const [draftCustodian, setDraftCustodian] = useState('David Kalu');

  // Inline Add AD Computer Group draft
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupSensitivity, setNewGroupSensitivity] = useState<
    'Critical' | 'High' | 'Standard'
  >('Standard');

  const filtered = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return computers.filter((c) => {
      if (kindFilter !== 'All' && c.computerKind !== kindFilter) return false;
      const hasStandingAdmin = c.localAdmins.some(
        (la) => la.status === 'Active' && la.grantMethod === 'Standing Direct (Drift)'
      );
      if (riskOnly && !hasStandingAdmin && c.businessOwner && c.sodAlerts.length === 0) {
        return false;
      }
      if (!needle) return true;
      return `${c.hostname} ${c.samAccountName} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
        .toLowerCase()
        .includes(needle);
    });
  }, [computers, kindFilter, riskOnly, searchQuery]);

  const inspected: DemoComputerObject | null =
    computers.find((c) => c.id === inspectId) ?? null;

  const stats = useMemo(() => {
    const unowned = computers.filter((c) => !c.businessOwner).length;
    const standingLocalAdmins = computers.reduce(
      (sum, c) =>
        sum +
        c.localAdmins.filter(
          (la) => la.status === 'Active' && la.grantMethod === 'Standing Direct (Drift)'
        ).length,
      0
    );
    const sodCount = computers.reduce((sum, c) => sum + c.sodAlerts.length, 0);
    const lapsProtected = computers.filter((c) => c.lapsEnabled).length;
    return { unowned, standingLocalAdmins, sodCount, lapsProtected };
  }, [computers]);

  const openInspector = (comp: DemoComputerObject) => {
    setInspectId(comp.id);
    setDraftOwner(comp.businessOwner ?? people[0]?.name ?? 'Priya Nair');
    setDraftCustodian(comp.technicalCustodian ?? 'David Kalu');
    setInspectorTab('overview');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#0284C7] uppercase">
            <Monitor className="h-3 w-3" />
            <span>Computer Identity (Machine NHI) Governance</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
            Computers &amp; Endpoint Identities
          </h1>
          <p className="text-sm text-slate-500">
            Govern imported Active Directory &amp; Entra ID computer objects as first-class Machine Identities (NHI sub-class)—tracking Business Owners, AD group memberships, standing Local Administrators, Windows LAPS rotation, and Computer SoDs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSection('non-human')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
          >
            <Bot className="h-3.5 w-3.5" />
            <span>NHI &amp; AI Agents</span>
          </button>
          <button
            type="button"
            onClick={importComputersFromAd}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0284C7]"
          >
            <DownloadCloud className="h-3.5 w-3.5" />
            <span>Import Computers (AD / Entra)</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Computer Identities
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-[#0F172A]">
              {computers.length}
            </span>
            <span className="font-mono text-[10px] text-slate-400">objectGUID synced</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Missing Owner (GA-CTRL-08)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={cn(
                'font-display text-2xl font-extrabold',
                stats.unowned > 0 ? 'text-amber-600' : 'text-emerald-600'
              )}
            >
              {stats.unowned}
            </span>
            <span className="font-mono text-[10px] text-slate-400">unowned machines</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Standing Local Admins
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={cn(
                'font-display text-2xl font-extrabold',
                stats.standingLocalAdmins > 0 ? 'text-rose-600' : 'text-emerald-600'
              )}
            >
              {stats.standingLocalAdmins}
            </span>
            <span className="font-mono text-[10px] text-slate-400">GA-CTRL-09 drift</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Computer SoD Alerts
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={cn(
                'font-display text-2xl font-extrabold',
                stats.sodCount > 0 ? 'text-rose-600' : 'text-emerald-600'
              )}
            >
              {stats.sodCount}
            </span>
            <span className="font-mono text-[10px] text-slate-400">SOD-CMP-001</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Windows LAPS Coverage
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-emerald-600">
              {Math.round((stats.lapsProtected / Math.max(1, computers.length)) * 100)}%
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {stats.lapsProtected}/{computers.length} managed
            </span>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {KIND_FILTERS.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKindFilter(k)}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors',
                kindFilter === k
                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              )}
            >
              {k}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setRiskOnly((v) => !v)}
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold',
            riskOnly
              ? 'border-rose-300 bg-rose-50 text-rose-700'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
          )}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>{riskOnly ? 'Showing Risk / Drift Only' : 'Filter: Risk & Drift Only'}</span>
        </button>
      </div>

      {/* Main Computer Identities Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Computer Identity (Machine NHI)</th>
                <th className="px-4 py-3">Owner &amp; Custodian</th>
                <th className="px-4 py-3">AD Groups</th>
                <th className="px-4 py-3">Local Administrators &amp; LAPS</th>
                <th className="px-4 py-3">Risk &amp; Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((comp) => {
                const activeLocalAdmins = comp.localAdmins.filter(
                  (la) => la.status === 'Active'
                );
                const standingDriftCount = activeLocalAdmins.filter(
                  (la) => la.grantMethod === 'Standing Direct (Drift)'
                ).length;

                return (
                  <tr
                    key={comp.id}
                    onClick={() => openInspector(comp)}
                    className="cursor-pointer transition-colors hover:bg-slate-50/80"
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#0284C7]">
                          {comp.computerKind.includes('Server') ? (
                            <Server className="h-4 w-4" />
                          ) : (
                            <Monitor className="h-4 w-4" />
                          )}
                        </span>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-[#0F172A]">
                              {comp.samAccountName}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-600">
                              {comp.computerKind}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {comp.osVersion} · {comp.ouShort}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      {comp.businessOwner ? (
                        <div className="font-semibold text-[#0F172A]">{comp.businessOwner}</div>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-800">
                          <AlertTriangle className="h-2.5 w-2.5" />
                          Unowned (GA-CTRL-08)
                        </span>
                      )}
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Custodian: {comp.technicalCustodian ?? 'Unassigned'}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-mono font-bold text-[#0F172A]">
                        {comp.adGroupMemberships.length} group(s)
                      </div>
                      <div className="max-w-[180px] truncate font-mono text-[10px] text-slate-500">
                        {comp.adGroupMemberships.map((g) => g.groupName).join(', ')}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {standingDriftCount > 0 ? (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                            {standingDriftCount} Standing Drift
                          </span>
                        ) : (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700">
                            Zero Standing Admin
                          </span>
                        )}
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold',
                            comp.lapsEnabled
                              ? 'bg-sky-50 text-[#0284C7]'
                              : 'bg-rose-50 text-rose-700'
                          )}
                        >
                          LAPS: {comp.lapsEnabled ? 'ON' : 'OFF'}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {activeLocalAdmins.length} active local admin(s)
                      </div>
                    </td>

                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={cn(
                            'font-mono font-bold',
                            comp.riskScore >= 70
                              ? 'text-rose-600'
                              : comp.riskScore >= 35
                                ? 'text-amber-600'
                                : 'text-emerald-600'
                          )}
                        >
                          {comp.riskScore}/100
                        </span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                            comp.status === 'Active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : comp.status === 'Quarantined'
                                ? 'bg-slate-200 text-slate-700'
                                : 'bg-rose-100 text-rose-700'
                          )}
                        >
                          {comp.status}
                        </span>
                      </div>
                      {comp.sodAlerts.length > 0 && (
                        <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                          {comp.sodAlerts.length} SoD / Control Alert(s)
                        </div>
                      )}
                    </td>

                    <td
                      className="px-4 py-3.5 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => openInspector(comp)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Manage</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* COMPUTER IDENTITY INSPECTOR DIALOG */}
      <Dialog.Root
        open={Boolean(inspected)}
        onOpenChange={(open) => {
          if (!open) setInspectId(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[95vw] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
            {inspected && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                        {inspected.identityClassification}
                      </span>
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {inspected.importSource}
                      </span>
                    </div>
                    <Dialog.Title className="mt-1 font-display text-lg font-extrabold text-[#0F172A]">
                      {inspected.samAccountName} — {inspected.osVersion}
                    </Dialog.Title>
                    <Dialog.Description className="font-mono text-[10px] text-slate-500">
                      GUID: {inspected.objectGuid} · DN: {inspected.distinguishedName}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="cursor-pointer rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <Tabs.Root
                  value={inspectorTab}
                  onValueChange={(v) =>
                    setInspectorTab(
                      v as 'overview' | 'local-admins' | 'groups' | 'governance'
                    )
                  }
                  className="space-y-4"
                >
                  <Tabs.List className="flex flex-wrap gap-1.5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-1.5">
                    {[
                      { id: 'overview' as const, label: 'Owner & Security Posture', icon: UserCheck },
                      {
                        id: 'local-admins' as const,
                        label: `Local Admins & LAPS (${inspected.localAdmins.filter((l) => l.status === 'Active').length})`,
                        icon: Lock,
                      },
                      {
                        id: 'groups' as const,
                        label: `AD Groups (${inspected.adGroupMemberships.length})`,
                        icon: FolderTree,
                      },
                      {
                        id: 'governance' as const,
                        label: `SoD & Governance (${inspected.sodAlerts.length})`,
                        icon: ShieldCheck,
                      },
                    ].map((t) => {
                      const Icon = t.icon;
                      return (
                        <Tabs.Trigger
                          key={t.id}
                          value={t.id}
                          className={cn(
                            'inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold',
                            inspectorTab === t.id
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

                  {/* TAB 1: OWNER & SECURITY POSTURE */}
                  <Tabs.Content value="overview" className="space-y-4 text-xs focus:outline-none">
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-xl bg-[#F8FAFC] p-3">
                        <div className="font-mono text-[9px] text-slate-400 uppercase">LAPS</div>
                        <div className="mt-0.5 font-mono font-bold text-[#0F172A]">
                          {inspected.lapsEnabled ? 'Enabled' : 'Missing'}
                        </div>
                        <div className="text-[10px] text-slate-400">{inspected.lapsLastRotated}</div>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] p-3">
                        <div className="font-mono text-[9px] text-slate-400 uppercase">BitLocker</div>
                        <div className="mt-0.5 font-mono font-bold text-[#0F172A]">
                          {inspected.bitLockerEncrypted ? 'Encrypted' : 'Unencrypted'}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] p-3">
                        <div className="font-mono text-[9px] text-slate-400 uppercase">Last Logon</div>
                        <div className="mt-0.5 font-mono font-bold text-[#0F172A]">
                          {inspected.lastLogon}
                        </div>
                      </div>
                      <div className="rounded-xl bg-[#F8FAFC] p-3">
                        <div className="font-mono text-[9px] text-slate-400 uppercase">Risk Score</div>
                        <div className="mt-0.5 font-mono font-bold text-rose-600">
                          {inspected.riskScore}/100
                        </div>
                      </div>
                    </div>

                    {/* Assign / Update Owner */}
                    <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                      <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                        Accountable Owner &amp; Technical Custodian (GA-CTRL-08)
                      </div>
                      <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        <select
                          value={draftOwner}
                          onChange={(e) => setDraftOwner(e.target.value)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          {people.map((p) => (
                            <option key={p.id} value={p.name}>
                              {p.name} ({p.department})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={draftCustodian}
                          onChange={(e) => setDraftCustodian(e.target.value)}
                          placeholder="Technical Custodian"
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            assignComputerOwner(inspected.id, draftOwner, draftCustodian)
                          }
                          className="cursor-pointer rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7]"
                        >
                          Assign Owner
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => rotateComputerLaps(inspected.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>Rotate Windows LAPS Password</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setInspectId(null);
                          setActiveSection('access-marketplace');
                        }}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-[#0284C7] hover:bg-sky-100"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        <span>Request JIT Local Admin / Group in Marketplace</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </Tabs.Content>

                  {/* TAB 2: LOCAL ADMINISTRATORS & LAPS */}
                  <Tabs.Content value="local-admins" className="space-y-3 text-xs focus:outline-none">
                    {inspected.localAdmins.map((la) => (
                      <div
                        key={la.id}
                        className={cn(
                          'flex flex-wrap items-start justify-between gap-3 rounded-xl border p-3.5',
                          la.status === 'Revoked'
                            ? 'border-slate-100 bg-slate-50 opacity-65'
                            : la.grantMethod === 'Standing Direct (Drift)'
                              ? 'border-rose-200 bg-rose-50/40'
                              : 'border-slate-200 bg-white'
                        )}
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-[#0F172A]">
                              {la.principalName}
                            </span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-600">
                              {la.principalType}
                            </span>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                                la.grantMethod === 'Standing Direct (Drift)'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-emerald-50 text-emerald-700'
                              )}
                            >
                              {la.grantMethod}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                            Granted: {la.grantedAt}
                            {la.expiresAt ? ` · Expires: ${la.expiresAt}` : ' · No expiry'}
                          </div>
                          {la.sodViolation && la.status === 'Active' && (
                            <div className="mt-1 font-semibold text-rose-700">
                              ⚠ {la.sodViolation}
                            </div>
                          )}
                        </div>
                        {la.status === 'Active' ? (
                          <button
                            type="button"
                            onClick={() => revokeComputerLocalAdmin(inspected.id, la.id)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700"
                          >
                            <Scissors className="h-3 w-3" />
                            <span>Revoke &amp; Rotate LAPS</span>
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Revoked
                          </span>
                        )}
                      </div>
                    ))}
                  </Tabs.Content>

                  {/* TAB 3: AD COMPUTER GROUP MEMBERSHIPS */}
                  <Tabs.Content value="groups" className="space-y-3 text-xs focus:outline-none">
                    <div className="space-y-2">
                      {inspected.adGroupMemberships.map((g) => (
                        <div
                          key={g.id}
                          className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                        >
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono font-bold text-[#0F172A]">
                                {g.groupName}
                              </span>
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                                  g.reconciled
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-100 text-amber-800'
                                )}
                              >
                                {g.reconciled ? 'Reconciled' : 'Unreconciled Drift'}
                              </span>
                            </div>
                            <div className="font-mono text-[10px] text-slate-400">
                              {g.source} · {g.sensitivity}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              removeComputerGroupMembership(inspected.id, g.id)
                            }
                            className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                      <input
                        type="text"
                        value={newGroupName}
                        onChange={(e) => setNewGroupName(e.target.value)}
                        placeholder="Add AD Computer Group (e.g. SG_SCCM_Patch_Ring1)"
                        className="min-w-[200px] flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                      />
                      <select
                        value={newGroupSensitivity}
                        onChange={(e) =>
                          setNewGroupSensitivity(
                            e.target.value as 'Critical' | 'High' | 'Standard'
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="Standard">Standard</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!newGroupName.trim()) return;
                          addComputerGroupMembership(
                            inspected.id,
                            newGroupName,
                            newGroupSensitivity
                          );
                          setNewGroupName('');
                        }}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>Add Group</span>
                      </button>
                    </div>
                  </Tabs.Content>

                  {/* TAB 4: GOVERNANCE & SOD */}
                  <Tabs.Content value="governance" className="space-y-3 text-xs focus:outline-none">
                    {inspected.sodAlerts.length === 0 ? (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <span>All Governance Assurance &amp; Computer SoD checks passed.</span>
                      </div>
                    ) : (
                      inspected.sodAlerts.map((al, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-rose-200 bg-rose-50/50 p-3.5 font-medium text-rose-800"
                        >
                          {al}
                        </div>
                      ))
                    )}

                    {inspected.status !== 'Quarantined' && (
                      <button
                        type="button"
                        onClick={() => quarantineComputer(inspected.id)}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>Quarantine Computer &amp; Strip All Standing Local Admins</span>
                      </button>
                    )}
                  </Tabs.Content>
                </Tabs.Root>
              </div>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
