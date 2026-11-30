import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Bot,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
  UserMinus,
  UserPlus,
  Zap,
} from 'lucide-react';
import { Tabs } from '@/components/ui/Primitives';
import {
  LifecycleConfigTab,
  type LifecycleConfigSubtab,
} from '@/demo/views/LifecycleConfigTab';
import { LifecycleInteractiveDiagram } from '@/demo/views/LifecycleInteractiveDiagram';
import {
  LifecycleExplorerAndMonitoringTab,
  LifecycleSimulationAndWorkflowsTab,
} from '@/demo/views/LifecycleSimAndExplorer';
import { PredictedLeaversPanel } from '@/demo/views/PredictedLeaversPanel';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

type LifecycleTabId = 'overview' | 'configuration' | 'workflows-sim' | 'monitoring';

export function LifecycleManagementCenterView() {
  const joinerPolicies = useDemoStore((s) => s.joinerPolicies);
  const moverScenarios = useDemoStore((s) => s.moverScenarios);
  const leaverScenarios = useDemoStore((s) => s.leaverScenarios);
  const lifecycleWorkflows = useDemoStore((s) => s.lifecycleWorkflows);
  const lifecycleExceptions = useDemoStore((s) => s.lifecycleExceptions);
  const lifecycleEventRules = useDemoStore((s) => s.lifecycleEventRules);
  const birthrights = useDemoStore((s) => s.birthrights);
  const runPocScenario = useDemoStore((s) => s.runPocScenario);

  const [activeTab, setActiveTab] = useState<LifecycleTabId>('overview');
  const [configSubtab, setConfigSubtab] = useState<LifecycleConfigSubtab>('joiners');

  const joinerTotal = joinerPolicies.reduce((s, p) => s + p.matchedJoiners30d, 0);
  const moverTotal = moverScenarios.reduce((s, m) => s + m.events30d, 0);
  const leaverTotal = leaverScenarios.reduce((s, l) => s + l.events30d, 0);
  const activeWfs = lifecycleWorkflows.filter((w) => w.active).length;
  const inactiveWfs = lifecycleWorkflows.length - activeWfs;
  const openExceptions = lifecycleExceptions.filter(
    (e) => e.status === 'Requires Attention'
  ).length;

  const openConfigSection = (sub: LifecycleConfigSubtab) => {
    setConfigSubtab(sub);
    setActiveTab('configuration');
  };

  const pocScenarios = [
    {
      id: 'joiner' as const,
      title: 'Day-1 HRIS Joiner Auto-Onboard',
      desc: 'Triggers a Workday hire event, creates an identity profile, and provisions Day-1 birthright roles automatically.',
      icon: UserPlus,
      accent: 'text-emerald-600 bg-emerald-50',
    },
    {
      id: 'sod' as const,
      title: 'Mover SoD Conflict Remediation',
      desc: 'Detects Elena Vance holding conflicting Finance AP-Clerk + Payment Approver access after transferring and strips legacy risk.',
      icon: ShieldAlert,
      accent: 'text-amber-600 bg-amber-50',
    },
    {
      id: 'orphan' as const,
      title: 'Contractor Leaver + Orphan Key Cleanup',
      desc: 'Executes immediate offboarding for Mark Wilson and revokes his orphaned direct AWS Prod Vault access key.',
      icon: UserMinus,
      accent: 'text-rose-600 bg-rose-50',
    },
    {
      id: 'ai-agent' as const,
      title: 'Shadow AI Agent Containment',
      desc: 'Contains agent.release-copilot after an out-of-band Snowflake PII grant and enforces least-privilege scope.',
      icon: Bot,
      accent: 'text-[#0284C7] bg-sky-50',
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#0284C7] uppercase">
            <RefreshCw className="h-3 w-3" />
            <span>Central JML Control Plane</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
            Lifecycle Management Centre
          </h1>
          <p className="text-sm text-slate-500">
            Centralised Joiner, Mover, and Leaver administration, interactive architecture map, policy simulation, lifecycle explorer, and exception replay.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('workflows-sim')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0284C7]"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Simulate Lifecycle Policy</span>
        </button>
      </div>

      {/* Executive Lifecycle KPI Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => openConfigSection('joiners')}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-emerald-200"
        >
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Joiners (30d)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-emerald-600">
              {joinerTotal}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {joinerPolicies.filter((p) => p.enabled).length} active rules
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openConfigSection('movers')}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-sky-200"
        >
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Movers (30d)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-[#0284C7]">
              {moverTotal}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {moverScenarios.length} scenarios
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => openConfigSection('leavers')}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-rose-200"
        >
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Leavers (30d)
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-rose-600">
              {leaverTotal}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {leaverScenarios.length} exit plans
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('workflows-sim')}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-sky-200"
        >
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Lifecycle Workflows
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-2xl font-extrabold text-[#0F172A]">
              {lifecycleWorkflows.length}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {activeWfs} active · {inactiveWfs} inactive
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('monitoring')}
          className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-rose-200"
        >
          <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Exceptions
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span
              className={cn(
                'font-display text-2xl font-extrabold',
                openExceptions > 0 ? 'text-rose-600' : 'text-emerald-600'
              )}
            >
              {openExceptions}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              {openExceptions > 0 ? 'Require attention' : 'All clear'}
            </span>
          </div>
        </button>
      </div>

      {/* 4 Primary Lifecycle Management Tabs */}
      <Tabs.Root
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as LifecycleTabId)}
        className="space-y-5"
      >
        <Tabs.List className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
          {[
            { id: 'overview' as const, label: '1. Overview & Interactive Diagram', icon: Layers, badge: null },
            { id: 'configuration' as const, label: '2. Configuration (Joiner · Mover · Leaver · Policies)', icon: Settings2, badge: null },
            { id: 'workflows-sim' as const, label: '3. Simulation & Workflows', icon: GitBranch, badge: activeWfs },
            { id: 'monitoring' as const, label: '4. Lifecycle Explorer & Monitoring', icon: Activity, badge: openExceptions > 0 ? openExceptions : null },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <Tabs.Trigger
                key={tab.id}
                value={tab.id}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all focus:outline-none',
                  active
                    ? 'bg-sky-50 text-[#0284C7] ring-1 ring-sky-200/80'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]'
                )}
              >
                <Icon className={cn('h-3.5 w-3.5', active ? 'text-[#0EA5E9]' : 'text-slate-400')} />
                <span>{tab.label}</span>
                {tab.badge !== null && (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold',
                      tab.id === 'monitoring'
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {tab.badge}
                  </span>
                )}
              </Tabs.Trigger>
            );
          })}
        </Tabs.List>

        {/* SECTION 1: OVERVIEW & INTERACTIVE CLICKABLE JML ARCHITECTURE */}
        <Tabs.Content value="overview" className="space-y-6 focus:outline-none">
          <LifecycleInteractiveDiagram
            onOpenConfigSubtab={openConfigSection}
            onOpenSimulation={() => setActiveTab('workflows-sim')}
            onOpenExplorer={() => setActiveTab('monitoring')}
            onOpenMonitoring={() => setActiveTab('monitoring')}
          />

          {/* Lifecycle Configuration Status Grid */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[
              { title: 'Joiner Configuration', status: 'Active', sub: `${joinerPolicies.length} policies`, target: () => openConfigSection('joiners') },
              { title: 'Mover Configuration', status: 'Active', sub: `${moverScenarios.length} change scenarios`, target: () => openConfigSection('movers') },
              { title: 'Leaver Configuration', status: 'Active', sub: `${leaverScenarios.length} exit scenarios`, target: () => openConfigSection('leavers') },
              { title: 'Lifecycle & Assignment Policies', status: `${birthrights.length + joinerPolicies.length} configured`, sub: 'Versioned & conflict-checked', target: () => openConfigSection('policies') },
              { title: 'Governance & Approvals', status: 'Configured', sub: `${openExceptions} open exceptions`, target: () => setActiveTab('monitoring') },
            ].map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={card.target}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-xs transition-all hover:border-[#0EA5E9]"
              >
                <div className="text-xs font-bold text-[#0F172A]">{card.title}</div>
                <div className="mt-1 inline-flex rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                  {card.status}
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-400">{card.sub}</div>
              </button>
            ))}
          </div>

          {/* Holistic Configured Events & Actions Tie-In Matrix */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                  <Zap className="h-3 w-3" />
                  <span>Holistic Event &amp; Action Tie-In Map</span>
                </div>
                <h2 className="mt-1 font-heading text-sm font-bold text-[#0F172A]">
                  All Configured Events, Property Mutations &amp; JML Integrations ({lifecycleEventRules.length})
                </h2>
                <p className="text-xs text-slate-500">
                  Every event or action created here or in Platform Configuration automatically ties into Joiner, Mover, Leaver calculated changes and governance controls.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openConfigSection('events')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
              >
                <Zap className="h-3.5 w-3.5" />
                <span>Manage &amp; Create Events / Actions</span>
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
              {lifecycleEventRules.map((rule) => (
                <button
                  key={rule.id}
                  type="button"
                  onClick={() => openConfigSection('events')}
                  className={cn(
                    'flex cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition-all hover:border-[#0EA5E9]',
                    rule.enabled
                      ? 'border-slate-200 bg-[#FBFDFF]'
                      : 'border-slate-100 bg-slate-50 opacity-60'
                  )}
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#0F172A] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white">
                        {rule.eventCategory}
                      </span>
                      <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                        On {rule.triggerKind}
                      </span>
                      {rule.jmlTieIn !== 'None' && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                          → {rule.jmlTieIn}
                        </span>
                      )}
                    </div>
                    <div className="mt-1.5 text-xs font-bold text-[#0F172A]">{rule.name}</div>
                    <div className="mt-1 font-mono text-[10px] text-slate-500">
                      Target: {rule.targetObject} · {rule.propertyFilters.length} filter(s) ·{' '}
                      {rule.attributeMutations.length} mutation(s)
                    </div>
                  </div>
                  {rule.entitlementScope?.enabled && (
                    <div className="mt-2 truncate rounded bg-indigo-50 px-2 py-0.5 font-mono text-[9px] font-semibold text-indigo-700">
                      Entitlement: {rule.entitlementScope.entitlementName} ({rule.entitlementScope.reconciliationMode})
                    </div>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Predicted Future Leavers & Calculated Impact */}
          <PredictedLeaversPanel />

          {/* Interactive Live JML Proof-of-Concept Scenarios */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
              <AlertTriangle className="h-3.5 w-3.5 text-[#0EA5E9]" />
              <span>Run Live Interactive JML Scenarios</span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
              {pocScenarios.map((sc) => {
                const Icon = sc.icon;
                return (
                  <div
                    key={sc.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <span className={cn('inline-flex h-8 w-8 items-center justify-center rounded-xl', sc.accent)}>
                        <Icon className="h-4 w-4" />
                      </span>
                      <h3 className="mt-2.5 font-heading text-xs font-bold text-[#0F172A]">
                        {sc.title}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">{sc.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => runPocScenario(sc.id)}
                      className="mt-3.5 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      <span>Execute Live</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </Tabs.Content>

        {/* SECTION 2: CONFIGURATION (JOINERS, MOVERS, LEAVERS, POLICIES) */}
        <Tabs.Content value="configuration" className="focus:outline-none">
          <LifecycleConfigTab subtab={configSubtab} onSubtabChange={setConfigSubtab} />
        </Tabs.Content>

        {/* SECTION 3: SIMULATION & WORKFLOWS */}
        <Tabs.Content value="workflows-sim" className="focus:outline-none">
          <LifecycleSimulationAndWorkflowsTab />
        </Tabs.Content>

        {/* SECTION 4: LIFECYCLE EXPLORER & MONITORING */}
        <Tabs.Content value="monitoring" className="focus:outline-none">
          <LifecycleExplorerAndMonitoringTab />
        </Tabs.Content>
      </Tabs.Root>
    </div>
  );
}
