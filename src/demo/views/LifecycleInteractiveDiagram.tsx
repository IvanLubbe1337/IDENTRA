import { useMemo, useState } from 'react';
import {
  AlertTriangle,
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

interface FlowEdge {
  from: DiagramNodeId;
  to: DiagramNodeId;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  flows: FlowFilter[];
}

const FLOW_EDGES: FlowEdge[] = [
  // Triggers -> Hub
  { from: 'trigger-joiner', to: 'hub-centre', x1: 165, y1: 92, x2: 430, y2: 148, flows: ['all', 'joiner'] },
  { from: 'trigger-mover', to: 'hub-centre', x1: 480, y1: 92, x2: 480, y2: 148, flows: ['all', 'mover', 'exceptions'] },
  { from: 'trigger-leaver', to: 'hub-centre', x1: 795, y1: 92, x2: 530, y2: 148, flows: ['all', 'leaver', 'exceptions'] },
  // Hub -> 4 Decoupled Engines
  { from: 'hub-centre', to: 'engine-jml', x1: 390, y1: 214, x2: 130, y2: 276, flows: ['all', 'joiner', 'mover', 'leaver'] },
  { from: 'hub-centre', to: 'engine-policy', x1: 455, y1: 214, x2: 365, y2: 276, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
  { from: 'hub-centre', to: 'engine-workflow', x1: 505, y1: 214, x2: 595, y2: 276, flows: ['all', 'joiner', 'mover', 'exceptions'] },
  { from: 'hub-centre', to: 'engine-provisioning', x1: 570, y1: 214, x2: 830, y2: 276, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
  // Horizontal Engine Handoffs
  { from: 'engine-jml', to: 'engine-policy', x1: 235, y1: 316, x2: 260, y2: 316, flows: ['all', 'joiner', 'mover', 'leaver'] },
  { from: 'engine-policy', to: 'engine-workflow', x1: 470, y1: 316, x2: 495, y2: 316, flows: ['all', 'joiner', 'mover', 'exceptions'] },
  { from: 'engine-workflow', to: 'engine-provisioning', x1: 700, y1: 316, x2: 725, y2: 316, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
  // Provisioning & Policy -> Ecosystem Targets
  { from: 'engine-provisioning', to: 'target-ad', x1: 780, y1: 358, x2: 105, y2: 424, flows: ['all', 'joiner', 'mover', 'leaver'] },
  { from: 'engine-provisioning', to: 'target-entra', x1: 805, y1: 358, x2: 292, y2: 424, flows: ['all', 'joiner', 'mover', 'leaver', 'exceptions'] },
  { from: 'engine-provisioning', to: 'target-sap', x1: 830, y1: 358, x2: 480, y2: 424, flows: ['all', 'mover', 'leaver', 'exceptions'] },
  { from: 'engine-provisioning', to: 'target-exchange', x1: 855, y1: 358, x2: 668, y2: 424, flows: ['all', 'joiner', 'leaver'] },
  { from: 'engine-provisioning', to: 'target-powershell', x1: 875, y1: 358, x2: 855, y2: 424, flows: ['all', 'joiner', 'leaver', 'exceptions'] },
];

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

  const isEdgeHighlighted = (edge: FlowEdge) => {
    const matchesFlow = flowFilter === 'all' || edge.flows.includes(flowFilter);
    const touchesSelected = edge.from === selectedNode || edge.to === selectedNode;
    if (selectedNode === 'hub-centre') return matchesFlow;
    return matchesFlow && touchesSelected;
  };

  const nodeCardClass = (id: DiagramNodeId, accentRing: string) =>
    cn(
      'group relative flex cursor-pointer flex-col rounded-xl border bg-white p-3 text-left transition-all duration-150',
      selectedNode === id
        ? `border-[#0EA5E9] shadow-md ring-2 ${accentRing}`
        : 'border-slate-200/90 shadow-xs hover:border-sky-300 hover:shadow-sm'
    );

  return (
    <div className="space-y-4">
      {/* Diagram Header & Interactive Flow Trace Filter */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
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

        {/* Main Split: Interactive Diagram Canvas (8 cols) + Live Node Inspector (4 cols) */}
        <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-12">
          {/* Interactive Clickable Topology Canvas */}
          <div className="relative overflow-x-auto rounded-2xl border border-slate-200/80 bg-[#F8FBFF] p-4 xl:col-span-8">
            <div className="relative min-w-[780px]" style={{ height: 505 }}>
              {/* Background SVG Connector Wires */}
              <svg
                viewBox="0 0 960 505"
                className="pointer-events-none absolute inset-0 h-full w-full"
                preserveAspectRatio="none"
              >
                <defs>
                  <marker
                    id="arrow-active"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#0EA5E9" />
                  </marker>
                  <marker
                    id="arrow-muted"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#CBD5E1" />
                  </marker>
                  <marker
                    id="arrow-alert"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#F43F5E" />
                  </marker>
                </defs>

                {FLOW_EDGES.map((edge, idx) => {
                  const active = isEdgeHighlighted(edge);
                  const isAlert = flowFilter === 'exceptions' && edge.flows.includes('exceptions');
                  const midY = (edge.y1 + edge.y2) / 2;
                  const pathD =
                    edge.y1 === edge.y2
                      ? `M ${edge.x1} ${edge.y1} L ${edge.x2} ${edge.y2}`
                      : `M ${edge.x1} ${edge.y1} C ${edge.x1} ${midY}, ${edge.x2} ${midY}, ${edge.x2} ${edge.y2}`;

                  return (
                    <g key={idx}>
                      <path
                        d={pathD}
                        fill="none"
                        stroke={
                          isAlert
                            ? '#F43F5E'
                            : active
                              ? '#0EA5E9'
                              : '#CBD5E1'
                        }
                        strokeWidth={active || isAlert ? 2.4 : 1.3}
                        strokeDasharray={active || isAlert ? '6 4' : undefined}
                        markerEnd={
                          isAlert
                            ? 'url(#arrow-alert)'
                            : active
                              ? 'url(#arrow-active)'
                              : 'url(#arrow-muted)'
                        }
                        opacity={active || isAlert ? 0.95 : 0.45}
                      />
                    </g>
                  );
                })}
              </svg>

              {/* LAYER 1: LIFECYCLE TRIGGERS (Y=8) */}
              <div className="relative z-10 grid grid-cols-3 gap-4 px-2 pt-1">
                <button
                  type="button"
                  onClick={() => setSelectedNode('trigger-joiner')}
                  className={nodeCardClass('trigger-joiner', 'ring-emerald-200')}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-700 uppercase">
                      <UserPlus className="h-3.5 w-3.5" />
                      Joiner Events
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                      {joinerPolicies.filter((p) => p.enabled).length}/{joinerPolicies.length} Active
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-[#0F172A]">
                    HRIS Hires · Contractors · Rehires
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    128 joiners (30d) · {rehireDetections.length} rehire match
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedNode('trigger-mover')}
                  className={nodeCardClass('trigger-mover', 'ring-sky-200')}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                      <RefreshCw className="h-3.5 w-3.5" />
                      Mover Change Engine
                    </span>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                      {moverScenarios.length} Scenarios
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-[#0F172A]">
                    Dept · Company · Manager · Title · Type
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    46 movers · Full / Partial / No Recalc
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedNode('trigger-leaver')}
                  className={nodeCardClass('trigger-leaver', 'ring-rose-200')}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-rose-700 uppercase">
                      <UserMinus className="h-3.5 w-3.5" />
                      Leaver Scenarios
                    </span>
                    <span className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                      {leaverScenarios.filter((l) => l.enabled).length} Active Plans
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-[#0F172A]">
                    Immediate · Future · Expiry · Retire
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                    {predictedLeavers.filter((l) => l.status !== 'Offboarded').length} predicted · 6-step execution
                  </div>
                </button>
              </div>

              {/* LAYER 2: CENTRAL CONTROL PLANE HUB */}
              <div className="relative z-10 mx-auto mt-[54px] max-w-md px-2">
                <button
                  type="button"
                  onClick={() => setSelectedNode('hub-centre')}
                  className={cn(
                    'w-full cursor-pointer rounded-2xl border p-3.5 text-center transition-all',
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
                  <div className="mt-1 font-mono text-[10px] text-slate-300">
                    Non-monolithic control plane · {openExceptions.length} exceptions · {openConflicts.length} conflicts
                  </div>
                </button>
              </div>

              {/* LAYER 3: FOUR DECOUPLED SPECIALIZED ENGINES */}
              <div className="relative z-10 mt-[62px] grid grid-cols-4 gap-3 px-1">
                <button
                  type="button"
                  onClick={() => setSelectedNode('engine-jml')}
                  className={nodeCardClass('engine-jml', 'ring-sky-200')}
                >
                  <div className="flex items-center justify-between">
                    <UserCheck className="h-4 w-4 text-[#0284C7]" />
                    <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                      ENGINE 01
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-[#0F172A]">JML Engine</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                    Event detection, rehire matching &amp; identity state
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedNode('engine-policy')}
                  className={nodeCardClass('engine-policy', 'ring-violet-200')}
                >
                  <div className="flex items-center justify-between">
                    <ShieldCheck className="h-4 w-4 text-violet-600" />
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
                  <div className="mt-1.5 text-xs font-bold text-[#0F172A]">Policy Engine</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                    {birthrights.length} birthrights · {ouAssignmentPolicies.length} OU policies · versions
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedNode('engine-workflow')}
                  className={nodeCardClass('engine-workflow', 'ring-indigo-200')}
                >
                  <div className="flex items-center justify-between">
                    <GitBranch className="h-4 w-4 text-indigo-600" />
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-indigo-700">
                      {activeWorkflowsCount} Active
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-bold text-[#0F172A]">Workflow Engine</div>
                  <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                    Orchestration, approvals &amp; fallback routing
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedNode('engine-provisioning')}
                  className={nodeCardClass('engine-provisioning', 'ring-emerald-200')}
                >
                  <div className="flex items-center justify-between">
                    <Cpu className="h-4 w-4 text-emerald-600" />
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
                  <div className="mt-0.5 text-[10px] leading-snug text-slate-500">
                    {configuredConnectors.length} connectors · dry-run &amp; replay
                  </div>
                </button>
              </div>

              {/* LAYER 4: IDENTITY & APPLICATION ECOSYSTEM */}
              <div className="relative z-10 mt-[62px] grid grid-cols-5 gap-2.5 px-1">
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
                        'flex cursor-pointer flex-col items-start rounded-xl border bg-white px-2.5 py-2 text-left transition-all',
                        selectedNode === t.id
                          ? 'border-[#0EA5E9] bg-sky-50/40 ring-2 ring-sky-200'
                          : 'border-slate-200 hover:border-sky-300'
                      )}
                    >
                      <div className="flex items-center gap-1.5">
                        <Icon className="h-3.5 w-3.5 text-[#0284C7]" />
                        <span className="text-[11px] font-bold text-[#0F172A]">{t.label}</span>
                      </div>
                      <span className="mt-0.5 font-mono text-[9px] text-slate-500">{t.sub}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* LIVE CLICKED NODE INSPECTOR */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] p-4 xl:col-span-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
                <span className="font-mono text-[10px] font-bold tracking-wider text-[#0284C7] uppercase">
                  Selected Object Inspector
                </span>
                <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                  Live Config
                </span>
              </div>

              {selectedNode === 'hub-centre' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Lifecycle Management Centre
                  </div>
                  <p className="text-slate-600">
                    Centralised governance and administration layer uniting all 4 decoupled engines so admins can answer:
                  </p>
                  <ul className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-3 text-[11px] text-slate-700">
                    <li>1. <strong>What should happen</strong> when an identity changes?</li>
                    <li>2. <strong>Why</strong> did the platform make an access decision?</li>
                    <li>3. <strong>Did it execute</strong> cleanly across target systems?</li>
                  </ul>
                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={onOpenSimulation}
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0EA5E9] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Simulate Policy</span>
                    </button>
                    <button
                      type="button"
                      onClick={onOpenExplorer}
                      className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Lifecycle Explorer</span>
                    </button>
                  </div>
                </div>
              )}

              {selectedNode === 'trigger-joiner' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Joiner Configuration ({joinerPolicies.length} Policies)
                  </div>
                  <div className="space-y-2">
                    {joinerPolicies.map((jp) => (
                      <div
                        key={jp.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2.5"
                      >
                        <div>
                          <div className="font-semibold text-[#0F172A]">{jp.name}</div>
                          <div className="font-mono text-[10px] text-slate-500">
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
                  <button
                    type="button"
                    onClick={() => onOpenConfigSubtab('joiners')}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                  >
                    <span>Edit Joiner Rules &amp; Fallbacks</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {selectedNode === 'trigger-mover' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Identity Change Management Engine
                  </div>
                  <div className="space-y-1.5">
                    {moverScenarios.map((mv) => (
                      <div
                        key={mv.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                      >
                        <span className="font-medium text-[#0F172A]">{mv.scenario}</span>
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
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
                  <button
                    type="button"
                    onClick={() => onOpenConfigSubtab('movers')}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                  >
                    <span>Configure Mover Scenarios &amp; Diff</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {selectedNode === 'trigger-leaver' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Leaver Termination Scenarios ({leaverScenarios.length})
                  </div>
                  <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                    {leaverScenarios.map((lv) => (
                      <div
                        key={lv.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                      >
                        <div>
                          <div className="font-semibold text-[#0F172A]">{lv.scenarioType}</div>
                          <div className="font-mono text-[9px] text-slate-500">{lv.slaTarget}</div>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-700">
                          {lv.steps.filter((s) => s.enabled).length}/6 steps
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenConfigSubtab('leavers')}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                  >
                    <span>Configure Leaver Execution Plans</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {selectedNode === 'engine-jml' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    JML Engine (State &amp; Event Detection)
                  </div>
                  <p className="text-slate-600">
                    Normalises HRIS deltas into deterministic Joiner, Mover, Leaver, and Rehire state transitions without embedding target connector logic.
                  </p>
                  <div className="rounded-xl border border-sky-200 bg-sky-50/50 p-3 text-[11px]">
                    <div className="font-bold text-[#0284C7]">Rehire Detection Active</div>
                    <div className="mt-0.5 text-slate-700">
                      {rehireDetections[0]?.identityName} ({rehireDetections[0]?.matchSignal})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenExplorer}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                  >
                    <span>Open Lifecycle Explorer</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {selectedNode === 'engine-policy' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Policy Engine (Evaluations &amp; Conflicts)
                  </div>
                  <p className="text-slate-600">
                    Evaluates {birthrights.length} birthright rules, {ouAssignmentPolicies.length} AD OU policies, and SoD guardrails with version control.
                  </p>
                  {openConflicts.length > 0 ? (
                    <div className="space-y-1.5">
                      {openConflicts.map((c) => (
                        <div
                          key={c.id}
                          className="rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px]"
                        >
                          <div className="flex items-center justify-between font-bold text-amber-900">
                            <span className="inline-flex items-center gap-1">
                              <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                              {c.code} ({c.affectedIdentities} users)
                            </span>
                            <button
                              type="button"
                              onClick={() => resolveLifecyclePolicyConflict(c.id)}
                              className="cursor-pointer rounded bg-amber-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-amber-700"
                            >
                              Resolve
                            </button>
                          </div>
                          <p className="mt-1 text-amber-800">{c.conflictDetail}</p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 rounded-xl bg-emerald-50 p-2.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Zero policy conflicts detected.
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={onOpenSimulation}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0EA5E9] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Run Policy Impact Simulation</span>
                  </button>
                </div>
              )}

              {selectedNode === 'engine-workflow' && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Workflow Engine ({activeWorkflowsCount}/{lifecycleWorkflows.length} Active)
                  </div>
                  <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                    {lifecycleWorkflows.map((wf) => (
                      <div
                        key={wf.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2"
                      >
                        <div>
                          <div className="font-semibold text-[#0F172A]">{wf.code}</div>
                          <div className="line-clamp-1 text-[10px] text-slate-500">{wf.name}</div>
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
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Provisioning Engine &amp; Event Replay
                  </div>
                  <p className="text-slate-600">
                    Executes desired-state changes across {configuredConnectors.length} configured connectors ({provisioningJobs.length} total tracked jobs).
                  </p>
                  {openExceptions.slice(0, 2).map((ex) => (
                    <div
                      key={ex.id}
                      className="rounded-xl border border-rose-200 bg-rose-50/60 p-2.5 text-[11px]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-rose-800">{ex.eventCode}</span>
                        <button
                          type="button"
                          onClick={() => replayLifecycleException(ex.id)}
                          className="inline-flex cursor-pointer items-center gap-1 rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-700"
                        >
                          <RotateCcw className="h-2.5 w-2.5" />
                          <span>Replay</span>
                        </button>
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {ex.identityName} · {ex.targetSystem}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={onOpenMonitoring}
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    <span>Open Exceptions &amp; Replay Queue</span>
                  </button>
                </div>
              )}

              {selectedNode.startsWith('target-') && (
                <div className="space-y-2.5 text-xs">
                  <div className="font-heading text-sm font-bold text-[#0F172A]">
                    Target Ecosystem Endpoint
                  </div>
                  <p className="text-slate-600">
                    Connected via IDENTRA&apos;s masked Vault Connector Studio. Receives desired-state Joiner creates, Mover updates/OU moves, and Leaver revocations.
                  </p>
                  <div className="rounded-xl border border-slate-200 bg-white p-3 font-mono text-[10px] text-slate-600">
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
                    className="inline-flex w-full cursor-pointer items-center justify-center gap-1 rounded-xl bg-[#0F172A] px-3 py-2 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                  >
                    <span>Open Target System Configuration</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-4 border-t border-slate-200 pt-2.5 font-mono text-[10px] text-slate-400">
              Tip: Click any trigger, engine, or target node to trace upstream &amp; downstream JML links.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
