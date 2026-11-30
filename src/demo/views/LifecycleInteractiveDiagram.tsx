import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  Database,
  FolderTree,
  GitBranch,
  Layers,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserCheck,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { Switch } from '@/components/ui/Primitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

export type DiagramNodeId =
  | 'trigger-joiner'
  | 'trigger-mover'
  | 'trigger-leaver'
  | 'hub-centre'
  | 'engine-jml'
  | 'engine-policy'
  | 'engine-workflow'
  | 'engine-provisioning'
  | 'target-ad'
  | 'target-entra'
  | 'target-sap'
  | 'target-exchange'
  | 'target-powershell';

type FlowFilter = 'all' | 'joiner' | 'mover' | 'leaver' | 'exceptions';

export interface LifecycleDiagramNavCallbacks {
  onOpenConfigSubtab: (sub: 'joiners' | 'movers' | 'leavers' | 'policies') => void;
  onOpenSimulation: () => void;
  onOpenExplorer: () => void;
  onOpenMonitoring: () => void;
}

interface BandEdge {
  from: DiagramNodeId;
  to: DiagramNodeId;
  x1: number;
  x2: number;
  flows: FlowFilter[];
}

const BAND_1_EDGES: BandEdge[] = [
  { from: 'trigger-joiner', to: 'hub-centre', x1: 166.7, x2: 430, flows: ['all', 'joiner'] },
  { from: 'trigger-mover', to: 'hub-centre', x1: 500, x2: 500, flows: ['all', 'mover', 'exceptions'] },
  { from: 'trigger-leaver', to: 'hub-centre', x1: 833.3, x2: 570, flows: ['all', 'leaver', 'exceptions'] },
];

