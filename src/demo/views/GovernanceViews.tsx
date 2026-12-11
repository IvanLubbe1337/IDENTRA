import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Filter,
  GitBranch,
  KeyRound,
  Layers,
  LayoutGrid,
  LayoutList,
  MapPin,
  RotateCcw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Table2,
  UserCheck,
  UserCog,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DemoReviewItem,
  ReviewAccessType,
  ReviewWorkflowType,
} from '@/data/demoSampleData';
import {
  computeGovernanceCompliancePct,
  DATASET_SCALE_PRESETS,
  type DatasetScaleMode,
  type DemoPolicyViolation,
  type PolicyViolationStatus,
} from '@/data/bulkScaleData';
import { Dialog, Switch } from '@/components/ui/Primitives';
import {
  BulkActionBar,
  BulkConfirmDialog,
  PaginationBar,
  SelectAllAcrossPagesBanner,
  usePaginatedSelection,
} from '@/components/ui/BulkTablePrimitives';
import { PersonInspectorDrawer } from '@/demo/views/PersonInspectorDrawer';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

const REVIEW_TYPES: ReviewAccessType[] = [
  'AD Security Group',
  'Entra ID License',
  'Business Role',
  'AI Agent Grant',
];

const WORKFLOW_TYPES: ReviewWorkflowType[] = [
  'Manager Approval',
  'Entitlement Owner Approval',
  'Application Owner Approval',
  'Dual-Stage (Manager → App Owner)',
  'SOX Control Owner Approval',
  'Data Owner & SecOps Approval',
];

const REASSIGN_REVIEWERS = [
  'Claire Vance',
  'David Chen',
  'Alex Carter',
  'Priya Nair',
  'Marcus Bell',
  'Hannah Lindqvist',
  'Sarah Jenkins',
  'Ivan Lubbe',
];

const COMPENSATING_CONTROLS = [
  'Quarterly SOX Dual-Signature Transaction Audit',
  'Automated SIEM High-Privilege Session Recording',
  'Read-Only Reconciliation Oversight by Treasury Director',
  'Temporary Break-Glass Monitoring with Daily Log Review',
];

type ReviewViewMode = 'table' | 'grouped' | 'cards';
type ReviewGroupBy = 'identity' | 'entitlement' | 'reviewer';
type ReviewTriagePreset =
  | 'pending'
  | 'high-risk-pending'
  | 'ai-revoke'
  | 'safe-batch'
  | 'certified'
  | 'all';
type ReviewSortBy = 'pending-first' | 'risk-desc' | 'identity-asc' | 'app-asc' | 'newest';

type ReviewBulkActionKind =
  | 'Approved'
  | 'Revoked'
  | 'AI-Recommended'
  | 'Reassign'
  | 'Pending';

function workflowBadgeTone(wf: ReviewWorkflowType): string {
  switch (wf) {
    case 'Manager Approval':
      return 'border-sky-200 bg-sky-50 text-[#0284C7]';
    case 'Entitlement Owner Approval':
      return 'border-indigo-200 bg-indigo-50 text-indigo-700';
    case 'Application Owner Approval':
      return 'border-teal-200 bg-teal-50 text-teal-700';
    case 'Dual-Stage (Manager → App Owner)':
      return 'border-violet-200 bg-violet-50 text-violet-700';
    case 'SOX Control Owner Approval':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    case 'Data Owner & SecOps Approval':
      return 'border-rose-200 bg-rose-50 text-rose-700';
  }
}

function riskWeight(risk: DemoReviewItem['risk']): number {
  return risk === 'High' ? 3 : risk === 'Medium' ? 2 : 1;
}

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

/* ========================================================================== */
/* 1. ACCESS REVIEWS & ATTESTATION (ENTERPRISE SCALE + BULK + PAGING)         */
/* ========================================================================== */

