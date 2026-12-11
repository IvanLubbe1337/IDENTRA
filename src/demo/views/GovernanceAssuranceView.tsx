import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Download,
  FlaskConical,
  Lock,
  Plus,
  Radar,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  Sparkles,
  Table2,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import type {
  DemoGovernanceControl,
  GovernanceControlDomain,
  GovernanceControlViolation,
} from '@/data/demoSampleData';
import { computeGovernanceCompliancePct } from '@/data/bulkScaleData';
import { Dialog, Switch, Tabs } from '@/components/ui/Primitives';
import {
  BulkActionBar,
  BulkConfirmDialog,
  PaginationBar,
  SelectAllAcrossPagesBanner,
  usePaginatedSelection,
} from '@/components/ui/BulkTablePrimitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

type WorkspaceTab = 'controls' | 'workbench';
type StatusFilter = 'All' | 'Violation' | 'Compliant';
type EnforcementFilter =
  | 'All'
  | 'Both Active'
  | 'Preventative Active'
  | 'Detective Only';
type WorkbenchTriage =
  | 'open'
  | 'critical-high'
  | 'empty-deletable'
  | 'protected'
  | 'resolved'
  | 'all';
type GaBulkAction = 'remediate' | 'exception' | 'assign-steward';

interface FlattenedGaViolation {
  compositeId: string;
  controlId: string;
  controlCode: string;
  controlName: string;
  domain: GovernanceControlDomain;
  severity: DemoGovernanceControl['severity'];
  detectiveEnabled: boolean;
  violation: GovernanceControlViolation;
}

const DOMAINS: GovernanceControlDomain[] = [
  'Ownership',
  'Identity Hygiene',
  'Account Integrity',
  'Access Hygiene',
  'Non-Human Governance',
];