const BAND_2_EDGES: BandEdge[] = [
  { from: 'hub-centre', to: 'engine-jml', x1: 405, x2: 125, flows: ['all', 'joiner', 'mover', 'leaver'] },
  { from: 'hub-centre', to: 'engine-policy', x1: 470, x2: 375, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
  { from: 'hub-centre', to: 'engine-workflow', x1: 530, x2: 625, flows: ['all', 'joiner', 'mover', 'exceptions'] },
  { from: 'hub-centre', to: 'engine-provisioning', x1: 595, x2: 875, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
];

const BAND_3_EDGES: BandEdge[] = [
  { from: 'engine-provisioning', to: 'target-ad', x1: 835, x2: 100, flows: ['all', 'joiner', 'mover', 'leaver'] },
  { from: 'engine-provisioning', to: 'target-entra', x1: 855, x2: 300, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
  { from: 'engine-provisioning', to: 'target-sap', x1: 875, x2: 500, flows: ['all', 'mover', 'leaver', 'exceptions'] },
  { from: 'engine-provisioning', to: 'target-exchange', x1: 895, x2: 700, flows: ['all', 'joiner', 'leaver'] },
  { from: 'engine-provisioning', to: 'target-powershell', x1: 915, x2: 900, flows: ['all', 'joiner', 'leaver', 'exceptions'] },
];

function ConnectorBand({
  edges,
  selectedNode,
  flowFilter,
  markerPrefix,
}: {
  edges: BandEdge[];
  selectedNode: DiagramNodeId;
  flowFilter: FlowFilter;
  markerPrefix: string;
}) {
  return (
    <div className="hidden h-8 w-full md:block">
      <svg
        viewBox="0 0 1000 32"
        className="h-full w-full overflow-visible"
        preserveAspectRatio="none"
      >
        <defs>
          <marker
            id={`${markerPrefix}-active`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#0EA5E9" />
          </marker>
          <marker
            id={`${markerPrefix}-muted`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="4.5"
            markerHeight="4.5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#CBD5E1" />
          </marker>
          <marker
            id={`${markerPrefix}-alert`}
            viewBox="0 0 10 10"
            refX="8"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#F43F5E" />
          </marker>
        </defs>

        {edges.map((edge, idx) => {
          const matchesFlow = flowFilter === 'all' || edge.flows.includes(flowFilter);
          const touchesSelected =
            selectedNode === 'hub-centre' ||
            edge.from === selectedNode ||
            edge.to === selectedNode;
          const active = matchesFlow && touchesSelected;
          const isAlert = flowFilter === 'exceptions' && edge.flows.includes('exceptions');
          const d = `M ${edge.x1} 0 C ${edge.x1} 16, ${edge.x2} 16, ${edge.x2} 30`;

          return (
            <path
              key={idx}
              d={d}
              fill="none"
              vectorEffect="non-scaling-stroke"
              stroke={isAlert ? '#F43F5E' : active ? '#0EA5E9' : '#CBD5E1'}
              strokeWidth={active || isAlert ? 2.2 : 1.25}
              strokeDasharray={active || isAlert ? '5 4' : undefined}
              markerEnd={
                isAlert
                  ? `url(#${markerPrefix}-alert)`
                  : active
                    ? `url(#${markerPrefix}-active)`
                    : `url(#${markerPrefix}-muted)`
              }
              opacity={active || isAlert ? 0.95 : 0.45}
            />
          );
        })}
      </svg>
    </div>
  );
}

export function LifecycleInteractiveDiagram({
  onOpenConfigSubtab,
  onOpenSimulation,
  onOpenExplorer,
  onOpenMonitoring,
}: LifecycleDiagramNavCallbacks) {
  const joinerPolicies = useDemoStore((s) => s.joinerPolicies);
  const moverScenarios = useDemoStore((s) => s.moverScenarios);
  const leaverScenarios = useDemoStore((s) => s.leaverScenarios);
  const lifecycleWorkflows = useDemoStore((s) => s.lifecycleWorkflows);
  const lifecycleExceptions = useDemoStore((s) => s.lifecycleExceptions);
  const policyConflicts = useDemoStore((s) => s.policyConflicts);
  const rehireDetections = useDemoStore((s) => s.rehireDetections);
  const birthrights = useDemoStore((s) => s.birthrights);
  const ouAssignmentPolicies = useDemoStore((s) => s.ouAssignmentPolicies);
  const configuredConnectors = useDemoStore((s) => s.configuredConnectors);
  const predictedLeavers = useDemoStore((s) => s.predictedLeavers);
  const provisioningJobs = useDemoStore((s) => s.provisioningJobs);

  const toggleJoinerPolicy = useDemoStore((s) => s.toggleJoinerPolicy);
  const toggleLifecycleWorkflow = useDemoStore((s) => s.toggleLifecycleWorkflow);
  const replayLifecycleException = useDemoStore((s) => s.replayLifecycleException);
  const resolveLifecyclePolicyConflict = useDemoStore((s) => s.resolveLifecyclePolicyConflict);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const [selectedNode, setSelectedNode] = useState<DiagramNodeId>('hub-centre');
  const [flowFilter, setFlowFilter] = useState<FlowFilter>('all');

  const openExceptions = useMemo(
    () => lifecycleExceptions.filter((e) => e.status === 'Requires Attention'),
    [lifecycleExceptions]
  );
  const openConflicts = useMemo(
    () => policyConflicts.filter((c) => !c.resolved),
    [policyConflicts]
  );
  const activeWorkflowsCount = lifecycleWorkflows.filter((w) => w.active).length;

  const nodeCardClass = (id: DiagramNodeId, accentRing: string) =>
    cn(
      'group relative flex min-w-0 cursor-pointer flex-col rounded-xl border bg-white p-3 text-left transition-all duration-150',
      selectedNode === id
        ? `border-[#0EA5E9] shadow-md ring-2 ${accentRing}`
        : 'border-slate-200/90 shadow-xs hover:border-sky-300 hover:shadow-sm'
    );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
      {/* Header & Interactive Flow Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#0284C7] uppercase">
            <Layers className="h-3 w-3" />
            <span>Interactive JML Architecture &amp; Live Config Map</span>
          </div>
          <h2 className="mt-1.5 font-heading text-base font-bold text-[#0F172A]">
            Click Any Lifecycle Object to Inspect &amp; Control Live Configuration
          </h2>
          <p className="text-xs text-slate-500">
            Centralised Lifecycle Management administration over decoupled JML, Policy, Workflow, and Provisioning engines.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All Flows' },
              { id: 'joiner', label: 'Joiner Path' },
              { id: 'mover', label: 'Mover Path' },
              { id: 'leaver', label: 'Leaver Path' },
              { id: 'exceptions', label: `Exceptions (${openExceptions.length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFlowFilter(f.id)}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-all',
                flowFilter === f.id
                  ? f.id === 'exceptions'
                    ? 'border-rose-500 bg-rose-50 text-rose-700'
                    : 'border-[#0EA5E9] bg-[#0EA5E9] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* FULL-WIDTH FLUID ARCHITECTURE CANVAS (ZERO SCROLLBARS) */}
      <div className="mt-4 rounded-2xl border border-slate-200/80 bg-[#F8FBFF] p-4">
        {/* LAYER 1: LIFECYCLE TRIGGERS */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <button
            type="button"
            onClick={() => setSelectedNode('trigger-joiner')}
            className={nodeCardClass('trigger-joiner', 'ring-emerald-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-700 uppercase">
                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Joiner Events</span>
              </span>
              <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                {joinerPolicies.filter((p) => p.enabled).length}/{joinerPolicies.length} Active
              </span>
            </div>
            <div className="mt-1 truncate text-xs font-bold text-[#0F172A]">
              HRIS Hires · Contractors · Rehires
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
              128 joiners (30d) · {rehireDetections.length} rehire match
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedNode('trigger-mover')}
            className={nodeCardClass('trigger-mover', 'ring-sky-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Mover Change Engine</span>
              </span>
              <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                {moverScenarios.length} Scenarios
              </span>
            </div>
            <div className="mt-1 truncate text-xs font-bold text-[#0F172A]">
              Dept · Company · Manager · Title · Type
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
              46 movers · Full / Partial / No Recalc
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedNode('trigger-leaver')}
            className={nodeCardClass('trigger-leaver', 'ring-rose-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-rose-700 uppercase">
                <UserMinus className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">Leaver Scenarios</span>
              </span>
              <span className="shrink-0 rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                {leaverScenarios.filter((l) => l.enabled).length} Plans
              </span>
            </div>
            <div className="mt-1 truncate text-xs font-bold text-[#0F172A]">
              Immediate · Future · Expiry · Retire
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
              {predictedLeavers.filter((l) => l.status !== 'Offboarded').length} predicted · 6-step plan
            </div>
          </button>
        </div>

        {/* SVG BAND 1: Triggers -> Control Plane */}
        <ConnectorBand
          edges={BAND_1_EDGES}
          selectedNode={selectedNode}
          flowFilter={flowFilter}
          markerPrefix="b1"
        />

        {/* LAYER 2: CENTRAL CONTROL PLANE HUB */}
        <div className="mx-auto mt-3 max-w-xl md:mt-0">
          <button
            type="button"
            onClick={() => setSelectedNode('hub-centre')}
            className={cn(
              'w-full cursor-pointer rounded-2xl border px-4 py-3 text-center transition-all',
              selectedNode === 'hub-centre'
                ? 'border-[#0EA5E9] bg-[#0F172A] text-white shadow-lg ring-2 ring-sky-300'
                : 'border-slate-700 bg-[#0F172A] text-white hover:border-sky-400'
            )}
          >
            <div className="flex items-center justify-center gap-2 font-mono text-[10px] font-bold tracking-wider text-sky-300 uppercase">
              <Layers className="h-3.5 w-3.5" />
              <span>Central Administration &amp; Monitoring Layer</span>
            </div>
            <div className="mt-0.5 font-display text-sm font-extrabold text-white">
              IDENTRA Lifecycle Management Centre
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-slate-300">
              Non-monolithic control plane · {openExceptions.length} exceptions · {openConflicts.length} conflicts
            </div>
          </button>
        </div>

        {/* SVG BAND 2: Control Plane -> 4 Decoupled Engines */}
        <ConnectorBand
          edges={BAND_2_EDGES}
          selectedNode={selectedNode}
          flowFilter={flowFilter}
          markerPrefix="b2"
        />

        {/* LAYER 3: FOUR DECOUPLED SPECIALIZED ENGINES */}
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 md:mt-0">
          <button
            type="button"
            onClick={() => setSelectedNode('engine-jml')}
            className={nodeCardClass('engine-jml', 'ring-sky-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <UserCheck className="h-4 w-4 shrink-0 text-[#0284C7]" />
              <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                ENGINE 01
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-[#0F172A]">
              <span>JML Engine</span>
              <ArrowRight className="hidden h-3 w-3 text-slate-300 lg:inline" />
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Event detection, rehire matching &amp; identity state
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedNode('engine-policy')}
            className={nodeCardClass('engine-policy', 'ring-violet-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-violet-600" />
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold',
                  openConflicts.length > 0
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-violet-50 text-violet-700'
                )}
              >
                {openConflicts.length > 0 ? `${openConflicts.length} Conflicts` : 'ENGINE 02'}
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-[#0F172A]">
              <span>Policy Engine</span>
              <ArrowRight className="hidden h-3 w-3 text-slate-300 lg:inline" />
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
              {birthrights.length} birthrights · {ouAssignmentPolicies.length} OU policies · versions
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedNode('engine-workflow')}
            className={nodeCardClass('engine-workflow', 'ring-indigo-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <GitBranch className="h-4 w-4 shrink-0 text-indigo-600" />
              <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-indigo-700">
                {activeWorkflowsCount} Active
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs font-bold text-[#0F172A]">
              <span>Workflow Engine</span>
              <ArrowRight className="hidden h-3 w-3 text-slate-300 lg:inline" />
            </div>
            <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
              Orchestration, approvals &amp; fallback routing
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSelectedNode('engine-provisioning')}
            className={nodeCardClass('engine-provisioning', 'ring-emerald-200')}
          >
            <div className="flex items-center justify-between gap-2">
              <Cpu className="h-4 w-4 shrink-0 text-emerald-600" />
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 font-mono text-[9px] font-bold',
                  openExceptions.length > 0
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                )}
              >
                {openExceptions.length > 0 ? `${openExceptions.length} Alerts` : 'Healthy'}
              </span>
            </div>
            <div className="mt-1.5 text-xs font-bold text-[#0F172A]">Provisioning Engine</div>
            <div className="mt-0.5 text-[11px] leading-snug text-slate-500">
              {configuredConnectors.length} connectors · dry-run &amp; replay
            </div>
          </button>
        </div>

        {/* SVG BAND 3: Engines -> Identity & App Ecosystem */}
        <ConnectorBand
          edges={BAND_3_EDGES}
          selectedNode={selectedNode}
          flowFilter={flowFilter}
          markerPrefix="b3"
        />

        {/* LAYER 4: IDENTITY & APPLICATION ECOSYSTEM */}
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:mt-0 md:grid-cols-5">
          {[
            { id: 'target-ad' as const, label: 'Active Directory', sub: 'LDAPS · Dynamic OUs', icon: FolderTree },
            { id: 'target-entra' as const, label: 'Entra ID', sub: 'Graph · E3/E5 SKUs', icon: ShieldCheck },
            { id: 'target-sap' as const, label: 'SAP S/4HANA', sub: 'REST API · SoD Gate', icon: Database },
            { id: 'target-exchange' as const, label: 'Exchange', sub: 'EXO v3 · Mailboxes', icon: Server },
            { id: 'target-powershell' as const, label: 'PowerShell / Apps', sub: 'WinRM · Custom SQL', icon: Terminal },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedNode(t.id)}
                className={cn(
                  'flex min-w-0 cursor-pointer flex-col items-start rounded-xl border bg-white px-3 py-2 text-left transition-all',
                  selectedNode === t.id
                    ? 'border-[#0EA5E9] bg-sky-50/40 ring-2 ring-sky-200'
                    : 'border-slate-200 hover:border-sky-300'
                )}
              >
                <div className="flex w-full items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" />
                  <span className="truncate text-[11px] font-bold text-[#0F172A]">{t.label}</span>
                </div>
                <span className="mt-0.5 w-full truncate font-mono text-[9px] text-slate-500">
                  {t.sub}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* FULL-WIDTH SELECTED OBJECT INSPECTOR BAR (ZERO INNER SCROLLBARS) */}
      <div className="mt-4 rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#0284C7] uppercase">
              Selected Object Inspector
            </span>
            <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
              Live JML Config
            </span>
          </div>
          <span className="font-mono text-[10px] text-slate-400">
            Click any trigger, engine, or ecosystem target above to switch inspection context
          </span>
        </div>

        <div className="mt-3">
          {selectedNode === 'hub-centre' && (
            <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
              <div className="text-xs lg:col-span-8">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Lifecycle Management Centre — Unified Control Plane
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3 text-[11px] text-slate-700">
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <strong>1. What should happen</strong> when an identity joins, moves, or leaves?
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <strong>2. Why did the platform</strong> grant, retain, or remove specific access?
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <strong>3. Did it execute</strong> cleanly across every connected target system?
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 lg:col-span-4 lg:justify-end">
                <button
                  type="button"
                  onClick={onOpenSimulation}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Simulate Policy</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenExplorer}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Lifecycle Explorer</span>
                </button>
              </div>
            </div>
          )}

          {selectedNode === 'trigger-joiner' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Joiner Configuration ({joinerPolicies.length} Policies)
                </div>
                <button
                  type="button"
                  onClick={() => onOpenConfigSubtab('joiners')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                >
                  <span>Edit Joiner Rules &amp; Fallbacks</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {joinerPolicies.map((jp) => (
                  <div
                    key={jp.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#0F172A]">{jp.name}</div>
                      <div className="truncate font-mono text-[10px] text-slate-500">
                        {jp.actions.length} steps · {jp.provisioningTiming}
                      </div>
                    </div>
                    <Switch.Root
                      checked={jp.enabled}
                      onCheckedChange={() => toggleJoinerPolicy(jp.id)}
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedNode === 'trigger-mover' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Identity Change Management Engine ({moverScenarios.length} Change Scenarios)
                </div>
                <button
                  type="button"
                  onClick={() => onOpenConfigSubtab('movers')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                >
                  <span>Configure Mover Scenarios &amp; Diff</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {moverScenarios.map((mv) => (
                  <div
                    key={mv.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <span className="truncate font-medium text-[#0F172A]">{mv.scenario}</span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                        mv.recalculationMode === 'Full Recalculation'
                          ? 'bg-sky-50 text-[#0284C7]'
                          : mv.recalculationMode === 'Partial Recalculation'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-500'
                      )}
                    >
                      {mv.recalculationMode.replace(' Recalculation', '')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedNode === 'trigger-leaver' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Leaver Termination Scenarios ({leaverScenarios.length} Configured Plans)
                </div>
                <button
                  type="button"
                  onClick={() => onOpenConfigSubtab('leavers')}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                >
                  <span>Configure Leaver Execution Plans</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {leaverScenarios.map((lv) => (
                  <div
                    key={lv.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#0F172A]">{lv.scenarioType}</div>
                      <div className="truncate font-mono text-[9px] text-slate-500">
                        {lv.slaTarget}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                      {lv.steps.filter((s) => s.enabled).length}/6
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedNode === 'engine-jml' && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="max-w-2xl">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  JML Engine — Event Detection, State &amp; Rehire Matching
                </div>
                <p className="mt-1 text-slate-600">
                  Normalises HRIS deltas into deterministic Joiner, Mover, Leaver, and Rehire transitions. Active Rehire match:{' '}
                  <strong>{rehireDetections[0]?.identityName}</strong> ({rehireDetections[0]?.matchSignal}).
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenExplorer}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
              >
                <span>Open Lifecycle Explorer</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {selectedNode === 'engine-policy' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Policy Engine — {birthrights.length} Birthrights · {ouAssignmentPolicies.length} AD OU Policies
                </div>
                <button
                  type="button"
                  onClick={onOpenSimulation}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0EA5E9] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Run Policy Impact Simulation</span>
                </button>
              </div>
              {openConflicts.length > 0 ? (
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {openConflicts.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px]"
                    >
                      <div>
                        <div className="inline-flex items-center gap-1 font-bold text-amber-900">
                          <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                          {c.code} ({c.affectedIdentities} users)
                        </div>
                        <p className="mt-0.5 text-amber-800">{c.conflictDetail}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => resolveLifecyclePolicyConflict(c.id)}
                        className="shrink-0 cursor-pointer rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-amber-700"
                      >
                        Resolve
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Zero policy conflicts detected across all active assignment rules.
                </div>
              )}
            </div>
          )}

          {selectedNode === 'engine-workflow' && (
            <div className="space-y-3 text-xs">
              <div className="font-heading text-sm font-bold text-[#0F172A]">
                Workflow Engine ({activeWorkflowsCount}/{lifecycleWorkflows.length} Active Workflows)
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {lifecycleWorkflows.map((wf) => (
                  <div
                    key={wf.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-bold text-[#0284C7]">{wf.code}</div>
                      <div className="truncate text-[11px] font-medium text-[#0F172A]">{wf.name}</div>
                    </div>
                    <Switch.Root
                      checked={wf.active}
                      onCheckedChange={() => toggleLifecycleWorkflow(wf.id)}
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedNode === 'engine-provisioning' && (
            <div className="space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Provisioning Engine ({configuredConnectors.length} Connectors · {provisioningJobs.length} Tracked Jobs)
                </div>
                <button
                  type="button"
                  onClick={onOpenMonitoring}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Open Exceptions &amp; Replay Queue</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
                {openExceptions.slice(0, 3).map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/60 p-3 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-bold text-rose-800">{ex.eventCode}</div>
                      <div className="truncate font-semibold text-slate-800">
                        {ex.identityName} · {ex.targetSystem}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => replayLifecycleException(ex.id)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-rose-700"
                    >
                      <RotateCcw className="h-2.5 w-2.5" />
                      <span>Replay</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {selectedNode.startsWith('target-') && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              <div>
                <div className="font-heading text-sm font-bold text-[#0F172A]">
                  Target Ecosystem Endpoint — Masked Vault Connector
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-600">
                  {selectedNode === 'target-ad' &&
                    `${ouAssignmentPolicies.filter((p) => p.status === 'Active').length} active AD OU Assignment Policies · LDAPS (636)`}
                  {selectedNode === 'target-entra' &&
                    'Microsoft Graph v1.0 · License SKU capacity guardrails & session revocation'}
                  {selectedNode === 'target-sap' &&
                    'SAP S/4HANA Finance REST API · Pre-provisioning SoD validation'}
                  {selectedNode === 'target-exchange' &&
                    'Exchange Online EXO v3 · Shared mailbox conversion & Litigation Hold'}
                  {selectedNode === 'target-powershell' &&
                    'WinRM HTTPS (5986) PowerShell Connector · $Vault masked credentials'}
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setActiveSection(
                    selectedNode === 'target-ad'
                      ? 'ad-structural-governance'
                      : selectedNode === 'target-entra'
                        ? 'licenses'
                        : 'configuration'
                  )
                }
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
              >
                <span>Open Target System Configuration</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