export function AccessReviewsView() {
  const reviews = useDemoStore((s) => s.reviews);
  const people = useDemoStore((s) => s.people);
  const nonHumans = useDemoStore((s) => s.nonHumans);
  const roles = useDemoStore((s) => s.roles);
  const datasetScale = useDemoStore((s) => s.datasetScale);
  const setDatasetScale = useDemoStore((s) => s.setDatasetScale);
  const globalSearch = useDemoStore((s) => s.searchQuery);
  const decideReviewItem = useDemoStore((s) => s.decideReviewItem);
  const autoCompleteReviews = useDemoStore((s) => s.autoCompleteReviews);
  const bulkDecideReviews = useDemoStore((s) => s.bulkDecideReviews);
  const bulkReassignReviews = useDemoStore((s) => s.bulkReassignReviews);
  const remediateNonHumanDrift = useDemoStore((s) => s.remediateNonHumanDrift);

  // View mode, triage preset, filters & sorting
  const [viewMode, setViewMode] = useState<ReviewViewMode>('table');
  const [groupBy, setGroupBy] = useState<ReviewGroupBy>('identity');
  const [triagePreset, setTriagePreset] = useState<ReviewTriagePreset>('pending');
  const [localSearch, setLocalSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'All' | ReviewAccessType>('All');
  const [workflowFilter, setWorkflowFilter] = useState<'All' | ReviewWorkflowType>('All');
  const [riskFilter, setRiskFilter] = useState<'All' | 'High' | 'Medium' | 'Low'>('All');
  const [aiFilter, setAiFilter] = useState<'All' | 'Approve' | 'Revoke'>('All');
  const [appFilter, setAppFilter] = useState<string>('All');
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [reviewerFilter, setReviewerFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<ReviewSortBy>('pending-first');

  // Group pagination
  const [groupPage, setGroupPage] = useState(1);
  const [groupPageSize, setGroupPageSize] = useState(15);

  // Bulk confirmation modal state
  const [bulkActionModal, setBulkActionModal] = useState<{
    kind: ReviewBulkActionKind;
    overrideIds?: string[];
    scopeLabel?: string;
  } | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [skipHighRisk, setSkipHighRisk] = useState(true);
  const [reassignTarget, setReassignTarget] = useState(REASSIGN_REVIEWERS[0]);

  // Interactive Detail Drawers
  const [inspectPersonId, setInspectPersonId] = useState<string | null>(null);
  const [inspectFallbackIdentityId, setInspectFallbackIdentityId] = useState<string | null>(null);
  const [inspectEntitlementReviewId, setInspectEntitlementReviewId] = useState<string | null>(null);

  // Single O(N) summary pass for KPIs & dynamic filter lists
  const stats = useMemo(() => {
    let approved = 0;
    let revoked = 0;
    let pending = 0;
    let highRiskPending = 0;
    let aiRevokePending = 0;
    let safeBatchPending = 0;
    const apps = new Set<string>();
    const depts = new Set<string>();
    const reviewers = new Set<string>();

    for (const r of reviews) {
      apps.add(r.application);
      depts.add(r.department);
      reviewers.add(r.reviewer);
      if (r.decision === 'Approved') {
        approved++;
      } else if (r.decision === 'Revoked') {
        revoked++;
      } else {
        pending++;
        if (r.risk === 'High') highRiskPending++;
        if (r.aiRecommendation === 'Revoke') aiRevokePending++;
        if (r.risk === 'Low' && r.aiRecommendation === 'Approve') safeBatchPending++;
      }
    }

    const total = reviews.length;
    const completed = approved + revoked;
    const pct = Math.round((completed / Math.max(1, total)) * 100);
    const approvedPct = (approved / Math.max(1, total)) * 100;
    const revokedPct = (revoked / Math.max(1, total)) * 100;

    return {
      total,
      completed,
      approved,
      revoked,
      pending,
      highRiskPending,
      aiRevokePending,
      safeBatchPending,
      pct,
      approvedPct,
      revokedPct,
      apps: Array.from(apps).sort(),
      depts: Array.from(depts).sort(),
      reviewers: Array.from(reviewers).sort(),
    };
  }, [reviews]);

  const combinedNeedle = `${globalSearch} ${localSearch}`.trim().toLowerCase();

  const filteredReviews = useMemo(() => {
    const out = reviews.filter((item) => {
      if (triagePreset === 'pending' && item.decision !== 'Pending') return false;
      if (
        triagePreset === 'high-risk-pending' &&
        (item.decision !== 'Pending' || item.risk !== 'High')
      ) {
        return false;
      }
      if (
        triagePreset === 'ai-revoke' &&
        (item.decision !== 'Pending' || item.aiRecommendation !== 'Revoke')
      ) {
        return false;
      }
      if (
        triagePreset === 'safe-batch' &&
        (item.decision !== 'Pending' ||
          item.risk !== 'Low' ||
          item.aiRecommendation !== 'Approve')
      ) {
        return false;
      }
      if (triagePreset === 'certified' && item.decision === 'Pending') return false;

      if (typeFilter !== 'All' && item.accessType !== typeFilter) return false;
      if (workflowFilter !== 'All' && item.workflowType !== workflowFilter) return false;
      if (riskFilter !== 'All' && item.risk !== riskFilter) return false;
      if (aiFilter !== 'All' && item.aiRecommendation !== aiFilter) return false;
      if (appFilter !== 'All' && item.application !== appFilter) return false;
      if (deptFilter !== 'All' && item.department !== deptFilter) return false;
      if (reviewerFilter !== 'All' && item.reviewer !== reviewerFilter) return false;

      if (combinedNeedle) {
        const hay =
          `${item.identity} ${item.roleOrEntitlement} ${item.technicalId} ${item.application} ${item.department} ${item.reviewer} ${item.parentBusinessRole} ${item.workflowType} ${item.workflowCode}`.toLowerCase();
        if (!hay.includes(combinedNeedle)) return false;
      }
      return true;
    });

    const sorted = [...out];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'pending-first': {
          const ap = a.decision === 'Pending' ? 0 : 1;
          const bp = b.decision === 'Pending' ? 0 : 1;
          if (ap !== bp) return ap - bp;
          return riskWeight(b.risk) - riskWeight(a.risk);
        }
        case 'risk-desc':
          return riskWeight(b.risk) - riskWeight(a.risk);
        case 'identity-asc':
          return a.identity.localeCompare(b.identity);
        case 'app-asc':
          return a.application.localeCompare(b.application);
        case 'newest':
          return b.triggeredAt.localeCompare(a.triggeredAt);
      }
    });
    return sorted;
  }, [
    reviews,
    triagePreset,
    typeFilter,
    workflowFilter,
    riskFilter,
    aiFilter,
    appFilter,
    deptFilter,
    reviewerFilter,
    combinedNeedle,
    sortBy,
  ]);

  const filterResetKey = `${triagePreset}|${typeFilter}|${workflowFilter}|${riskFilter}|${aiFilter}|${appFilter}|${deptFilter}|${reviewerFilter}|${combinedNeedle}|${sortBy}|${datasetScale}`;

  const pagination = usePaginatedSelection(filteredReviews, (r) => r.id, {
    initialPageSize: 25,
    resetKey: filterResetKey,
  });

  // Grouped View Aggregation (by Identity, Entitlement, or Reviewer)
  const groupedEntries = useMemo(() => {
    if (viewMode !== 'grouped') return [];
    const map = new Map<
      string,
      {
        key: string;
        title: string;
        subtitle: string;
        items: DemoReviewItem[];
        pendingCount: number;
        highRiskCount: number;
        aiRevokeCount: number;
        approvedCount: number;
        revokedCount: number;
      }
    >();

    for (const r of filteredReviews) {
      const key =
        groupBy === 'identity'
          ? r.identity
          : groupBy === 'entitlement'
            ? `${r.application}::${r.roleOrEntitlement}`
            : r.reviewer;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          key,
          title:
            groupBy === 'identity'
              ? r.identity
              : groupBy === 'entitlement'
                ? r.roleOrEntitlement
                : r.reviewer,
          subtitle:
            groupBy === 'identity'
              ? `${r.identityTitle} · ${r.department}`
              : groupBy === 'entitlement'
                ? `${r.application} · ${r.accessType} · Owner: ${r.entitlementDetails.owner}`
                : `Assigned Certifier · ${r.workflowType}`,
          items: [r],
          pendingCount: r.decision === 'Pending' ? 1 : 0,
          highRiskCount: r.risk === 'High' && r.decision === 'Pending' ? 1 : 0,
          aiRevokeCount: r.aiRecommendation === 'Revoke' && r.decision === 'Pending' ? 1 : 0,
          approvedCount: r.decision === 'Approved' ? 1 : 0,
          revokedCount: r.decision === 'Revoked' ? 1 : 0,
        });
      } else {
        existing.items.push(r);
        if (r.decision === 'Pending') {
          existing.pendingCount++;
          if (r.risk === 'High') existing.highRiskCount++;
          if (r.aiRecommendation === 'Revoke') existing.aiRevokeCount++;
        } else if (r.decision === 'Approved') {
          existing.approvedCount++;
        } else {
          existing.revokedCount++;
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => b.highRiskCount - a.highRiskCount || b.pendingCount - a.pendingCount
    );
  }, [filteredReviews, viewMode, groupBy]);

  const groupTotalPages = Math.max(1, Math.ceil(groupedEntries.length / groupPageSize));
  const safeGroupPage = Math.min(groupPage, groupTotalPages);
  const groupStart = groupedEntries.length === 0 ? 0 : (safeGroupPage - 1) * groupPageSize;
  const groupEnd = Math.min(groupedEntries.length, groupStart + groupPageSize);
  const visibleGroups = groupedEntries.slice(groupStart, groupEnd);

  const hasFacetFilters =
    typeFilter !== 'All' ||
    workflowFilter !== 'All' ||
    riskFilter !== 'All' ||
    aiFilter !== 'All' ||
    appFilter !== 'All' ||
    deptFilter !== 'All' ||
    reviewerFilter !== 'All' ||
    localSearch.trim() !== '';

  const clearFacetFilters = () => {
    setTypeFilter('All');
    setWorkflowFilter('All');
    setRiskFilter('All');
    setAiFilter('All');
    setAppFilter('All');
    setDeptFilter('All');
    setReviewerFilter('All');
    setLocalSearch('');
  };

  // Compute modal impact preview
  const modalTargets = useMemo(() => {
    if (!bulkActionModal) return [];
    if (bulkActionModal.overrideIds) {
      const setIds = new Set(bulkActionModal.overrideIds);
      return reviews.filter((r) => setIds.has(r.id));
    }
    return pagination.getSelectedItems();
  }, [bulkActionModal, reviews, pagination]);

  const modalBreakdown = useMemo(() => {
    let high = 0;
    let med = 0;
    let low = 0;
    let aiApprove = 0;
    let aiRevoke = 0;
    let pending = 0;
    for (const r of modalTargets) {
      if (r.risk === 'High') high++;
      else if (r.risk === 'Medium') med++;
      else low++;
      if (r.aiRecommendation === 'Approve') aiApprove++;
      else aiRevoke++;
      if (r.decision === 'Pending') pending++;
    }
    return { high, med, low, aiApprove, aiRevoke, pending };
  }, [modalTargets]);

  const openBulkModal = (
    kind: ReviewBulkActionKind,
    overrideIds?: string[],
    scopeLabel?: string
  ) => {
    const defaultReasons: Record<ReviewBulkActionKind, string> = {
      Approved: 'Verified active business need aligned with department & HR role.',
      Revoked: 'Zero recent usage / least-privilege remediation during Q4 certification.',
      'AI-Recommended':
        'Applied Process++ risk & peer-similarity recommendations across campaign batch.',
      Reassign: 'Rebalanced certification queue to accountable delegate / stand-in.',
      Pending: 'Reopened certification items for secondary audit verification.',
    };
    setBulkReason(defaultReasons[kind]);
    setSkipHighRisk(kind === 'Approved');
    setBulkActionModal({ kind, overrideIds, scopeLabel });
  };

  const executeBulkModal = () => {
    if (!bulkActionModal) return;
    const ids = modalTargets.map((r) => r.id);
    if (bulkActionModal.kind === 'Reassign') {
      bulkReassignReviews({
        reviewIds: ids,
        newReviewer: reassignTarget,
        reason: bulkReason,
      });
    } else {
      bulkDecideReviews({
        reviewIds: ids,
        decision: bulkActionModal.kind,
        reason: bulkReason,
        skipHighRisk: bulkActionModal.kind === 'Approved' ? skipHighRisk : false,
      });
    }
    setBulkActionModal(null);
    pagination.clearSelection();
  };

  const inspectedPerson = inspectPersonId
    ? (people.find((p) => p.id === inspectPersonId) ?? null)
    : null;

  const inspectedFallbackReview: DemoReviewItem | null = inspectFallbackIdentityId
    ? (reviews.find((r) => r.id === inspectFallbackIdentityId) ?? null)
    : null;

  const inspectedFallbackNonHuman = inspectedFallbackReview?.nonHumanId
    ? (nonHumans.find((n) => n.id === inspectedFallbackReview.nonHumanId) ?? null)
    : null;

  const inspectedEntitlementReview: DemoReviewItem | null = inspectEntitlementReviewId
    ? (reviews.find((r) => r.id === inspectEntitlementReviewId) ?? null)
    : null;

  const linkedRole = inspectedEntitlementReview?.roleId
    ? (roles.find((r) => r.id === inspectedEntitlementReview.roleId) ?? null)
    : null;

  const handleSelectIdentity = (item: DemoReviewItem) => {
    if (item.personId && people.some((p) => p.id === item.personId)) {
      setInspectPersonId(item.personId);
    } else {
      setInspectFallbackIdentityId(item.id);
    }
  };

  const badgeStyle = (type: ReviewAccessType) => {
    switch (type) {
      case 'AD Security Group':
        return { icon: Users, cls: 'bg-blue-50 text-blue-700 border-blue-200' };
      case 'Entra ID License':
        return { icon: CreditCard, cls: 'bg-violet-50 text-violet-700 border-violet-200' };
      case 'Business Role':
        return { icon: Shield, cls: 'bg-sky-50 text-[#0284C7] border-sky-200' };
      case 'AI Agent Grant':
        return { icon: KeyRound, cls: 'bg-amber-50 text-amber-800 border-amber-200' };
      default:
        return { icon: Layers, cls: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  return (
    <div className="space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Access Reviews &amp; Attestation
          </h1>
          <p className="text-sm text-slate-500">
            Enterprise bulk certification workbench supporting thousands of attestations with
            paginated grids, grouped triage, cross-page selection, and SOX safety guardrails.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Scale Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-white p-0.5 text-[11px] shadow-2xs">
            {(['standard', 'enterprise', 'stress'] as DatasetScaleMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setDatasetScale(mode)}
                title={DATASET_SCALE_PRESETS[mode].description}
                className={cn(
                  'cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-semibold transition-colors',
                  datasetScale === mode
                    ? 'bg-[#0F172A] text-white'
                    : 'text-slate-500 hover:text-[#0F172A]'
                )}
              >
                {DATASET_SCALE_PRESETS[mode].shortLabel}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                `identra-access-reviews-${filteredReviews.length}.csv`,
                [
                  'ID',
                  'Identity',
                  'Department',
                  'Access Type',
                  'Entitlement',
                  'Application',
                  'Risk',
                  'AI Recommendation',
                  'Reviewer',
                  'Workflow',
                  'Decision',
                  'Decided By',
                  'Reason',
                ],
                filteredReviews.map((r) => [
                  r.id,
                  r.identity,
                  r.department,
                  r.accessType,
                  r.roleOrEntitlement,
                  r.application,
                  r.risk,
                  r.aiRecommendation,
                  r.reviewer,
                  r.workflowType,
                  r.decision,
                  r.decidedBy ?? '',
                  r.decisionReason ?? r.reason,
                ])
              )
            }
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV ({filteredReviews.length.toLocaleString()})</span>
          </button>

          <button
            type="button"
            onClick={autoCompleteReviews}
            disabled={stats.pending === 0}
            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-[#0284C7] disabled:bg-emerald-600"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {stats.pending === 0
                ? 'Campaign 100% Certified'
                : `Auto-Certify All (${stats.pending.toLocaleString()})`}
            </span>
          </button>
        </div>
      </div>

      {/* Campaign Progress + Smart Triage Queues */}
      <div className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold">
          <div className="flex items-center gap-2">
            <span className="text-[#0F172A]">
              Q4 Enterprise Access &amp; License Certification Campaign
            </span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600 tabular-nums">
              {stats.total.toLocaleString()} total items
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
            <span className="text-emerald-600">
              {stats.approved.toLocaleString()} kept
            </span>
            <span className="text-rose-600">
              {stats.revoked.toLocaleString()} revoked
            </span>
            <span className="text-amber-600">
              {stats.pending.toLocaleString()} pending
            </span>
            <span className="font-bold text-[#0284C7]">{stats.pct}% complete</span>
          </div>
        </div>

        {/* Multi-segment progress bar */}
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${stats.approvedPct}%` }}
            title={`Approved (Kept): ${stats.approved.toLocaleString()}`}
          />
          <div
            className="h-full bg-rose-500 transition-all duration-500"
            style={{ width: `${stats.revokedPct}%` }}
            title={`Revoked (Removed): ${stats.revoked.toLocaleString()}`}
          />
        </div>

        {/* Smart Triage Queue Cards */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
          {(
            [
              {
                id: 'pending' as const,
                label: 'Pending Queue',
                count: stats.pending,
                tone: 'text-[#0284C7]',
                desc: 'All awaiting decision',
              },
              {
                id: 'high-risk-pending' as const,
                label: 'High-Risk Pending',
                count: stats.highRiskPending,
                tone: 'text-rose-600',
                desc: 'Priority manual/revoke',
              },
              {
                id: 'ai-revoke' as const,
                label: 'AI Recommends Revoke',
                count: stats.aiRevokePending,
                tone: 'text-amber-600',
                desc: 'Unused / SoD flagged',
              },
              {
                id: 'safe-batch' as const,
                label: 'Low-Risk Routine',
                count: stats.safeBatchPending,
                tone: 'text-emerald-600',
                desc: 'Safe bulk-approve batch',
              },
              {
                id: 'certified' as const,
                label: 'Certified',
                count: stats.completed,
                tone: 'text-slate-700',
                desc: 'Kept & revoked audit',
              },
              {
                id: 'all' as const,
                label: 'All Campaign Items',
                count: stats.total,
                tone: 'text-[#0F172A]',
                desc: 'Complete dataset',
              },
            ] as const
          ).map((q) => {
            const active = triagePreset === q.id;
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => {
                  setTriagePreset(q.id);
                  setGroupPage(1);
                }}
                className={cn(
                  'cursor-pointer rounded-xl border p-2.5 text-left transition-all',
                  active
                    ? 'border-[#0EA5E9] bg-sky-50/70 ring-1 ring-[#0EA5E9]/30'
                    : 'border-slate-200/80 bg-[#FBFDFF] hover:border-slate-300'
                )}
              >
                <div className="flex items-baseline justify-between gap-1">
                  <span className="truncate text-[11px] font-semibold text-[#0F172A]">
                    {q.label}
                  </span>
                  <span className={cn('font-mono text-sm font-extrabold tabular-nums', q.tone)}>
                    {q.count.toLocaleString()}
                  </span>
                </div>
                <div className="mt-0.5 truncate text-[10px] text-slate-400">{q.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Multi-Facet Filter Bar + View Mode Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px]">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Filter identity, entitlement, reviewer..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={riskFilter}
              onChange={(e) =>
                setRiskFilter(e.target.value as 'All' | 'High' | 'Medium' | 'Low')
              }
              aria-label="Filter by risk"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">Risk: All</option>
              <option value="High">High Risk</option>
              <option value="Medium">Medium Risk</option>
              <option value="Low">Low Risk</option>
            </select>

            <select
              value={aiFilter}
              onChange={(e) =>
                setAiFilter(e.target.value as 'All' | 'Approve' | 'Revoke')
              }
              aria-label="Filter by AI recommendation"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">AI Rec: All</option>
              <option value="Approve">AI: Approve</option>
              <option value="Revoke">AI: Revoke</option>
            </select>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'All' | ReviewAccessType)}
              aria-label="Filter by access type"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">Type: All</option>
              {REVIEW_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>

            <select
              value={appFilter}
              onChange={(e) => setAppFilter(e.target.value)}
              aria-label="Filter by application"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">App: All ({stats.apps.length})</option>
              {stats.apps.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">Dept: All ({stats.depts.length})</option>
              {stats.depts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={reviewerFilter}
              onChange={(e) => setReviewerFilter(e.target.value)}
              aria-label="Filter by reviewer"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">Reviewer: All</option>
              {stats.reviewers.map((rev) => (
                <option key={rev} value={rev}>
                  {rev}
                </option>
              ))}
            </select>

            <select
              value={workflowFilter}
              onChange={(e) =>
                setWorkflowFilter(e.target.value as 'All' | ReviewWorkflowType)
              }
              aria-label="Filter by workflow"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="All">Workflow: All</option>
              {WORKFLOW_TYPES.map((wf) => (
                <option key={wf} value={wf}>
                  {wf}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as ReviewSortBy)}
              aria-label="Sort attestations"
              className="cursor-pointer rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-700 focus:border-[#0EA5E9] focus:outline-none"
            >
              <option value="pending-first">Sort: Pending + Risk</option>
              <option value="risk-desc">Sort: Highest Risk</option>
              <option value="identity-asc">Sort: Identity A–Z</option>
              <option value="app-asc">Sort: Application A–Z</option>
              <option value="newest">Sort: Triggered Newest</option>
            </select>

            {hasFacetFilters && (
              <button
                type="button"
                onClick={clearFacetFilters}
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 hover:text-[#0F172A]"
              >
                <X className="h-3 w-3" />
                <span>Clear</span>
              </button>
            )}
          </div>

          {/* View Mode Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs">
            {(
              [
                { id: 'table' as const, label: 'Table', icon: Table2 },
                { id: 'grouped' as const, label: 'Grouped', icon: LayoutGrid },
                { id: 'cards' as const, label: 'Cards', icon: LayoutList },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    viewMode === m.id
                      ? 'bg-white text-[#0284C7] shadow-2xs ring-1 ring-slate-200/80'
                      : 'text-slate-500 hover:text-[#0F172A]'
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* ===================== VIEW MODE 1: COMPACT BULK TABLE ===================== */}
      {viewMode === 'table' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          {/* Quick Bulk Helper Strip when nothing selected yet */}
          {pagination.selectedCount === 0 && filteredReviews.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#FBFDFF] px-4 py-2 text-[11px] text-slate-500">
              <div className="flex items-center gap-2">
                <Filter className="h-3.5 w-3.5 text-[#0EA5E9]" />
                <span>
                  <strong className="font-mono text-[#0F172A]">
                    {filteredReviews.length.toLocaleString()}
                  </strong>{' '}
                  attestation{filteredReviews.length === 1 ? '' : 's'} match current view. Select
                  checkboxes or select all across pages to certify in bulk.
                </span>
              </div>
              <button
                type="button"
                onClick={pagination.selectAllFiltered}
                className="cursor-pointer font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
              >
                Select all {filteredReviews.length.toLocaleString()} matching →
              </button>
            </div>
          )}

          {/* Cross-Page Selection Banner ("Select all N across all pages") */}
          <SelectAllAcrossPagesBanner
            pageSelectedCount={pagination.pageItems.length}
            totalFilteredSelectable={filteredReviews.length}
            totalPages={pagination.totalPages}
            selectedCount={pagination.selectedCount}
            allFilteredSelected={pagination.allFilteredSelected}
            isPageAllSelected={pagination.isPageAllSelected}
            onSelectAllFiltered={pagination.selectAllFiltered}
            onClearSelection={pagination.clearSelection}
            itemLabel="attestations"
          />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200/80 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
                <tr>
                  <th className="w-10 px-3.5 py-3">
                    <input
                      type="checkbox"
                      checked={pagination.isPageAllSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = pagination.isPageSomeSelected;
                      }}
                      onChange={pagination.toggleCurrentPage}
                      aria-label="Select all attestations on current page"
                      className="h-3.5 w-3.5 cursor-pointer accent-[#0EA5E9]"
                    />
                  </th>
                  <th className="px-3 py-3">Identity &amp; Dept</th>
                  <th className="px-3 py-3">Entitlement / App</th>
                  <th className="px-3 py-3">Risk &amp; Usage Signal</th>
                  <th className="px-3 py-3">AI Rec</th>
                  <th className="px-3 py-3">Reviewer &amp; Workflow</th>
                  <th className="px-3.5 py-3 text-right">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagination.pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-500">
                      No attestation items match the current filters. Try switching triage queue or
                      clearing filters.
                    </td>
                  </tr>
                ) : (
                  pagination.pageItems.map((item) => {
                    const checked = pagination.isSelected(item.id);
                    const decided = item.decision !== 'Pending';
                    return (
                      <tr
                        key={item.id}
                        className={cn(
                          'transition-colors hover:bg-sky-50/35',
                          checked && 'bg-sky-50/60',
                          decided && !checked && 'bg-slate-50/40'
                        )}
                      >
                        <td className="px-3.5 py-2.5 align-middle">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => pagination.toggleOne(item.id)}
                            aria-label={`Select ${item.identity} - ${item.roleOrEntitlement}`}
                            className="h-3.5 w-3.5 cursor-pointer accent-[#0EA5E9]"
                          />
                        </td>

                        <td className="max-w-[210px] px-3 py-2.5 align-middle">
                          <button
                            type="button"
                            onClick={() => handleSelectIdentity(item)}
                            className="group inline-flex max-w-full cursor-pointer items-center gap-1 font-semibold text-[#0F172A] hover:text-[#0284C7]"
                          >
                            {item.nonHumanId || item.accessType === 'AI Agent Grant' ? (
                              <Bot className="h-3.5 w-3.5 shrink-0 text-violet-600" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
                            )}
                            <span className="truncate">{item.identity}</span>
                            <ArrowUpRight className="h-3 w-3 shrink-0 text-slate-300 group-hover:text-[#0284C7]" />
                          </button>
                          <div className="truncate font-mono text-[10px] text-slate-400">
                            {item.department}
                          </div>
                        </td>

                        <td className="max-w-[260px] px-3 py-2.5 align-middle">
                          <button
                            type="button"
                            onClick={() => setInspectEntitlementReviewId(item.id)}
                            className="group inline-flex max-w-full cursor-pointer items-center gap-1 text-left font-semibold text-[#0F172A] hover:text-[#0284C7]"
                          >
                            <span className="truncate underline decoration-slate-300 decoration-dotted underline-offset-2 group-hover:decoration-[#0EA5E9]">
                              {item.roleOrEntitlement}
                            </span>
                          </button>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-slate-400">
                            <span className="text-slate-600">{item.application}</span>
                            <span>·</span>
                            <span>{item.accessType}</span>
                            {item.monthlyCost && (
                              <span className="rounded bg-violet-50 px-1 text-[9px] font-bold text-violet-700">
                                {item.monthlyCost}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="max-w-[230px] px-3 py-2.5 align-middle">
                          <span
                            className={cn(
                              'inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                              item.risk === 'High'
                                ? 'bg-rose-50 text-rose-600 ring-1 ring-rose-200/80'
                                : item.risk === 'Medium'
                                  ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
                                  : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80'
                            )}
                          >
                            {item.risk}
                          </span>
                          <div
                            className="mt-0.5 truncate text-[11px] text-slate-500"
                            title={item.usageSignal}
                          >
                            {item.usageSignal}
                          </div>
                        </td>

                        <td className="whitespace-nowrap px-3 py-2.5 align-middle">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                              item.aiRecommendation === 'Revoke'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-emerald-50 text-emerald-700'
                            )}
                          >
                            <Sparkles className="h-2.5 w-2.5" />
                            <span>{item.aiRecommendation}</span>
                          </span>
                        </td>

                        <td className="max-w-[190px] px-3 py-2.5 align-middle">
                          <div className="truncate font-medium text-slate-700">{item.reviewer}</div>
                          <button
                            type="button"
                            onClick={() => setInspectEntitlementReviewId(item.id)}
                            className={cn(
                              'mt-0.5 inline-flex max-w-full cursor-pointer items-center gap-1 truncate rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold',
                              workflowBadgeTone(item.workflowType)
                            )}
                          >
                            <span className="truncate">{item.workflowCode}</span>
                          </button>
                        </td>

                        <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle">
                          {decided ? (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono text-[10px] font-bold',
                                item.decision === 'Approved'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              )}
                            >
                              {item.decision === 'Approved' ? (
                                <CheckCircle2 className="h-3 w-3" />
                              ) : (
                                <XCircle className="h-3 w-3" />
                              )}
                              <span>{item.decision}</span>
                            </span>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => decideReviewItem(item.id, 'Approved')}
                                className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => decideReviewItem(item.id, 'Revoked')}
                                className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                              >
                                Revoke
                              </button>
                            </div>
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
            page={pagination.page}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
            itemLabel="attestations"
          />
        </div>
      )}

      {/* ===================== VIEW MODE 2: GROUPED BULK TRIAGE ===================== */}
      {viewMode === 'grouped' && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-[#F8FAFC] px-5 py-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                Group Attestations By:
              </span>
              {(
                [
                  { id: 'identity' as const, label: 'Identity' },
                  { id: 'entitlement' as const, label: 'Entitlement / Role' },
                  { id: 'reviewer' as const, label: 'Assigned Reviewer' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    setGroupBy(g.id);
                    setGroupPage(1);
                  }}
                  className={cn(
                    'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors',
                    groupBy === g.id
                      ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              {groupedEntries.length.toLocaleString()} groups across{' '}
              {filteredReviews.length.toLocaleString()} items
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {visibleGroups.map((grp) => {
              const pendingIds = grp.items
                .filter((i) => i.decision === 'Pending')
                .map((i) => i.id);
              return (
                <div
                  key={grp.key}
                  className="flex flex-col justify-between gap-3 px-5 py-3.5 hover:bg-slate-50/70 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading text-sm font-bold text-[#0F172A]">
                        {grp.title}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {grp.items.length} item{grp.items.length === 1 ? '' : 's'}
                      </span>
                      {grp.pendingCount > 0 && (
                        <span className="rounded-full bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                          {grp.pendingCount} pending
                        </span>
                      )}
                      {grp.highRiskCount > 0 && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-600">
                          {grp.highRiskCount} high risk
                        </span>
                      )}
                      {grp.aiRevokeCount > 0 && (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700">
                          {grp.aiRevokeCount} AI revoke
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">{grp.subtitle}</div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (groupBy === 'reviewer') setReviewerFilter(grp.title);
                        else setLocalSearch(grp.title);
                        setViewMode('table');
                      }}
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                    >
                      Drill Down
                    </button>
                    {pendingIds.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => openBulkModal('AI-Recommended', pendingIds, grp.title)}
                          className="cursor-pointer rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#0284C7] hover:bg-sky-100"
                        >
                          Apply AI ({pendingIds.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => openBulkModal('Approved', pendingIds, grp.title)}
                          className="cursor-pointer rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          Approve Group
                        </button>
                        <button
                          type="button"
                          onClick={() => openBulkModal('Revoked', pendingIds, grp.title)}
                          className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Revoke Group
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <PaginationBar
            page={safeGroupPage}
            totalPages={groupTotalPages}
            pageSize={groupPageSize}
            totalItems={groupedEntries.length}
            startIndex={groupStart}
            endIndex={groupEnd}
            onPageChange={setGroupPage}
            onPageSizeChange={(sz) => {
              setGroupPageSize(sz);
              setGroupPage(1);
            }}
            itemLabel="groups"
          />
        </div>
      )}

      {/* ===================== VIEW MODE 3: PAGINATED DETAILED CARDS ===================== */}
      {viewMode === 'cards' && (
        <div className="space-y-3">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
              <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={pagination.isPageAllSelected}
                  ref={(el) => {
                    if (el) el.indeterminate = pagination.isPageSomeSelected;
                  }}
                  onChange={pagination.toggleCurrentPage}
                  className="h-3.5 w-3.5 accent-[#0EA5E9]"
                />
                <span>Select all {pagination.pageItems.length} cards on this page</span>
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </span>
            </div>
            <SelectAllAcrossPagesBanner
              pageSelectedCount={pagination.pageItems.length}
              totalFilteredSelectable={filteredReviews.length}
              totalPages={pagination.totalPages}
              selectedCount={pagination.selectedCount}
              allFilteredSelected={pagination.allFilteredSelected}
              isPageAllSelected={pagination.isPageAllSelected}
              onSelectAllFiltered={pagination.selectAllFiltered}
              onClearSelection={pagination.clearSelection}
              itemLabel="attestations"
            />
          </div>

          {pagination.pageItems.map((item) => {
            const decided = item.decision !== 'Pending';
            const checked = pagination.isSelected(item.id);
            const badge = badgeStyle(item.accessType);
            const BadgeIcon = badge.icon;

            return (
              <div
                key={item.id}
                className={cn(
                  'rounded-2xl border bg-white p-5 shadow-xs transition-all',
                  checked
                    ? 'border-[#0EA5E9] ring-1 ring-[#0EA5E9]/30'
                    : decided
                      ? 'border-emerald-200 bg-emerald-50/30'
                      : 'border-slate-200'
                )}
              >
                <div className="flex flex-col justify-between gap-3 border-b border-slate-100 pb-3.5 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => pagination.toggleOne(item.id)}
                      aria-label={`Select ${item.identity}`}
                      className="mt-1 h-4 w-4 cursor-pointer accent-[#0EA5E9]"
                    />
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSelectIdentity(item)}
                          className="group inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-50 px-2 py-0.5 font-heading text-sm font-bold text-[#0F172A] ring-1 ring-slate-200/80 transition-all hover:bg-sky-50 hover:text-[#0284C7] hover:ring-sky-200"
                        >
                          {item.nonHumanId ? (
                            <Bot className="h-3.5 w-3.5 text-violet-600" />
                          ) : (
                            <UserCheck className="h-3.5 w-3.5 text-[#0EA5E9]" />
                          )}
                          <span>{item.identity}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 group-hover:text-[#0284C7]" />
                        </button>
                        <span className="text-xs text-slate-500">· {item.identityTitle}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-slate-400">
                        <span>Department: {item.department}</span>
                        <span>·</span>
                        <span>Assigned Reviewer: {item.reviewer}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold',
                        item.risk === 'High'
                          ? 'bg-rose-50 text-rose-600'
                          : item.risk === 'Medium'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-emerald-50 text-emerald-700'
                      )}
                    >
                      {item.risk} Risk
                    </span>

                    {decided ? (
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold',
                          item.decision === 'Approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-rose-100 text-rose-800'
                        )}
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{item.decision}</span>
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => decideReviewItem(item.id, 'Approved')}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => decideReviewItem(item.id, 'Revoked')}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Revoke</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[9px] font-bold tracking-wider text-slate-400 uppercase">
                      Selected Workflow:
                    </span>
                    <button
                      type="button"
                      onClick={() => setInspectEntitlementReviewId(item.id)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold',
                        workflowBadgeTone(item.workflowType)
                      )}
                    >
                      <GitBranch className="h-3 w-3" />
                      <span>{item.workflowType}</span>
                      <span className="opacity-70">({item.workflowCode})</span>
                    </button>
                  </div>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    <span>{item.triggeredAt}</span>
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <div className="font-mono text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                      Entitlement / Role Under Review
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold',
                          badge.cls
                        )}
                      >
                        <BadgeIcon className="h-3 w-3" />
                        {item.accessType}
                      </span>
                      {item.monthlyCost && (
                        <span className="rounded-md bg-violet-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-violet-800">
                          {item.monthlyCost}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectEntitlementReviewId(item.id)}
                      className="group mt-1.5 inline-flex cursor-pointer items-center gap-1.5 text-left font-heading text-sm font-bold text-[#0F172A] hover:text-[#0284C7]"
                    >
                      <span className="underline decoration-slate-300 decoration-dotted underline-offset-4 group-hover:decoration-[#0EA5E9]">
                        {item.roleOrEntitlement}
                      </span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
                    </button>
                  </div>

                  <div className="md:col-span-4">
                    <div className="font-mono text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                      Target System &amp; Assignment Source
                    </div>
                    <div className="mt-1.5 text-xs font-semibold text-[#0F172A]">
                      {item.application}
                    </div>
                    <div className="mt-1 text-xs text-slate-600">{item.parentBusinessRole}</div>
                  </div>

                  <div className="md:col-span-3">
                    <div className="font-mono text-[9px] font-semibold tracking-wider text-slate-400 uppercase">
                      Usage &amp; Recommendation
                    </div>
                    <div className="mt-1.5 text-xs text-slate-700">{item.usageSignal}</div>
                    <div className="mt-1.5 font-mono text-[10px] font-semibold">
                      Process++ AI:{' '}
                      <span
                        className={
                          item.aiRecommendation === 'Revoke' ? 'text-rose-600' : 'text-emerald-600'
                        }
                      >
                        Recommend {item.aiRecommendation}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <PaginationBar
              page={pagination.page}
              totalPages={pagination.totalPages}
              pageSize={pagination.pageSize}
              totalItems={pagination.totalItems}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
              onPageSizeChange={pagination.setPageSize}
              itemLabel="attestations"
            />
          </div>
        </div>
      )}

      {/* Sticky Bulk Action Bar for Table & Cards View */}
      {viewMode !== 'grouped' && (
        <BulkActionBar
          selectedCount={pagination.selectedCount}
          allFilteredSelected={pagination.allFilteredSelected}
          totalPages={pagination.totalPages}
          itemLabel="attestations"
          onClearSelection={pagination.clearSelection}
        >
          <button
            type="button"
            onClick={() => openBulkModal('Approved')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>Bulk Approve</span>
          </button>
          <button
            type="button"
            onClick={() => openBulkModal('Revoked')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
          >
            <XCircle className="h-3.5 w-3.5" />
            <span>Bulk Revoke</span>
          </button>
          <button
            type="button"
            onClick={() => openBulkModal('AI-Recommended')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#38BDF8]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Apply AI Rec</span>
          </button>
          <button
            type="button"
            onClick={() => openBulkModal('Reassign')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700"
          >
            <UserCog className="h-3.5 w-3.5" />
            <span>Reassign Reviewer</span>
          </button>
          {triagePreset === 'certified' || triagePreset === 'all' ? (
            <button
              type="button"
              onClick={() => openBulkModal('Pending')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reopen</span>
            </button>
          ) : null}
        </BulkActionBar>
      )}

      {/* Audit-Safe Bulk Confirmation Dialog */}
      <BulkConfirmDialog
        open={Boolean(bulkActionModal)}
        onOpenChange={(open) => {
          if (!open) setBulkActionModal(null);
        }}
        title={
          bulkActionModal?.kind === 'Approved'
            ? `Bulk Approve Access${bulkActionModal.scopeLabel ? ` · ${bulkActionModal.scopeLabel}` : ''}`
            : bulkActionModal?.kind === 'Revoked'
              ? `Bulk Revoke Access${bulkActionModal.scopeLabel ? ` · ${bulkActionModal.scopeLabel}` : ''}`
              : bulkActionModal?.kind === 'AI-Recommended'
                ? `Apply Process++ AI Recommendations${bulkActionModal.scopeLabel ? ` · ${bulkActionModal.scopeLabel}` : ''}`
                : bulkActionModal?.kind === 'Reassign'
                  ? 'Bulk Reassign Attestation Reviewer'
                  : 'Reopen Selected Attestations to Pending'
        }
        subtitle="Generates a single consolidated audit log record and batch digest notification."
        actionLabel={
          bulkActionModal?.kind === 'Approved'
            ? 'Approve Batch'
            : bulkActionModal?.kind === 'Revoked'
              ? 'Revoke Batch'
              : bulkActionModal?.kind === 'AI-Recommended'
                ? 'Apply AI Batch'
                : bulkActionModal?.kind === 'Reassign'
                  ? `Reassign to ${reassignTarget}`
                  : 'Reopen Batch'
        }
        actionTone={
          bulkActionModal?.kind === 'Approved'
            ? 'emerald'
            : bulkActionModal?.kind === 'Revoked'
              ? 'rose'
              : bulkActionModal?.kind === 'Reassign'
                ? 'indigo'
                : 'sky'
        }
        affectedCount={modalTargets.length}
        impactBadges={[
          ...(modalBreakdown.high > 0
            ? [{ label: `${modalBreakdown.high.toLocaleString()} High Risk`, tone: 'rose' as const }]
            : []),
          ...(modalBreakdown.med > 0
            ? [{ label: `${modalBreakdown.med.toLocaleString()} Medium Risk`, tone: 'amber' as const }]
            : []),
          ...(modalBreakdown.low > 0
            ? [{ label: `${modalBreakdown.low.toLocaleString()} Low Risk`, tone: 'emerald' as const }]
            : []),
          ...(bulkActionModal?.kind === 'AI-Recommended'
            ? [
                {
                  label: `Will Approve: ${modalBreakdown.aiApprove.toLocaleString()}`,
                  tone: 'emerald' as const,
                },
                {
                  label: `Will Revoke: ${modalBreakdown.aiRevoke.toLocaleString()}`,
                  tone: 'rose' as const,
                },
              ]
            : []),
        ]}
        highRiskWarning={
          bulkActionModal?.kind === 'Approved' && modalBreakdown.high > 0
            ? `Your selection includes ${modalBreakdown.high.toLocaleString()} High-Risk attestation(s) (unused privileged roles or SoD alerts). To prevent rubber-stamping under SOX 404, you can skip High-Risk items and approve only Low & Medium items.`
            : undefined
        }
        skipHighRiskOption={
          bulkActionModal?.kind === 'Approved' && modalBreakdown.high > 0
            ? {
                count: modalBreakdown.high,
                checked: skipHighRisk,
                onChange: setSkipHighRisk,
                label: `Skip ${modalBreakdown.high.toLocaleString()} High-Risk item(s) — keep them Pending for individual review`,
              }
            : undefined
        }
        extraFields={
          bulkActionModal?.kind === 'Reassign' ? (
            <div className="space-y-1.5 text-xs">
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Target Reviewer / Delegate *
              </label>
              <select
                value={reassignTarget}
                onChange={(e) => setReassignTarget(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
              >
                {REASSIGN_REVIEWERS.map((rev) => (
                  <option key={rev} value={rev}>
                    {rev}
                  </option>
                ))}
              </select>
            </div>
          ) : undefined
        }
        reasonPresets={[
          'Verified active business need aligned with department & HR role.',
          'Zero recent usage / least-privilege remediation during Q4 certification.',
          'Applied Process++ peer-similarity & risk recommendations.',
          'Reassigned due to manager OOO / org restructure.',
        ]}
        reason={bulkReason}
        onReasonChange={setBulkReason}
        onConfirm={executeBulkModal}
      />

      {/* Full Person Inspector Drawer */}
      <PersonInspectorDrawer
        person={inspectedPerson}
        onClose={() => setInspectPersonId(null)}
      />

      {/* Fallback / Non-Human Identity Detail Drawer */}
      <Dialog.Root
        open={Boolean(inspectedFallbackReview)}
        onOpenChange={(open) => {
          if (!open) setInspectFallbackIdentityId(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl focus:outline-none">
            {inspectedFallbackReview && (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                      <span>{inspectedFallbackReview.identitySnapshot.employeeNumber}</span>
                      <span>·</span>
                      <span>
                        {inspectedFallbackReview.nonHumanId
                          ? 'Non-Human Identity'
                          : 'Workforce Identity'}
                      </span>
                    </div>
                    <Dialog.Title className="mt-1 font-display text-xl font-bold text-[#0F172A]">
                      {inspectedFallbackReview.identity}
                    </Dialog.Title>
                    <Dialog.Description className="mt-0.5 text-xs text-slate-500">
                      {inspectedFallbackReview.identityTitle} · {inspectedFallbackReview.department}
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close identity details"
                      className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs">
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">Email / Owner</div>
                      <div className="mt-0.5 break-all font-mono font-semibold text-[#0F172A]">
                        {inspectedFallbackReview.identitySnapshot.email}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">Risk Score</div>
                      <div
                        className={cn(
                          'mt-0.5 font-mono text-sm font-extrabold',
                          inspectedFallbackReview.identitySnapshot.riskScore >= 70
                            ? 'text-rose-600'
                            : inspectedFallbackReview.identitySnapshot.riskScore >= 25
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                        )}
                      >
                        {inspectedFallbackReview.identitySnapshot.riskScore}/100
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Manager / Sponsor
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-800">
                        {inspectedFallbackReview.identitySnapshot.manager}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">Location</div>
                      <div className="mt-0.5 inline-flex items-center gap-1 font-medium text-slate-700">
                        <MapPin className="h-3 w-3 text-slate-400" />
                        <span>{inspectedFallbackReview.identitySnapshot.location}</span>
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Contract / Kind
                      </div>
                      <div className="mt-0.5 font-medium text-slate-700">
                        {inspectedFallbackReview.identitySnapshot.contractType}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Last Activity
                      </div>
                      <div className="mt-0.5 font-mono text-slate-700">
                        {inspectedFallbackReview.identitySnapshot.lastLogin}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200/80 bg-white p-4">
                    <div className="font-mono text-[9px] font-semibold text-slate-400 uppercase">
                      Entitlement Under Review (
                      {inspectedFallbackReview.identitySnapshot.activeGrantsCount} total active
                      grants)
                    </div>
                    <div className="mt-1.5 font-heading text-sm font-bold text-[#0F172A]">
                      {inspectedFallbackReview.roleOrEntitlement}
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      {inspectedFallbackReview.application} ·{' '}
                      {inspectedFallbackReview.parentBusinessRole}
                    </div>
                    <div className="mt-2 font-mono text-[10px] text-slate-500">
                      {inspectedFallbackReview.usageSignal}
                    </div>
                  </div>

                  {inspectedFallbackNonHuman &&
                    inspectedFallbackNonHuman.status === 'Shadow Drift' && (
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                        <div className="flex items-center gap-2 font-semibold text-rose-800">
                          <ShieldAlert className="h-4 w-4 text-rose-600" />
                          <span>Active Non-Human Shadow Drift</span>
                        </div>
                        <p className="mt-1 text-rose-700">
                          Scope: {inspectedFallbackNonHuman.privilegeScope} · Last rotated{' '}
                          {inspectedFallbackNonHuman.lastRotated}.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            remediateNonHumanDrift(inspectedFallbackNonHuman.id);
                            setInspectFallbackIdentityId(null);
                          }}
                          className="mt-3 inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-1.5 font-semibold text-white hover:bg-rose-700"
                        >
                          <ShieldCheck className="h-3.5 w-3.5" />
                          <span>Contain Shadow Agent &amp; Revoke Grant</span>
                        </button>
                      </div>
                    )}
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      {/* Entitlement / Role & Triggered Workflow Inspector Drawer */}
      <Dialog.Root
        open={Boolean(inspectedEntitlementReview)}
        onOpenChange={(open) => {
          if (!open) setInspectEntitlementReviewId(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[2px]" />
          <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl focus:outline-none">
            {inspectedEntitlementReview && (
              <>
                <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                      <span>{inspectedEntitlementReview.accessType}</span>
                      <span>·</span>
                      <span>{inspectedEntitlementReview.application}</span>
                      <span>·</span>
                      <span>
                        {inspectedEntitlementReview.entitlementDetails.sensitivity} Sensitivity
                      </span>
                    </div>
                    <Dialog.Title className="mt-1 font-display text-xl font-bold text-[#0F172A]">
                      {inspectedEntitlementReview.roleOrEntitlement}
                    </Dialog.Title>
                    <Dialog.Description className="mt-1 text-xs text-slate-500">
                      {inspectedEntitlementReview.entitlementDetails.description}
                    </Dialog.Description>
                  </div>

                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close entitlement inspector"
                      className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5 text-xs">
                  {inspectedEntitlementReview.entitlementDetails.sodImpact && (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-rose-800">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                      <div>
                        <div className="font-semibold">Policy / SoD Impact</div>
                        <div className="mt-0.5">
                          {inspectedEntitlementReview.entitlementDetails.sodImpact}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4">
                    <div className="col-span-2">
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Technical Identifier
                      </div>
                      <div className="mt-0.5 break-all rounded-lg bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700 ring-1 ring-slate-200/70">
                        {inspectedEntitlementReview.technicalId}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Entitlement / Role Owner
                      </div>
                      <div className="mt-0.5 font-semibold text-[#0F172A]">
                        {inspectedEntitlementReview.entitlementDetails.owner}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {inspectedEntitlementReview.entitlementDetails.ownerRole}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">
                        Population Reach
                      </div>
                      <div className="mt-0.5 font-mono font-bold text-[#0F172A]">
                        {inspectedEntitlementReview.entitlementDetails.totalHolders} holders
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {linkedRole
                          ? `${linkedRole.entitlementsCount} bundled entitlements`
                          : inspectedEntitlementReview.monthlyCost
                            ? `License cost: ${inspectedEntitlementReview.monthlyCost}`
                            : 'Across connected tenants'}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">Granted On</div>
                      <div className="mt-0.5 font-mono text-slate-700">
                        {inspectedEntitlementReview.entitlementDetails.grantedOn}
                      </div>
                    </div>
                    <div>
                      <div className="font-mono text-[9px] text-slate-400 uppercase">Last Used</div>
                      <div className="mt-0.5 font-mono text-slate-700">
                        {inspectedEntitlementReview.entitlementDetails.lastUsed}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="font-mono text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                      Underlying Permissions &amp; Capabilities
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {inspectedEntitlementReview.entitlementDetails.nestedPermissions.map(
                        (perm) => (
                          <li
                            key={perm}
                            className="flex items-center gap-2 rounded-xl border border-slate-200/80 bg-[#FBFDFF] px-3 py-2 font-mono text-[11px] text-slate-700"
                          >
                            <KeyRound className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
                            <span>{perm}</span>
                          </li>
                        )
                      )}
                    </ul>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-sky-200/80 bg-sky-50/30 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                        <GitBranch className="h-3.5 w-3.5" />
                        <span>Triggered Review Workflow</span>
                      </div>
                      <span
                        className={cn(
                          'rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold',
                          workflowBadgeTone(inspectedEntitlementReview.workflowType)
                        )}
                      >
                        {inspectedEntitlementReview.workflowType} ·{' '}
                        {inspectedEntitlementReview.workflowCode}
                      </span>
                    </div>

                    <div className="space-y-2 pt-1">
                      {inspectedEntitlementReview.workflowStages.map((stage, idx) => {
                        const isDecided = inspectedEntitlementReview.decision !== 'Pending';
                        const resolvedStatus = isDecided ? 'Completed' : stage.status;
                        return (
                          <div
                            key={`${stage.step}-${idx}`}
                            className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-3 py-2"
                          >
                            <div>
                              <div className="font-semibold text-[#0F172A]">
                                <span className="mr-1.5 font-mono text-[10px] text-[#0284C7]">
                                  {stage.step}
                                </span>
                                {stage.approverRole}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                Assignee: {stage.assignee}
                              </div>
                            </div>
                            <span
                              className={cn(
                                'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                                resolvedStatus === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : resolvedStatus === 'Active'
                                    ? 'bg-sky-50 text-[#0284C7]'
                                    : 'bg-slate-100 text-slate-500'
                              )}
                            >
                              {resolvedStatus}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#F8FAFC] px-6 py-4">
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspectedEntitlementReview;
                      setInspectEntitlementReviewId(null);
                      handleSelectIdentity(target);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-[#0EA5E9]" />
                    <span>Inspect {inspectedEntitlementReview.identity}</span>
                  </button>

                  {inspectedEntitlementReview.decision === 'Pending' ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          decideReviewItem(inspectedEntitlementReview.id, 'Approved')
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          decideReviewItem(inspectedEntitlementReview.id, 'Revoked')
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Revoke</span>
                      </button>
                    </div>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 font-mono text-xs font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Decision: {inspectedEntitlementReview.decision}</span>
                    </span>
                  )}
                </div>
              </>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

/* ========================================================================== */
/* 2. POLICIES & SEGREGATION OF DUTIES (BULK VIOLATIONS WORKBENCH + PAGING)   */
/* ========================================================================== */

type SodBulkAction = 'mitigate' | 'compensating-control' | 'risk-accepted' | 'send-to-review';

export function PoliciesSodView() {
  const policies = useDemoStore((s) => s.policies);
  const policyViolations = useDemoStore((s) => s.policyViolations);
  const people = useDemoStore((s) => s.people);
  const datasetScale = useDemoStore((s) => s.datasetScale);
  const globalSearch = useDemoStore((s) => s.searchQuery);
  const togglePolicyEnforced = useDemoStore((s) => s.togglePolicyEnforced);
  const mitigatePolicyViolation = useDemoStore((s) => s.mitigatePolicyViolation);
  const bulkUpdatePolicyViolations = useDemoStore((s) => s.bulkUpdatePolicyViolations);

  const [statusFilter, setStatusFilter] = useState<'All' | PolicyViolationStatus>('Open');
  const [policyFilter, setPolicyFilter] = useState<string>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | 'Critical' | 'High' | 'Medium'>(
    'All'
  );
  const [deptFilter, setDeptFilter] = useState<string>('All');
  const [localSearch, setLocalSearch] = useState('');
  const [inspectPersonId, setInspectPersonId] = useState<string | null>(null);

  // Bulk confirmation modal
  const [bulkModal, setBulkModal] = useState<{
    action: SodBulkAction;
    overrideIds?: string[];
  } | null>(null);
  const [bulkReason, setBulkReason] = useState('');
  const [compensatingControl, setCompensatingControl] = useState(COMPENSATING_CONTROLS[0]);
  const [exceptionDays, setExceptionDays] = useState<number>(90);

  const stats = useMemo(() => {
    let open = 0;
    let criticalOpen = 0;
    let mitigated = 0;
    let compensating = 0;
    let accepted = 0;
    const depts = new Set<string>();

    for (const v of policyViolations) {
      depts.add(v.department);
      if (v.status === 'Open') {
        open++;
        if (v.severity === 'Critical') criticalOpen++;
      } else if (v.status === 'Mitigated') mitigated++;
      else if (v.status === 'Compensating Control') compensating++;
      else accepted++;
    }
    return {
      total: policyViolations.length,
      open,
      criticalOpen,
      mitigated,
      compensating,
      accepted,
      depts: Array.from(depts).sort(),
    };
  }, [policyViolations]);

  const combinedNeedle = `${globalSearch} ${localSearch}`.trim().toLowerCase();

  const filteredViolations = useMemo(() => {
    return policyViolations.filter((v) => {
      if (statusFilter !== 'All' && v.status !== statusFilter) return false;
      if (policyFilter !== 'All' && v.policyId !== policyFilter) return false;
      if (severityFilter !== 'All' && v.severity !== severityFilter) return false;
      if (deptFilter !== 'All' && v.department !== deptFilter) return false;
      if (combinedNeedle) {
        const hay =
          `${v.violationCode} ${v.policyCode} ${v.policyName} ${v.identityName} ${v.department} ${v.application} ${v.conflictingAccess} ${v.owner}`.toLowerCase();
        if (!hay.includes(combinedNeedle)) return false;
      }
      return true;
    });
  }, [policyViolations, statusFilter, policyFilter, severityFilter, deptFilter, combinedNeedle]);

  const resetKey = `${statusFilter}|${policyFilter}|${severityFilter}|${deptFilter}|${combinedNeedle}|${datasetScale}`;
  const pagination = usePaginatedSelection<DemoPolicyViolation>(
    filteredViolations,
    (v) => v.id,
    { initialPageSize: 25, resetKey }
  );

  const modalTargets = useMemo(() => {
    if (!bulkModal) return [];
    if (bulkModal.overrideIds) {
      const s = new Set(bulkModal.overrideIds);
      return policyViolations.filter((v) => s.has(v.id));
    }
    return pagination.getSelectedItems();
  }, [bulkModal, policyViolations, pagination]);

  const openModal = (action: SodBulkAction, overrideIds?: string[]) => {
    const defaults: Record<SodBulkAction, string> = {
      mitigate: 'Revoked conflicting access per SOX SoD enforcement policy.',
      'compensating-control':
        'Applied compensating detective control while business duties transition.',
      'risk-accepted':
        'Time-bound risk acceptance approved by Risk Committee with scheduled review.',
      'send-to-review': 'Escalated toxic combination for immediate manager & control owner review.',
    };
    setBulkReason(defaults[action]);
    setBulkModal({ action, overrideIds });
  };

  const confirmBulk = () => {
    if (!bulkModal) return;
    bulkUpdatePolicyViolations({
      violationIds: modalTargets.map((v) => v.id),
      action: bulkModal.action,
      reason: bulkReason,
      compensatingControl,
      exceptionDays,
    });
    setBulkModal(null);
    pagination.clearSelection();
  };

  const inspectedPerson = inspectPersonId
    ? (people.find((p) => p.id === inspectPersonId) ?? null)
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Policies &amp; Segregation of Duties (SoD)
          </h1>
          <p className="text-sm text-slate-500">
            Enforce preventative guardrails and triage hundreds or thousands of SoD violation
            instances with bulk mitigation, compensating controls, and time-bound exceptions.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `identra-sod-violations-${filteredViolations.length}.csv`,
              [
                'Code',
                'Policy',
                'Severity',
                'Identity',
                'Type',
                'Department',
                'Application',
                'Conflicting Access',
                'Risk Score',
                'Status',
                'Resolution Note',
              ],
              filteredViolations.map((v) => [
                v.violationCode,
                `${v.policyCode} - ${v.policyName}`,
                v.severity,
                v.identityName,
                v.identityType,
                v.department,
                v.application,
                v.conflictingAccess,
                v.riskScore,
                v.status,
                v.resolutionNote ?? '',
              ])
            )
          }
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export CSV ({filteredViolations.length.toLocaleString()})</span>
        </button>
      </div>

      {/* Compact Policy Guardrail Cards */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {policies.map((pol) => {
          const isSelected = policyFilter === pol.id;
          return (
            <div
              key={pol.id}
              className={cn(
                'flex flex-col justify-between gap-3 rounded-2xl border bg-white p-4 shadow-xs transition-all',
                isSelected
                  ? 'border-[#0EA5E9] ring-1 ring-[#0EA5E9]/30'
                  : pol.violations > 0
                    ? 'border-rose-200/80'
                    : 'border-slate-200'
              )}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                      {pol.code}
                    </span>
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                        pol.severity === 'Critical'
                          ? 'bg-rose-50 text-rose-600'
                          : 'bg-amber-50 text-amber-700'
                      )}
                    >
                      {pol.severity}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{pol.domain}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-500 uppercase">
                      {pol.enforced ? 'Enforced' : 'Monitor'}
                    </span>
                    <Switch.Root
                      checked={pol.enforced}
                      onCheckedChange={() => togglePolicyEnforced(pol.id)}
                      className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                </div>

                <div className="font-heading text-sm font-bold text-[#0F172A]">{pol.name}</div>
                <p className="text-xs text-slate-600">{pol.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs">
                {pol.violations > 0 ? (
                  <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-rose-600">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                    <span>{pol.violations.toLocaleString()} open</span>
                  </div>
                ) : (
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-600">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    <span>0 Open Violations</span>
                  </span>
                )}

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPolicyFilter(isSelected ? 'All' : pol.id);
                      setStatusFilter('Open');
                    }}
                    className={cn(
                      'cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                      isSelected
                        ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]'
                    )}
                  >
                    {isSelected ? 'Showing in Queue' : 'Filter Queue'}
                  </button>
                  {pol.violations > 0 && (
                    <button
                      type="button"
                      onClick={() => mitigatePolicyViolation(pol.id)}
                      className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                    >
                      Mitigate All ({pol.violations.toLocaleString()})
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Unified Paginated SoD & Policy Violations Workbench */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="space-y-3 border-b border-slate-100 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                SoD &amp; Policy Violation Workbench ({stats.total.toLocaleString()} Total Findings)
              </h2>
              <p className="text-xs text-slate-500">
                Filter across policies and bulk-mitigate, bind compensating controls, or grant
                time-bound exceptions across pages.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'Open' as const, label: 'Open', count: stats.open },
                  { id: 'Compensating Control' as const, label: 'Compensating', count: stats.compensating },
                  { id: 'Risk Accepted' as const, label: 'Exceptions', count: stats.accepted },
                  { id: 'Mitigated' as const, label: 'Mitigated', count: stats.mitigated },
                  { id: 'All' as const, label: 'All', count: stats.total },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={cn(
                    'cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-colors',
                    statusFilter === st.id
                      ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  )}
                >
                  {st.label}{' '}
                  <span className="font-mono text-[10px] opacity-75">
                    ({st.count.toLocaleString()})
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Search identity, conflict, code..."
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-1.5 pr-3 pl-8 text-xs text-[#0F172A] focus:border-[#0EA5E9] focus:bg-white focus:outline-none"
              />
            </div>

            <select
              value={policyFilter}
              onChange={(e) => setPolicyFilter(e.target.value)}
              aria-label="Filter by policy"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">Policy: All</option>
              {policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} ({p.violations})
                </option>
              ))}
            </select>

            <select
              value={severityFilter}
              onChange={(e) =>
                setSeverityFilter(e.target.value as 'All' | 'Critical' | 'High' | 'Medium')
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
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              aria-label="Filter by department"
              className="cursor-pointer rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
            >
              <option value="All">Department: All</option>
              {stats.depts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            {filteredViolations.length > 0 && pagination.selectedCount === 0 && (
              <button
                type="button"
                onClick={pagination.selectAllFiltered}
                className="ml-auto cursor-pointer font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
              >
                Select all {filteredViolations.length.toLocaleString()} matching →
              </button>
            )}
          </div>
        </div>

        <SelectAllAcrossPagesBanner
          pageSelectedCount={pagination.pageItems.length}
          totalFilteredSelectable={filteredViolations.length}
          totalPages={pagination.totalPages}
          selectedCount={pagination.selectedCount}
          allFilteredSelected={pagination.allFilteredSelected}
          isPageAllSelected={pagination.isPageAllSelected}
          onSelectAllFiltered={pagination.selectAllFiltered}
          onClearSelection={pagination.clearSelection}
          itemLabel="SoD violations"
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200/80 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="w-10 px-3.5 py-3">
                  <input
                    type="checkbox"
                    checked={pagination.isPageAllSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = pagination.isPageSomeSelected;
                    }}
                    onChange={pagination.toggleCurrentPage}
                    aria-label="Select all violations on page"
                    className="h-3.5 w-3.5 cursor-pointer accent-[#0EA5E9]"
                  />
                </th>
                <th className="px-3 py-3">Violation &amp; Identity</th>
                <th className="px-3 py-3">Policy &amp; Conflicting Access</th>
                <th className="px-3 py-3">Dept &amp; System</th>
                <th className="px-3 py-3">Risk</th>
                <th className="px-3 py-3">Status &amp; Control</th>
                <th className="px-3.5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagination.pageItems.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-xs text-slate-500">
                    Zero policy violations match your current filters.
                  </td>
                </tr>
              ) : (
                pagination.pageItems.map((v) => {
                  const checked = pagination.isSelected(v.id);
                  return (
                    <tr
                      key={v.id}
                      className={cn(
                        'transition-colors hover:bg-sky-50/35',
                        checked && 'bg-sky-50/60'
                      )}
                    >
                      <td className="px-3.5 py-2.5 align-middle">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => pagination.toggleOne(v.id)}
                          aria-label={`Select ${v.violationCode}`}
                          className="h-3.5 w-3.5 cursor-pointer accent-[#0EA5E9]"
                        />
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <div className="font-mono text-[10px] font-bold text-slate-400">
                          {v.violationCode} · {v.identityType}
                        </div>
                        {v.personId ? (
                          <button
                            type="button"
                            onClick={() => setInspectPersonId(v.personId!)}
                            className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#0284C7] hover:underline"
                          >
                            <span>{v.identityName}</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        ) : (
                          <div className="font-semibold text-[#0F172A]">{v.identityName}</div>
                        )}
                      </td>
                      <td className="max-w-[290px] px-3 py-2.5 align-middle">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-700">
                            {v.policyCode}
                          </span>
                          <span className="truncate font-semibold text-[#0F172A]">
                            {v.conflictingAccess}
                          </span>
                        </div>
                        <div className="mt-0.5 truncate text-[11px] text-slate-500" title={v.detail}>
                          {v.detail}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-middle">
                        <div className="font-medium text-slate-700">{v.application}</div>
                        <div className="font-mono text-[10px] text-slate-400">{v.department}</div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 align-middle">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                            v.severity === 'Critical'
                              ? 'bg-rose-50 text-rose-600'
                              : 'bg-amber-50 text-amber-700'
                          )}
                        >
                          {v.severity} · {v.riskScore}
                        </span>
                      </td>
                      <td className="max-w-[200px] px-3 py-2.5 align-middle">
                        <span
                          className={cn(
                            'inline-flex rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                            v.status === 'Open'
                              ? 'bg-rose-50 text-rose-700'
                              : v.status === 'Mitigated'
                                ? 'bg-emerald-50 text-emerald-700'
                                : v.status === 'Compensating Control'
                                  ? 'bg-indigo-50 text-indigo-700'
                                  : 'bg-amber-50 text-amber-800'
                          )}
                        >
                          {v.status}
                        </span>
                        {(v.compensatingControl || v.exceptionExpiry || v.resolutionNote) && (
                          <div
                            className="mt-0.5 truncate text-[10px] text-slate-500"
                            title={v.compensatingControl ?? v.resolutionNote}
                          >
                            {v.exceptionExpiry
                              ? `Exp ${v.exceptionExpiry} · ${v.resolutionNote ?? ''}`
                              : (v.compensatingControl ?? v.resolutionNote)}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3.5 py-2.5 text-right align-middle">
                        {v.status === 'Open' ? (
                          <button
                            type="button"
                            onClick={() => openModal('mitigate', [v.id])}
                            className="cursor-pointer rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700"
                          >
                            Mitigate
                          </button>
                        ) : (
                          <span className="font-mono text-[10px] text-slate-400">
                            {v.resolvedAt ?? 'Closed'}
                          </span>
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
          page={pagination.page}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          onPageChange={pagination.setPage}
          onPageSizeChange={pagination.setPageSize}
          itemLabel="violations"
        />
      </div>

      {/* Sticky Bulk Action Bar */}
      <BulkActionBar
        selectedCount={pagination.selectedCount}
        allFilteredSelected={pagination.allFilteredSelected}
        totalPages={pagination.totalPages}
        itemLabel="policy violations"
        onClearSelection={pagination.clearSelection}
      >
        <button
          type="button"
          onClick={() => openModal('mitigate')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Bulk Mitigate</span>
        </button>
        <button
          type="button"
          onClick={() => openModal('compensating-control')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
        >
          <Shield className="h-3.5 w-3.5" />
          <span>Bind Compensating Control</span>
        </button>
        <button
          type="button"
          onClick={() => openModal('risk-accepted')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-500"
        >
          <Clock className="h-3.5 w-3.5" />
          <span>Accept Risk (Exception)</span>
        </button>
        <button
          type="button"
          onClick={() => openModal('send-to-review')}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#38BDF8]"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send to Review</span>
        </button>
      </BulkActionBar>

      {/* Bulk Confirm Modal */}
      <BulkConfirmDialog
        open={Boolean(bulkModal)}
        onOpenChange={(open) => {
          if (!open) setBulkModal(null);
        }}
        title={
          bulkModal?.action === 'mitigate'
            ? 'Bulk Mitigate SoD & Policy Violations'
            : bulkModal?.action === 'compensating-control'
              ? 'Bind Compensating Control Across Selected Violations'
              : bulkModal?.action === 'risk-accepted'
                ? 'Grant Time-Bound Risk Exception'
                : 'Escalate Violations to Access Review Campaign'
        }
        subtitle="Applies deterministically with a consolidated SOX audit trail."
        actionLabel={
          bulkModal?.action === 'mitigate'
            ? 'Revoke & Mitigate'
            : bulkModal?.action === 'compensating-control'
              ? 'Apply Control'
              : bulkModal?.action === 'risk-accepted'
                ? `Approve ${exceptionDays}d Exception`
                : 'Escalate to Review'
        }
        actionTone={
          bulkModal?.action === 'mitigate'
            ? 'rose'
            : bulkModal?.action === 'compensating-control'
              ? 'indigo'
              : bulkModal?.action === 'risk-accepted'
                ? 'amber'
                : 'sky'
        }
        affectedCount={modalTargets.length}
        impactBadges={[
          {
            label: `${modalTargets.filter((v) => v.severity === 'Critical').length.toLocaleString()} Critical`,
            tone: 'rose',
          },
          {
            label: `${modalTargets.filter((v) => v.severity === 'High').length.toLocaleString()} High`,
            tone: 'amber',
          },
        ]}
        extraFields={
          bulkModal?.action === 'compensating-control' ? (
            <div className="space-y-1.5 text-xs">
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Compensating Control Pattern *
              </label>
              <select
                value={compensatingControl}
                onChange={(e) => setCompensatingControl(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {COMPENSATING_CONTROLS.map((cc) => (
                  <option key={cc} value={cc}>
                    {cc}
                  </option>
                ))}
              </select>
            </div>
          ) : bulkModal?.action === 'risk-accepted' ? (
            <div className="space-y-1.5 text-xs">
              <label className="block font-mono text-[10px] font-bold text-slate-500 uppercase">
                Exception Expiration Window *
              </label>
              <div className="flex flex-wrap gap-2">
                {[30, 60, 90, 180].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setExceptionDays(days)}
                    className={cn(
                      'cursor-pointer rounded-xl border px-3 py-1.5 font-mono text-xs font-semibold',
                      exceptionDays === days
                        ? 'border-amber-400 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600'
                    )}
                  >
                    {days} Days
                  </button>
                ))}
              </div>
            </div>
          ) : undefined
        }
        reasonPresets={[
          'Revoked conflicting access per SOX SoD enforcement policy.',
          'Applied compensating detective control during fiscal close.',
          'Time-bound business exception approved by Risk Committee.',
          'Escalated to department manager for recertification.',
        ]}
        reason={bulkReason}
        onReasonChange={setBulkReason}
        onConfirm={confirmBulk}
      />

      <PersonInspectorDrawer
        person={inspectedPerson}
        onClose={() => setInspectPersonId(null)}
      />
    </div>
  );
}

/* ========================================================================== */
/* 3. COMPLIANCE & AUDIT READINESS (SCALE-AWARE SCORING)                      */
/* ========================================================================== */

export function ComplianceView() {
  const policyViolations = useDemoStore((s) => s.policyViolations);
  const reviews = useDemoStore((s) => s.reviews);
  const governanceControls = useDemoStore((s) => s.governanceControls);
  const [exported, setExported] = useState(false);

  const reviewRatio =
    reviews.filter((r) => r.decision !== 'Pending').length / Math.max(1, reviews.length);
  const sodClosedRatio =
    policyViolations.filter((v) => v.status !== 'Open').length /
    Math.max(1, policyViolations.length);
  const gaPct = computeGovernanceCompliancePct(governanceControls);

  const bonus = Math.round(reviewRatio * 4 + sodClosedRatio * 3);

  const frameworks = [
    {
      name: 'SOX 404 (Financial Controls)',
      score: Math.min(100, Math.round(91 + bonus)),
      controls: `${Math.round(39 + sodClosedRatio * 5)} / 44 Passing`,
    },
    {
      name: 'ISO 27001:2022 Annex A',
      score: Math.min(100, Math.round((gaPct + 95 + bonus) / 2)),
      controls: `${Math.round(86 + reviewRatio * 7)} / 93 Passing`,
    },
    {
      name: 'GDPR Art. 32 Data Access',
      score: Math.min(100, Math.round(92 + bonus)),
      controls: `${Math.round(29 + reviewRatio * 3)} / 32 Passing`,
    },
    {
      name: 'NIS2 Identity Resilience',
      score: Math.min(100, Math.round((gaPct + 92 + bonus) / 2)),
      controls: `${Math.round(25 + sodClosedRatio * 3)} / 28 Passing`,
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0F172A]">
            Compliance &amp; Audit Readiness
          </h1>
          <p className="text-sm text-slate-500">
            Real-time regulatory posture derived directly from{' '}
            {reviews.length.toLocaleString()} attestations,{' '}
            {policyViolations.length.toLocaleString()} SoD checks, and Governance Assurance
            controls.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExported(true)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exported ? 'Audit Evidence Exported ✓' : 'Export Audit Package'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {frameworks.map((fw) => (
          <div key={fw.name} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="font-heading text-sm font-bold text-[#0F172A]">{fw.name}</div>
              <span className="font-display text-2xl font-extrabold text-[#0284C7]">
                {fw.score}%
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0EA5E9] transition-all duration-500"
                style={{ width: `${fw.score}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-slate-500">
              <span>{fw.controls}</span>
              <span className="text-emerald-600">Continuous Evidence Ready</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