const STEWARDS = [
  'Claire Vance',
  'David Chen',
  'Alex Carter',
  'Priya Nair',
  'Marcus Bell',
  'Hannah Lindqvist',
  'Sarah Jenkins',
  'Platform Security Ops',
];

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n'
  );
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function GovernanceAssuranceView() {
  const governanceControls = useDemoStore((s) => s.governanceControls);
  const datasetScale = useDemoStore((s) => s.datasetScale);
  const searchQuery = useDemoStore((s) => s.searchQuery);
  const toggleGovernanceControlEnforcement = useDemoStore(
    (s) => s.toggleGovernanceControlEnforcement
  );
  const remediateGovernanceViolation = useDemoStore(
    (s) => s.remediateGovernanceViolation
  );
  const remediateAllControlViolations = useDemoStore(
    (s) => s.remediateAllControlViolations
  );
  const bulkRemediateGovernanceViolations = useDemoStore(
    (s) => s.bulkRemediateGovernanceViolations
  );
  const triggerEmptyEntitlementDeletion = useDemoStore(
    (s) => s.triggerEmptyEntitlementDeletion
  );
  const bulkDeleteEmptyEntitlements = useDemoStore(
    (s) => s.bulkDeleteEmptyEntitlements
  );
  const approveEmptyEntitlementException = useDemoStore(
    (s) => s.approveEmptyEntitlementException
  );
  const runGovernanceDetectiveScan = useDemoStore(
    (s) => s.runGovernanceDetectiveScan
  );
  const addGovernanceControl = useDemoStore((s) => s.addGovernanceControl);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);
  const openReportingTab = useDemoStore((s) => s.openReportingTab);

  // Top-level workspace tab
  const [workspaceTab, setWorkspaceTab] = useState<WorkspaceTab>('workbench');

  // Controls Posture filters
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [enforcementFilter, setEnforcementFilter] =
    useState<EnforcementFilter>('All');

  // Unified Violations Workbench filters
  const [wbTriage, setWbTriage] = useState<WorkbenchTriage>('open');
  const [wbControlFilter, setWbControlFilter] = useState<string>('All');
  const [wbDomainFilter, setWbDomainFilter] = useState<'All' | GovernanceControlDomain>('All');
  const [wbSeverityFilter, setWbSeverityFilter] = useState<'All' | 'Critical' | 'High' | 'Medium'>(
    'All'
  );
  const [wbSystemFilter, setWbSystemFilter] = useState<string>('All');
  const [wbSearch, setWbSearch] = useState('');

  // Slide-over Control Inspector Drawer state
  const [inspectControlId, setInspectControlId] = useState<string | null>(null);
  const [drawerStatusFilter, setDrawerStatusFilter] = useState<'Open' | 'Resolved' | 'All'>('Open');
  const [drawerSearch, setDrawerSearch] = useState('');
  const [deletionExecutionMode, setDeletionExecutionMode] = useState<
    'immediate' | 'simulation'
  >('immediate');

  // Bulk Confirmation Modal state (shared between Workbench and Drawer)
  const [bulkModal, setBulkModal] = useState<{
    action: GaBulkAction;
    targets: FlattenedGaViolation[];
  } | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [bulkExceptionDays, setBulkExceptionDays] = useState(90);
  const [bulkSteward, setBulkSteward] = useState(STEWARDS[0]);
  const [bulkExecMode, setBulkExecMode] = useState<'immediate' | 'simulation'>('immediate');

  // New Control Builder modal & Preventative Gate Banner
  const [builderOpen, setBuilderOpen] = useState(false);
  const [preventativeTestBanner, setPreventativeTestBanner] = useState<{
    code: string;
    name: string;
    blocked: boolean;
    attemptedAction: string;
    outcome: string;
  } | null>(null);
  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftDomain, setDraftDomain] = useState<GovernanceControlDomain>('Ownership');
  const [draftSeverity, setDraftSeverity] = useState<'Critical' | 'High' | 'Medium'>('High');
  const [draftPrev, setDraftPrev] = useState(true);
  const [draftDet, setDraftDet] = useState(true);

  const openViolationsFor = (ctrl: DemoGovernanceControl) =>
    ctrl.detectiveEnabled ? ctrl.violations.filter((v) => !v.resolved) : [];

  // Flatten all detective violations once per store change
  const allFlattenedViolations = useMemo<FlattenedGaViolation[]>(() => {
    const out: FlattenedGaViolation[] = [];
    for (const ctrl of governanceControls) {
      if (!ctrl.detectiveEnabled) continue;
      for (const v of ctrl.violations) {
        out.push({
          compositeId: `${ctrl.id}::${v.id}`,
          controlId: ctrl.id,
          controlCode: ctrl.code,
          controlName: ctrl.name,
          domain: ctrl.domain,
          severity: ctrl.severity,
          detectiveEnabled: ctrl.detectiveEnabled,
          violation: v,
        });
      }
    }
    return out;
  }, [governanceControls]);

  const metrics = useMemo(() => {
    let totalViolations = 0;
    let criticalHighOpen = 0;
    let emptyDeletableOpen = 0;
    let protectedOpen = 0;
    let resolvedCount = 0;
    const systems = new Set<string>();

    for (const row of allFlattenedViolations) {
      if (row.violation.targetSystem) systems.add(row.violation.targetSystem);
      if (row.violation.resolved) {
        resolvedCount++;
      } else {
        totalViolations++;
        if (row.severity === 'Critical' || row.severity === 'High') criticalHighOpen++;
        if (row.violation.daysEmpty !== undefined && row.violation.deletableInTarget !== false) {
          emptyDeletableOpen++;
        }
        if (row.violation.deletableInTarget === false) {
          protectedOpen++;
        }
      }
    }

    const preventativeActive = governanceControls.filter((c) => c.preventativeEnabled).length;
    const detectiveActive = governanceControls.filter((c) => c.detectiveEnabled).length;
    const compliancePct = computeGovernanceCompliancePct(governanceControls);

    return {
      totalViolations,
      criticalHighOpen,
      emptyDeletableOpen,
      protectedOpen,
      resolvedCount,
      totalAll: allFlattenedViolations.length,
      compliancePct,
      preventativeActive,
      detectiveActive,
      totalControls: governanceControls.length,
      systems: Array.from(systems).sort(),
    };
  }, [governanceControls, allFlattenedViolations]);

  const filteredControls = useMemo(() => {
    const needle = searchQuery.trim().toLowerCase();
    return governanceControls.filter((ctrl) => {
      const openCount = openViolationsFor(ctrl).length;
      const isViolation = openCount > 0;

      if (statusFilter === 'Violation' && !isViolation) return false;
      if (statusFilter === 'Compliant' && isViolation) return false;
      if (
        enforcementFilter === 'Both Active' &&
        !(ctrl.preventativeEnabled && ctrl.detectiveEnabled)
      ) {
        return false;
      }
      if (enforcementFilter === 'Preventative Active' && !ctrl.preventativeEnabled) {
        return false;
      }
      if (
        enforcementFilter === 'Detective Only' &&
        !(ctrl.detectiveEnabled && !ctrl.preventativeEnabled)
      ) {
        return false;
      }

      if (!needle) return true;
      const hay = `${ctrl.code} ${ctrl.name} ${ctrl.description} ${ctrl.domain}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [governanceControls, statusFilter, enforcementFilter, searchQuery]);

  // Unified Workbench filtered list
  const combinedWbNeedle = `${searchQuery} ${wbSearch}`.trim().toLowerCase();
  const filteredWorkbench = useMemo(() => {
    return allFlattenedViolations.filter((row) => {
      const v = row.violation;
      if (wbTriage === 'open' && v.resolved) return false;
      if (
        wbTriage === 'critical-high' &&
        (v.resolved || (row.severity !== 'Critical' && row.severity !== 'High'))
      ) {
        return false;
      }
      if (
        wbTriage === 'empty-deletable' &&
        (v.resolved || v.daysEmpty === undefined || v.deletableInTarget === false)
      ) {
        return false;
      }
      if (wbTriage === 'protected' && (v.resolved || v.deletableInTarget !== false)) {
        return false;
      }
      if (wbTriage === 'resolved' && !v.resolved) return false;

      if (wbControlFilter !== 'All' && row.controlId !== wbControlFilter) return false;
      if (wbDomainFilter !== 'All' && row.domain !== wbDomainFilter) return false;
      if (wbSeverityFilter !== 'All' && row.severity !== wbSeverityFilter) return false;
      if (wbSystemFilter !== 'All' && (v.targetSystem ?? 'Unassigned') !== wbSystemFilter) {
        return false;
      }

      if (combinedWbNeedle) {
        const hay =
          `${row.controlCode} ${row.controlName} ${v.objectName} ${v.objectType} ${v.targetSystem ?? ''} ${v.detail} ${v.suggestedFix} ${v.assignedSteward ?? ''}`.toLowerCase();
        if (!hay.includes(combinedWbNeedle)) return false;
      }
      return true;
    });
  }, [
    allFlattenedViolations,
    wbTriage,
    wbControlFilter,
    wbDomainFilter,
    wbSeverityFilter,
    wbSystemFilter,
    combinedWbNeedle,
  ]);

  const wbResetKey = `${wbTriage}|${wbControlFilter}|${wbDomainFilter}|${wbSeverityFilter}|${wbSystemFilter}|${combinedWbNeedle}|${datasetScale}`;
  const wbPagination = usePaginatedSelection(
    filteredWorkbench,
    (row) => row.compositeId,
    { initialPageSize: 25, resetKey: wbResetKey }
  );

  // Slide-over Control Inspector Drawer paginated list
  const inspectedControl: DemoGovernanceControl | null = inspectControlId
    ? (governanceControls.find((c) => c.id === inspectControlId) ?? null)
    : null;

  const drawerViolations = useMemo<FlattenedGaViolation[]>(() => {
    if (!inspectedControl) return [];
    const needle = drawerSearch.trim().toLowerCase();
    return inspectedControl.violations
      .filter((v) => {
        if (drawerStatusFilter === 'Open' && v.resolved) return false;
        if (drawerStatusFilter === 'Resolved' && !v.resolved) return false;
        if (!needle) return true;
        return `${v.objectName} ${v.objectType} ${v.targetSystem ?? ''} ${v.detail} ${v.suggestedFix}`
          .toLowerCase()
          .includes(needle);
      })
      .map((v) => ({
        compositeId: `${inspectedControl.id}::${v.id}`,
        controlId: inspectedControl.id,
        controlCode: inspectedControl.code,
        controlName: inspectedControl.name,
        domain: inspectedControl.domain,
        severity: inspectedControl.severity,
        detectiveEnabled: inspectedControl.detectiveEnabled,
        violation: v,
      }));
  }, [inspectedControl, drawerStatusFilter, drawerSearch]);

  const drawerPagination = usePaginatedSelection(
    drawerViolations,
    (r) => r.compositeId,
    {
      initialPageSize: 15,
      resetKey: `${inspectControlId ?? ''}|${drawerStatusFilter}|${drawerSearch}|${datasetScale}`,
    }
  );

  const openBulkModalFor = (action: GaBulkAction, targets: FlattenedGaViolation[]) => {
    if (targets.length === 0) return;
    const defaults: Record<GaBulkAction, string> = {
      remediate: 'Automated detective hygiene remediation approved by IAM Governance.',
      exception: 'Time-bound retention / governance exception approved pending owner migration.',
      'assign-steward': 'Delegated remediation ownership to domain steward for SLA tracking.',
    };
    setBulkReason(defaults[action]);
    setBulkExecMode(deletionExecutionMode);
    setBulkModal({ action, targets });
  };

  const confirmBulkModal = () => {
    if (!bulkModal) return;
    bulkRemediateGovernanceViolations({
      items: bulkModal.targets.map((t) => ({
        controlId: t.controlId,
        violationId: t.violation.id,
      })),
      action: bulkModal.action,
      reason: bulkReason,
      executionMode: bulkExecMode,
      exceptionDays: bulkExceptionDays,
      stewardName: bulkSteward,
    });
    setBulkModal(null);
    wbPagination.clearSelection();
    drawerPagination.clearSelection();
  };

  const runPreventativeGateTest = (ctrl: DemoGovernanceControl) => {
    setPreventativeTestBanner({
      code: ctrl.code,
      name: ctrl.name,
      blocked: ctrl.preventativeEnabled,
      attemptedAction: ctrl.preventativeTestExample.attemptedAction,
      outcome: ctrl.preventativeEnabled
        ? ctrl.preventativeTestExample.blockedMessage
        : ctrl.preventativeTestExample.allowedMessage,
    });
  };

  const handleSaveNewControl = () => {
    if (!draftName.trim() || !draftDescription.trim()) return;
    addGovernanceControl({
      name: draftName.trim(),
      description: draftDescription.trim(),
      domain: draftDomain,
      severity: draftSeverity,
      preventativeEnabled: draftPrev,
      detectiveEnabled: draftDet,
    });
    setDraftName('');
    setDraftDescription('');
    setDraftDomain('Ownership');
    setDraftSeverity('High');
    setDraftPrev(true);
    setDraftDet(true);
    setBuilderOpen(false);
  };

  const hasEmptyInModal = Boolean(
    bulkModal?.targets.some((t) => t.violation.daysEmpty !== undefined)
  );

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Governance Assurance
          </h1>
          <p className="text-sm text-slate-500">
            Configure <strong className="text-slate-700">Preventative</strong> &amp;{' '}
            <strong className="text-slate-700">Detective</strong> controls and triage thousands of
            assurance violations in bulk with paging and cross-page selection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={runGovernanceDetectiveScan}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#0EA5E9]" />
            <span>Run Detective Scan</span>
          </button>

          <button
            type="button"
            onClick={() => setBuilderOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0284C7]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Control</span>
          </button>
        </div>
      </div>

      {/* Platform Health Assurance Hero Strip */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-slate-500 uppercase">
              Platform Health · Continuous Assurance Posture
            </span>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {metrics.totalControls} Controls · {metrics.totalAll.toLocaleString()} Tracked Findings
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-sky-100 bg-sky-50/40 p-4">
            <div className="flex items-baseline justify-between">
              <span className="font-display text-3xl font-extrabold text-[#0284C7] tabular-nums">
                {metrics.compliancePct}%
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                {metrics.compliancePct >= 99 ? 'Optimal' : 'Healthy'}
              </span>
            </div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A]">
              Governance compliance
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-sky-100">
              <div
                className="h-full rounded-full bg-[#0EA5E9] transition-all duration-500"
                style={{ width: `${metrics.compliancePct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
            <div className="flex items-baseline justify-between">
              <span
                className={cn(
                  'font-display text-3xl font-extrabold tabular-nums',
                  metrics.totalViolations > 0 ? 'text-rose-600' : 'text-emerald-600'
                )}
              >
                {metrics.totalViolations.toLocaleString()}
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                {metrics.resolvedCount.toLocaleString()} resolved
              </span>
            </div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A]">
              Open governance violations
            </div>
            <div className="mt-1.5 text-[11px] text-slate-500">
              {metrics.criticalHighOpen.toLocaleString()} Critical/High priority
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-2xl font-extrabold text-[#0F172A]">
                {metrics.preventativeActive}
                <span className="text-base font-semibold text-slate-400">
                  /{metrics.totalControls}
                </span>
              </span>
              <ShieldCheck className="h-4 w-4 text-[#0EA5E9]" />
            </div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A]">
              Preventative controls
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Stops violating creates &amp; modifications
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4">
            <div className="flex items-center justify-between">
              <span className="font-display text-2xl font-extrabold text-[#0F172A]">
                {metrics.detectiveActive}
                <span className="text-base font-semibold text-slate-400">
                  /{metrics.totalControls}
                </span>
              </span>
              <Radar className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="mt-1 text-xs font-semibold text-[#0F172A]">
              Detective controls
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Continuously scans existing data
            </div>
          </div>
        </div>
      </div>

      {/* Live Preventative Gate Simulation Result Banner */}
      {preventativeTestBanner && (
        <div
          className={cn(
            'flex items-start justify-between gap-3 rounded-2xl border px-4 py-3.5 text-xs shadow-xs',
            preventativeTestBanner.blocked
              ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          )}
        >
          <div className="flex items-start gap-2.5">
            {preventativeTestBanner.blocked ? (
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            )}
            <div className="space-y-0.5">
              <div className="font-mono text-[10px] font-bold uppercase">
                Preventative Gate Test · {preventativeTestBanner.code} ({preventativeTestBanner.name})
              </div>
              <div className="font-mono text-[11px] opacity-80">
                Attempted: {preventativeTestBanner.attemptedAction}
              </div>
              <div className="font-semibold">{preventativeTestBanner.outcome}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPreventativeTestBanner(null)}
            className="cursor-pointer rounded p-1 opacity-70 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Dual-Workspace Tabs: Unified Bulk Violations Workbench + Controls Posture */}
      <Tabs.Root
        value={workspaceTab}
        onValueChange={(v) => setWorkspaceTab(v as WorkspaceTab)}
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs.List className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xs">
            <Tabs.Trigger
              value="workbench"
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all focus:outline-none',
                workspaceTab === 'workbench'
                  ? 'bg-sky-50 text-[#0284C7] ring-1 ring-sky-200/80'
                  : 'text-slate-600 hover:bg-slate-50'
              )}
            >
              <Table2 className="h-3.5 w-3.5 text-[#0EA5E9]" />
              <span>Violations Workbench (Bulk Queue)</span>
              <span className="rounded-full bg-rose-100 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700 tabular-nums">
                {metrics.totalViolations.toLocaleString()}
              </span>
            </Tabs.Trigger>

            <Tabs.Trigger
              value="controls"
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-all focus:outline-none',
                workspaceTab === 'controls'
                  ? 'bg-sky-50 text-[#0284C7] ring-1 ring-sky-200/80'
                  : 'text-slate-600 hover:bg-slate-50'
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5 text-[#0EA5E9]" />
              <span>Controls Posture &amp; Enforcement ({metrics.totalControls})</span>
            </Tabs.Trigger>
          </Tabs.List>

          {workspaceTab === 'workbench' && (
            <button
              type="button"
              onClick={() =>
                downloadCsv(
                  `identra-governance-violations-${filteredWorkbench.length}.csv`,
                  [
                    'Control Code',
                    'Control Name',
                    'Domain',
                    'Severity',
                    'Object Type',
                    'Object Name',
                    'Target System',
                    'Detected At',
                    'Detail',
                    'Suggested Fix',
                    'Status',
                    'Outcome',
                  ],
                  filteredWorkbench.map((r) => [
                    r.controlCode,
                    r.controlName,
                    r.domain,
                    r.severity,
                    r.violation.objectType,
                    r.violation.objectName,
                    r.violation.targetSystem ?? '',
                    r.violation.detectedAt,
                    r.violation.detail,
                    r.violation.suggestedFix,
                    r.violation.resolved
                      ? (r.violation.resolutionType ?? 'Resolved')
                      : 'Open',
                    r.violation.remediationOutcome ?? '',
                  ])
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV ({filteredWorkbench.length.toLocaleString()})</span>
            </button>
          )}
        </div>

        {/* ===================== TAB 1: UNIFIED BULK VIOLATIONS WORKBENCH ===================== */}
        <Tabs.Content value="workbench" className="space-y-4 focus:outline-none">
          {/* Quick Triage Presets */}
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
            {(
              [
                {
                  id: 'open' as const,
                  label: 'All Open',
                  count: metrics.totalViolations,
                  tone: 'text-rose-600',
                },
                {
                  id: 'critical-high' as const,
                  label: 'Critical & High',
                  count: metrics.criticalHighOpen,
                  tone: 'text-amber-600',
                },
                {
                  id: 'empty-deletable' as const,
                  label: 'Empty (Deletable)',
                  count: metrics.emptyDeletableOpen,
                  tone: 'text-[#0284C7]',
                },
                {
                  id: 'protected' as const,
                  label: 'Protected / Exception',
                  count: metrics.protectedOpen,
                  tone: 'text-indigo-600',
                },
                {
                  id: 'resolved' as const,
                  label: 'Resolved / Closed',
                  count: metrics.resolvedCount,
                  tone: 'text-emerald-600',
                },
                {
                  id: 'all' as const,
                  label: 'All Findings',
                  count: metrics.totalAll,
                  tone: 'text-[#0F172A]',
                },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setWbTriage(preset.id)}
                className={cn(
                  'cursor-pointer rounded-xl border p-2.5 text-left transition-all',
                  wbTriage === preset.id
                    ? 'border-[#0EA5E9] bg-sky-50/70 ring-1 ring-[#0EA5E9]/30'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-[11px] font-semibold text-[#0F172A]">
                    {preset.label}
                  </span>
                  <span className={cn('font-mono text-sm font-extrabold tabular-nums', preset.tone)}>
                    {preset.count.toLocaleString()}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {/* Filter Strip + Paginated Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 p-4">
              <div className="relative min-w-[200px] flex-1 max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={wbSearch}
                  onChange={(e) => setWbSearch(e.target.value)}
                  placeholder="Search object, control, system..."
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={wbControlFilter}
                onChange={(e) => setWbControlFilter(e.target.value)}
                aria-label="Filter by control"
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="All">Control: All ({governanceControls.length})</option>
                {governanceControls.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {c.name} ({openViolationsFor(c).length})
                  </option>
                ))}
              </select>

              <select
                value={wbDomainFilter}
                onChange={(e) =>
                  setWbDomainFilter(e.target.value as 'All' | GovernanceControlDomain)
                }
                aria-label="Filter by domain"
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="All">Domain: All</option>
                {DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>

              <select
                value={wbSeverityFilter}
                onChange={(e) =>
                  setWbSeverityFilter(e.target.value as 'All' | 'Critical' | 'High' | 'Medium')
                }
                aria-label="Filter by severity"
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="All">Severity: All</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
              </select>

              <select
                value={wbSystemFilter}
                onChange={(e) => setWbSystemFilter(e.target.value)}
                aria-label="Filter by target system"
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="All">System: All</option>
                {metrics.systems.map((sys) => (
                  <option key={sys} value={sys}>
                    {sys}
                  </option>
                ))}
              </select>

              {filteredWorkbench.length > 0 && wbPagination.selectedCount === 0 && (
                <button
                  type="button"
                  onClick={wbPagination.selectAllFiltered}
                  className="ml-auto cursor-pointer font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
                >
                  Select all {filteredWorkbench.length.toLocaleString()} matching →
                </button>
              )}
            </div>

            <SelectAllAcrossPagesBanner
              pageSelectedCount={wbPagination.pageItems.length}
              totalFilteredSelectable={filteredWorkbench.length}
              totalPages={wbPagination.totalPages}
              selectedCount={wbPagination.selectedCount}
              allFilteredSelected={wbPagination.allFilteredSelected}
              isPageAllSelected={wbPagination.isPageAllSelected}
              onSelectAllFiltered={wbPagination.selectAllFiltered}
              onClearSelection={wbPagination.clearSelection}
              itemLabel="violations"
            />

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200/80 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
                  <tr>
                    <th className="w-10 px-3.5 py-3">
                      <input
                        type="checkbox"
                        checked={wbPagination.isPageAllSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = wbPagination.isPageSomeSelected;
                        }}
                        onChange={wbPagination.toggleCurrentPage}
                        aria-label="Select all violations on page"
                        className="h-3.5 w-3.5 cursor-pointer accent-[#0EA5E9]"
                      />
                    </th>
                    <th className="px-3 py-3">Control &amp; Severity</th>
                    <th className="px-3 py-3">Affected Object &amp; System</th>
                    <th className="px-3 py-3">Finding &amp; Suggested Fix</th>
                    <th className="px-3 py-3">State / Steward</th>
                    <th className="px-3.5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {wbPagination.pageItems.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-12 text-center text-xs text-slate-500">
                        Zero governance assurance findings match the current filter criteria.
                      </td>
                    </tr>
                  ) : (
                    wbPagination.pageItems.map((row) => {
                      const v = row.violation;
                      const checked = wbPagination.isSelected(row.compositeId);
                      return (
                        <tr
                          key={row.compositeId}
                          className={cn(
                            'transition-colors hover:bg-sky-50/35',
                            checked && 'bg-sky-50/60',
                            v.resolved && !checked && 'bg-slate-50/40'
                          )}
                        >
                          <td className="px-3.5 py-2.5 align-middle">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => wbPagination.toggleOne(row.compositeId)}
                              aria-label={`Select ${v.objectName}`}
                              className="h-3.5 w-3.5 cursor-pointer accent-[#0EA5E9]"
                            />
                          </td>

                          <td className="whitespace-nowrap px-3 py-2.5 align-middle">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectControlId(row.controlId)}
                                className="cursor-pointer rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0284C7] hover:bg-sky-100"
                              >
                                {row.controlCode}
                              </button>
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                                  row.severity === 'Critical'
                                    ? 'bg-rose-50 text-rose-600'
                                    : row.severity === 'High'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-slate-100 text-slate-600'
                                )}
                              >
                                {row.severity}
                              </span>
                            </div>
                            <div className="mt-0.5 text-[11px] font-medium text-slate-600">
                              {row.controlName}
                            </div>
                          </td>

                          <td className="max-w-[230px] px-3 py-2.5 align-middle">
                            <div className="truncate font-semibold text-[#0F172A]" title={v.objectName}>
                              {v.objectName}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-1 font-mono text-[10px] text-slate-400">
                              <span className="rounded bg-slate-100 px-1 text-[9px] font-semibold text-slate-600">
                                {v.objectType}
                              </span>
                              {v.targetSystem && (
                                <span className="text-[#0284C7]">{v.targetSystem}</span>
                              )}
                              {v.deletableInTarget === false && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-amber-50 px-1 text-[9px] font-bold text-amber-800">
                                  <Lock className="h-2.5 w-2.5" />
                                  Protected
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="max-w-[320px] px-3 py-2.5 align-middle">
                            <div className="truncate text-slate-700" title={v.detail}>
                              {v.detail}
                            </div>
                            <div
                              className="mt-0.5 truncate font-mono text-[10px] text-slate-400"
                              title={v.suggestedFix}
                            >
                              Fix: <span className="text-slate-600">{v.suggestedFix}</span>
                            </div>
                          </td>

                          <td className="max-w-[190px] px-3 py-2.5 align-middle">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                                v.resolved
                                  ? v.resolutionType === 'Exception Approved'
                                    ? 'bg-indigo-50 text-indigo-700'
                                    : 'bg-emerald-50 text-emerald-700'
                                  : 'bg-rose-50 text-rose-700'
                              )}
                            >
                              {v.resolved
                                ? (v.resolutionType ?? 'Resolved')
                                : 'Open Violation'}
                            </span>
                            {(v.assignedSteward || v.exceptionExpiry || v.remediationOutcome) && (
                              <div
                                className="mt-0.5 truncate text-[10px] text-slate-500"
                                title={v.remediationOutcome ?? v.assignedSteward}
                              >
                                {v.exceptionExpiry
                                  ? `Exp ${v.exceptionExpiry}`
                                  : v.assignedSteward
                                    ? `Steward: ${v.assignedSteward}`
                                    : v.remediationOutcome}
                              </div>
                            )}
                          </td>

                          <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle">
                            {v.resolved ? (
                              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                <span>Done</span>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => remediateGovernanceViolation(row.controlId, v.id)}
                                className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                              >
                                {v.deletableInTarget === false ? 'Exception' : 'Remediate'}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <PaginationBar
              page={wbPagination.page}
              totalPages={wbPagination.totalPages}
              pageSize={wbPagination.pageSize}
              totalItems={wbPagination.totalItems}
              startIndex={wbPagination.startIndex}
              endIndex={wbPagination.endIndex}
              onPageChange={wbPagination.setPage}
              onPageSizeChange={wbPagination.setPageSize}
              itemLabel="violations"
            />
          </div>

          <BulkActionBar
            selectedCount={wbPagination.selectedCount}
            allFilteredSelected={wbPagination.allFilteredSelected}
            totalPages={wbPagination.totalPages}
            itemLabel="governance violations"
            onClearSelection={wbPagination.clearSelection}
          >
            <button
              type="button"
              onClick={() => openBulkModalFor('remediate', wbPagination.getSelectedItems())}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Bulk Remediate</span>
            </button>
            <button
              type="button"
              onClick={() => openBulkModalFor('exception', wbPagination.getSelectedItems())}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Approve Exception</span>
            </button>
            <button
              type="button"
              onClick={() => openBulkModalFor('assign-steward', wbPagination.getSelectedItems())}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
            >
              <UserCog className="h-3.5 w-3.5" />
              <span>Assign Steward</span>
            </button>
          </BulkActionBar>
        </Tabs.Content>

        {/* ===================== TAB 2: CONTROLS POSTURE CARDS ===================== */}
        <Tabs.Content value="controls" className="space-y-4 focus:outline-none">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Violation', 'Compliant'] as StatusFilter[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={cn(
                    'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                    statusFilter === st
                      ? 'border-[#0EA5E9] bg-sky-50 font-semibold text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {st === 'All' ? 'All Controls' : st === 'Violation' ? 'Violations' : 'Compliant'}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                ['All', 'Both Active', 'Preventative Active', 'Detective Only'] as EnforcementFilter[]
              ).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setEnforcementFilter(mode)}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
                    enforcementFilter === mode
                      ? 'border-[#0F172A] bg-[#0F172A] font-semibold text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {mode === 'All' ? 'All Enforcement Levels' : mode}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {filteredControls.map((ctrl) => {
              const openViolations = openViolationsFor(ctrl);
              const hasViolation = openViolations.length > 0;

              return (
                <div
                  key={ctrl.id}
                  className={cn(
                    'flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-all',
                    hasViolation
                      ? 'border-rose-200/80 hover:border-rose-300'
                      : 'border-slate-200 hover:border-sky-200'
                  )}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                            {ctrl.code}
                          </span>
                          <span className="rounded-full border border-slate-200 bg-[#F8FAFC] px-2 py-0.5 font-mono text-[10px] font-medium text-slate-600">
                            {ctrl.domain}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                              ctrl.severity === 'Critical'
                                ? 'bg-rose-50 text-rose-600'
                                : ctrl.severity === 'High'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-slate-100 text-slate-600'
                            )}
                          >
                            {ctrl.severity}
                          </span>
                        </div>
                        <h2 className="mt-1.5 font-heading text-base font-bold text-[#0F172A]">
                          {ctrl.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-slate-600">{ctrl.description}</p>
                      </div>

                      {hasViolation ? (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 font-mono text-[11px] font-bold text-rose-700 ring-1 ring-rose-200 tabular-nums">
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>Violation ({openViolations.length.toLocaleString()})</span>
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Compliant</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors',
                          ctrl.preventativeEnabled
                            ? 'border-sky-200/80 bg-sky-50/40'
                            : 'border-slate-200/70 bg-[#F8FAFC]'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#0F172A] uppercase">
                            <ShieldCheck
                              className={cn(
                                'h-3.5 w-3.5',
                                ctrl.preventativeEnabled ? 'text-[#0EA5E9]' : 'text-slate-400'
                              )}
                            />
                            <span>1. Preventative</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Blocks violating writes
                          </div>
                        </div>
                        <Switch.Root
                          checked={ctrl.preventativeEnabled}
                          onCheckedChange={() =>
                            toggleGovernanceControlEnforcement(ctrl.id, 'preventative')
                          }
                          aria-label={`Toggle Preventative enforcement for ${ctrl.name}`}
                          className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                        >
                          <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                        </Switch.Root>
                      </div>

                      <div
                        className={cn(
                          'flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors',
                          ctrl.detectiveEnabled
                            ? 'border-indigo-200/80 bg-indigo-50/40'
                            : 'border-slate-200/70 bg-[#F8FAFC]'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#0F172A] uppercase">
                            <Radar
                              className={cn(
                                'h-3.5 w-3.5',
                                ctrl.detectiveEnabled ? 'text-indigo-600' : 'text-slate-400'
                              )}
                            />
                            <span>2. Detective</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Scans &amp; flags existing data
                          </div>
                        </div>
                        <Switch.Root
                          checked={ctrl.detectiveEnabled}
                          onCheckedChange={() =>
                            toggleGovernanceControlEnforcement(ctrl.id, 'detective')
                          }
                          aria-label={`Toggle Detective enforcement for ${ctrl.name}`}
                          className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-indigo-600"
                        >
                          <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                        </Switch.Root>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3.5 text-xs">
                    <span className="font-mono text-[10px] text-slate-400">
                      {ctrl.totalEvaluated.toLocaleString()} {ctrl.evaluatedUnit} · Scanned{' '}
                      {ctrl.lastScanAt}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {ctrl.id === 'ga-empty-entitlements' && (
                        <button
                          type="button"
                          onClick={() => openReportingTab('empty-entitlements')}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                        >
                          <BarChart3 className="h-3 w-3 text-[#0EA5E9]" />
                          <span>Empty Report</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => runPreventativeGateTest(ctrl)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                      >
                        <FlaskConical className="h-3 w-3 text-[#0EA5E9]" />
                        <span>Test Gate</span>
                      </button>

                      {hasViolation && (
                        <button
                          type="button"
                          onClick={() => {
                            setWbControlFilter(ctrl.id);
                            setWbTriage('open');
                            setWorkspaceTab('workbench');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#0284C7] hover:bg-sky-100"
                        >
                          <Table2 className="h-3 w-3" />
                          <span>Bulk Queue</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setDrawerStatusFilter('Open');
                          setDrawerSearch('');
                          setInspectControlId(ctrl.id);
                        }}
                        className={cn(
                          'inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition-colors',
                          hasViolation
                            ? 'bg-rose-600 text-white hover:bg-rose-700'
                            : 'border border-slate-200 bg-[#F8FAFC] text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]'
                        )}
                      >
                        <span>{hasViolation ? 'Inspect Drawer' : 'Inspect'}</span>
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Tabs.Content>
      </Tabs.Root>

      {/* ===================== PAGINATED CONTROL INSPECTOR DRAWER ===================== */}
      <Dialog.Root
        open={Boolean(inspectedControl)}
        onOpenChange={(open) => {
          if (!open) setInspectControlId(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl focus:outline-none">
            {inspectedControl && (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                      <span>{inspectedControl.code}</span>
                      <span>·</span>
                      <span>{inspectedControl.domain}</span>
                      <span>·</span>
                      <span>{inspectedControl.severity} Severity</span>
                    </div>
                    <Dialog.Title className="mt-1 font-display text-xl font-bold text-[#0F172A]">
                      {inspectedControl.name}
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 text-xs text-slate-500">
                      {inspectedControl.description}
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close governance control inspector"
                      className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4 text-xs">
                  {/* Enforcement Switches */}
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="font-mono text-[10px] font-bold text-[#0F172A] uppercase">
                          Preventative
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {inspectedControl.preventativeEnabled ? 'Blocking writes' : 'Disabled'}
                        </div>
                      </div>
                      <Switch.Root
                        checked={inspectedControl.preventativeEnabled}
                        onCheckedChange={() =>
                          toggleGovernanceControlEnforcement(inspectedControl.id, 'preventative')
                        }
                        className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                      >
                        <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                      </Switch.Root>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-l border-slate-200 pl-3">
                      <div>
                        <div className="font-mono text-[10px] font-bold text-[#0F172A] uppercase">
                          Detective
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {inspectedControl.detectiveEnabled ? 'Scanning continuously' : 'Paused'}
                        </div>
                      </div>
                      <Switch.Root
                        checked={inspectedControl.detectiveEnabled}
                        onCheckedChange={() =>
                          toggleGovernanceControlEnforcement(inspectedControl.id, 'detective')
                        }
                        className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-indigo-600"
                      >
                        <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                      </Switch.Root>
                    </div>
                  </div>

                  {/* Empty Entitlements Deletion Mode */}
                  {inspectedControl.id === 'ga-empty-entitlements' && (
                    <div className="rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                          Target-System Deletion Remediation Mode
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setInspectControlId(null);
                            openReportingTab('empty-entitlements');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0284C7] hover:bg-sky-50"
                        >
                          <BarChart3 className="h-3 w-3" />
                          <span>Full Report</span>
                        </button>
                      </div>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setDeletionExecutionMode('immediate')}
                          className={cn(
                            'cursor-pointer rounded-lg border px-3 py-2 text-left text-[11px] font-semibold',
                            deletionExecutionMode === 'immediate'
                              ? 'border-rose-300 bg-rose-50 text-rose-800'
                              : 'border-slate-200 bg-white text-slate-600'
                          )}
                        >
                          Execute Target Delete Now
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletionExecutionMode('simulation')}
                          className={cn(
                            'cursor-pointer rounded-lg border px-3 py-2 text-left text-[11px] font-semibold',
                            deletionExecutionMode === 'simulation'
                              ? 'border-[#0EA5E9] bg-sky-100/70 text-[#0284C7]'
                              : 'border-slate-200 bg-white text-slate-600'
                          )}
                        >
                          Queue in Simulation Mode
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Drawer Findings Header + Search + Status Filter */}
                  {!inspectedControl.detectiveEnabled ? (
                    <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
                      <ShieldOff className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        Detective scanning is paused for this control. Enable{' '}
                        <strong>Detective</strong> above to scan violations.
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold tracking-wider text-slate-500 uppercase">
                          Detective Findings ({openViolationsFor(inspectedControl).length.toLocaleString()}{' '}
                          Open / {inspectedControl.violations.length.toLocaleString()} Total)
                        </span>
                        {openViolationsFor(inspectedControl).length > 0 && (
                          <div className="flex items-center gap-1.5">
                            {inspectedControl.id === 'ga-empty-entitlements' &&
                            openViolationsFor(inspectedControl).some(
                              (v) => v.emptyEntitlementId && v.deletableInTarget
                            ) ? (
                              <button
                                type="button"
                                onClick={() =>
                                  bulkDeleteEmptyEntitlements(
                                    openViolationsFor(inspectedControl)
                                      .filter((v) => v.emptyEntitlementId && v.deletableInTarget)
                                      .map((v) => v.emptyEntitlementId as string),
                                    deletionExecutionMode
                                  )
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>Delete Seeded Empty</span>
                              </button>
                            ) : null}
                            <button
                              type="button"
                              onClick={() => remediateAllControlViolations(inspectedControl.id)}
                              className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                            >
                              <Sparkles className="h-3 w-3" />
                              <span>
                                Remediate All ({openViolationsFor(inspectedControl).length.toLocaleString()})
                              </span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* In-Drawer Filter & Multi-Select Bar */}
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative flex-1 min-w-[180px]">
                          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                          <input
                            type="text"
                            value={drawerSearch}
                            onChange={(e) => setDrawerSearch(e.target.value)}
                            placeholder="Search findings in this control..."
                            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                          />
                        </div>
                        {(['Open', 'Resolved', 'All'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setDrawerStatusFilter(st)}
                            className={cn(
                              'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold',
                              drawerStatusFilter === st
                                ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                                : 'border-slate-200 bg-white text-slate-600'
                            )}
                          >
                            {st}
                          </button>
                        ))}
                      </div>

                      {/* Drawer Multi-Select Controls */}
                      {drawerViolations.length > 0 && (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFC] px-3.5 py-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={drawerPagination.isPageAllSelected}
                                ref={(el) => {
                                  if (el) el.indeterminate = drawerPagination.isPageSomeSelected;
                                }}
                                onChange={drawerPagination.toggleCurrentPage}
                                className="h-3.5 w-3.5 accent-[#0EA5E9]"
                              />
                              <span>
                                Select page ({drawerPagination.pageItems.length})
                              </span>
                            </label>

                            {drawerPagination.selectedCount > 0 ? (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-[10px] font-bold text-[#0284C7]">
                                  {drawerPagination.selectedCount.toLocaleString()} selected
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openBulkModalFor(
                                      'remediate',
                                      drawerPagination.getSelectedItems()
                                    )
                                  }
                                  className="cursor-pointer rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                                >
                                  Bulk Remediate
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    openBulkModalFor(
                                      'exception',
                                      drawerPagination.getSelectedItems()
                                    )
                                  }
                                  className="cursor-pointer rounded-lg bg-indigo-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-indigo-700"
                                >
                                  Bulk Exception
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={drawerPagination.selectAllFiltered}
                                className="cursor-pointer font-mono text-[10px] font-semibold text-[#0284C7] hover:underline"
                              >
                                Select all {drawerViolations.length.toLocaleString()} matching
                              </button>
                            )}
                          </div>

                          <SelectAllAcrossPagesBanner
                            pageSelectedCount={drawerPagination.pageItems.length}
                            totalFilteredSelectable={drawerViolations.length}
                            totalPages={drawerPagination.totalPages}
                            selectedCount={drawerPagination.selectedCount}
                            allFilteredSelected={drawerPagination.allFilteredSelected}
                            isPageAllSelected={drawerPagination.isPageAllSelected}
                            onSelectAllFiltered={drawerPagination.selectAllFiltered}
                            onClearSelection={drawerPagination.clearSelection}
                            itemLabel="findings"
                          />

                          <div className="divide-y divide-slate-100">
                            {drawerPagination.pageItems.map((row) => {
                              const v = row.violation;
                              const checked = drawerPagination.isSelected(row.compositeId);
                              return (
                                <div
                                  key={v.id}
                                  className={cn(
                                    'flex items-start justify-between gap-3 p-3.5 transition-colors',
                                    checked
                                      ? 'bg-sky-50/60'
                                      : v.resolved
                                        ? 'bg-emerald-50/30'
                                        : 'bg-white'
                                  )}
                                >
                                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => drawerPagination.toggleOne(row.compositeId)}
                                      className="mt-1 h-3.5 w-3.5 shrink-0 cursor-pointer accent-[#0EA5E9]"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-600 uppercase">
                                          {v.objectType}
                                        </span>
                                        {v.targetSystem && (
                                          <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#0284C7]">
                                            {v.targetSystem}
                                          </span>
                                        )}
                                        <span className="font-heading text-xs font-bold text-[#0F172A]">
                                          {v.objectName}
                                        </span>
                                      </div>
                                      <p className="mt-1 text-[11px] text-slate-600">{v.detail}</p>
                                      <div className="mt-1 font-mono text-[10px] text-slate-400">
                                        {v.detectedAt} · Fix:{' '}
                                        <span className="text-slate-700">{v.suggestedFix}</span>
                                      </div>
                                      {v.remediationOutcome && (
                                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-emerald-800">
                                          <span>{v.remediationOutcome}</span>
                                          {v.deletionJobCode && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                setInspectControlId(null);
                                                setActiveSection('provisioning-engine');
                                              }}
                                              className="inline-flex cursor-pointer items-center gap-1 rounded border border-sky-200 bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]"
                                            >
                                              <span>{v.deletionJobCode}</span>
                                              <ArrowUpRight className="h-3 w-3" />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>

                                  {v.resolved ? (
                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                                      <CheckCircle2 className="h-3 w-3" />
                                      <span>{v.resolutionType ?? 'Resolved'}</span>
                                    </span>
                                  ) : v.emptyEntitlementId ? (
                                    <div className="flex shrink-0 flex-col items-end gap-1">
                                      {v.deletableInTarget ? (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            triggerEmptyEntitlementDeletion(
                                              v.emptyEntitlementId!,
                                              deletionExecutionMode
                                            )
                                          }
                                          className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-rose-700"
                                        >
                                          Delete
                                        </button>
                                      ) : null}
                                      <button
                                        type="button"
                                        onClick={() =>
                                          approveEmptyEntitlementException(v.emptyEntitlementId!)
                                        }
                                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-indigo-300 hover:text-indigo-700"
                                      >
                                        Exception
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        remediateGovernanceViolation(inspectedControl.id, v.id)
                                      }
                                      className="shrink-0 cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-rose-700"
                                    >
                                      Remediate
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          <PaginationBar
                            compact
                            page={drawerPagination.page}
                            totalPages={drawerPagination.totalPages}
                            pageSize={drawerPagination.pageSize}
                            totalItems={drawerPagination.totalItems}
                            startIndex={drawerPagination.startIndex}
                            endIndex={drawerPagination.endIndex}
                            onPageChange={drawerPagination.setPage}
                            onPageSizeChange={drawerPagination.setPageSize}
                            itemLabel="findings"
                          />
                        </div>
                      )}

                      {drawerViolations.length === 0 && (
                        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/50 p-8 text-center">
                          <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                          <div className="font-heading text-sm font-bold text-[#0F172A]">
                            Zero Matching Findings
                          </div>
                          <p className="text-xs text-slate-600">
                            No {drawerStatusFilter.toLowerCase()} violations under{' '}
                            {inspectedControl.code}.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Bulk Confirmation Dialog */}
      <BulkConfirmDialog
        open={Boolean(bulkModal)}
        onOpenChange={(open) => {
          if (!open) setBulkModal(null);
        }}
        title={
          bulkModal?.action === 'remediate'
            ? 'Bulk Remediate Governance Assurance Violations'
            : bulkModal?.action === 'exception'
              ? 'Approve Bulk Governance Exceptions'
              : 'Bulk Assign Remediation Steward'
        }
        subtitle="Processes all selected violations in one audited batch transaction."
        actionLabel={
          bulkModal?.action === 'remediate'
            ? 'Execute Remediation'
            : bulkModal?.action === 'exception'
              ? `Approve ${bulkExceptionDays}d Exception`
              : `Assign to ${bulkSteward}`
        }
        actionTone={
          bulkModal?.action === 'remediate'
            ? 'emerald'
            : bulkModal?.action === 'exception'
              ? 'indigo'
              : 'sky'
        }
        affectedCount={bulkModal?.targets.length ?? 0}
        impactBadges={
          bulkModal
            ? [
                {
                  label: `${bulkModal.targets.filter((t) => t.severity === 'Critical').length.toLocaleString()} Critical`,
                  tone: 'rose',
                },
                {
                  label: `${bulkModal.targets.filter((t) => t.severity === 'High').length.toLocaleString()} High`,
                  tone: 'amber',
                },
                {
                  label: `${new Set(bulkModal.targets.map((t) => t.controlCode)).size} Control(s)`,
                  tone: 'sky',
                },
              ]
            : undefined
        }
        extraFields={
          bulkModal?.action === 'remediate' && hasEmptyInModal ? (
            <div className="space-y-1.5 text-xs">
              <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                Target Deletion Execution Mode (for Empty Entitlements)
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setBulkExecMode('immediate')}
                  className={cn(
                    'cursor-pointer rounded-xl border px-3 py-2 text-left text-[11px] font-semibold',
                    bulkExecMode === 'immediate'
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  Execute Target Delete Now
                </button>
                <button
                  type="button"
                  onClick={() => setBulkExecMode('simulation')}
                  className={cn(
                    'cursor-pointer rounded-xl border px-3 py-2 text-left text-[11px] font-semibold',
                    bulkExecMode === 'simulation'
                      ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600'
                  )}
                >
                  Queue in Simulation Mode
                </button>
              </div>
            </div>
          ) : bulkModal?.action === 'exception' ? (
            <div className="space-y-1.5 text-xs">
              <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
                Exception Expiration Window *
              </div>
              <div className="flex flex-wrap gap-2">
                {[30, 60, 90, 180].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setBulkExceptionDays(d)}
                    className={cn(
                      'cursor-pointer rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold',
                      bulkExceptionDays === d
                        ? 'border-indigo-400 bg-indigo-50 text-indigo-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    )}
                  >
                    {d} Days
                  </button>
                ))}
              </div>
            </div>
          ) : bulkModal?.action === 'assign-steward' ? (
            <div className="space-y-1.5 text-xs">
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Accountable Steward / Owner *
              </label>
              <select
                value={bulkSteward}
                onChange={(e) => setBulkSteward(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {STEWARDS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          ) : undefined
        }
        reasonPresets={[
          'Automated detective hygiene remediation approved by IAM Governance.',
          'Protected break-glass / DR container — approved retention exception.',
          'Delegated to domain steward for Q4 remediation sprint.',
          'Zero-member legacy group cleanup approved by Application Owner.',
        ]}
        reason={bulkReason}
        onReasonChange={setBulkReason}
        onConfirm={confirmBulkModal}
      />

      {/* Radix Modal: Create Configurable Governance Control */}
      <Dialog.Root open={builderOpen} onOpenChange={setBuilderOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl focus:outline-none">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                    Governance Assurance
                  </div>
                  <Dialog.Title className="font-display text-lg font-extrabold text-[#0F172A]">
                    New Governance Control
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-slate-500">
                    Define a custom assurance rule and select Preventative and/or Detective
                    enforcement.
                  </Dialog.Description>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    aria-label="Close control builder"
                    className="cursor-pointer rounded-lg border border-slate-200 p-1 text-slate-400 hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </Dialog.Close>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Control Name *
                  </label>
                  <input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="e.g. Contractor End Date Mandatory"
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                    Governance Requirement *
                  </label>
                  <input
                    type="text"
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    placeholder="e.g. Every external contractor must have a fixed HR end date ≤ 90 days."
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Domain
                    </label>
                    <select
                      value={draftDomain}
                      onChange={(e) =>
                        setDraftDomain(e.target.value as GovernanceControlDomain)
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                    >
                      {DOMAINS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Severity
                    </label>
                    <select
                      value={draftSeverity}
                      onChange={(e) =>
                        setDraftSeverity(e.target.value as 'Critical' | 'High' | 'Medium')
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
                    >
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#0F172A]">1. Preventative Control</div>
                      <div className="text-[11px] text-slate-500">
                        Stop users from creating or modifying violating records
                      </div>
                    </div>
                    <Switch.Root
                      checked={draftPrev}
                      onCheckedChange={setDraftPrev}
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                    <div>
                      <div className="font-semibold text-[#0F172A]">2. Detective Control</div>
                      <div className="text-[11px] text-slate-500">
                        Continuously scan existing data &amp; flag violations
                      </div>
                    </div>
                    <Switch.Root
                      checked={draftDet}
                      onCheckedChange={setDraftDet}
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-indigo-600"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="cursor-pointer rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="button"
                  onClick={handleSaveNewControl}
                  disabled={!draftName.trim() || !draftDescription.trim()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0284C7] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Create Control</span>
                </button>
              </div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
