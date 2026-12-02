import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  FolderTree,
  Mail,
  Plane,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  computeLicensedIdentitiesByType,
  evaluateSkuBirthrightDemand,
  type DemoReviewItem,
} from '@/data/demoSampleData';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

export function getReviewAccessOutcome(review: DemoReviewItem): {
  outcomeLabel: 'Access Kept' | 'Access Removed' | 'Pending Decision';
  answerLabel: 'Approved (Keep)' | 'Revoked (Remove)' | 'Awaiting Answer';
  whoAnswered: string;
  reasonText: string;
  stepsSummary: string;
} {
  const outcomeLabel =
    review.decision === 'Approved'
      ? 'Access Kept'
      : review.decision === 'Revoked'
        ? 'Access Removed'
        : 'Pending Decision';

  const answerLabel =
    review.decision === 'Approved'
      ? 'Approved (Keep)'
      : review.decision === 'Revoked'
        ? 'Revoked (Remove)'
        : 'Awaiting Answer';

  const whoAnswered =
    review.decision === 'Pending'
      ? `Assigned: ${review.reviewer}`
      : review.decidedBy ?? review.reviewer;

  const reasonText = review.decisionReason ?? review.reason;

  const stepsSummary = review.workflowStages
    .map((st, idx) => `${idx + 1}. ${st.step} (${st.assignee} — ${st.status})`)
    .join(' → ');

  return { outcomeLabel, answerLabel, whoAnswered, reasonText, stepsSummary };
}

/* -------------------------------------------------------------------------- */
/* 1. Access Reviews & Attestation Cases Report                               */
/*    Who answered what, every step, Access Kept vs Removed, and Reason       */
/* -------------------------------------------------------------------------- */

export function AccessReviewsAttestationReport({
  needle,
  appFilter,
  onOpenPerson,
}: {
  needle: string;
  appFilter: string;
  onOpenPerson?: (personId: string) => void;
}) {
  const reviews = useDemoStore((s) => s.reviews);
  const decideReviewItem = useDemoStore((s) => s.decideReviewItem);
  const setSelectedPersonId = useDemoStore((s) => s.setSelectedPersonId);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const openPerson = (personId: string) => {
    if (onOpenPerson) {
      onOpenPerson(personId);
    } else {
      setSelectedPersonId(personId);
      setActiveSection('people');
    }
  };
  void openPerson;

  const [outcomeFilter, setOutcomeFilter] = useState<'All' | 'Kept' | 'Removed' | 'Pending'>(
    'All'
  );

  const filtered = useMemo(() => {
    return reviews.filter((r) => {
      if (appFilter !== 'All' && r.application !== appFilter) return false;
      if (outcomeFilter === 'Kept' && r.decision !== 'Approved') return false;
      if (outcomeFilter === 'Removed' && r.decision !== 'Revoked') return false;
      if (outcomeFilter === 'Pending' && r.decision !== 'Pending') return false;
      if (!needle) return true;
      const hay = [
        r.identity,
        r.roleOrEntitlement,
        r.application,
        r.reviewer,
        r.decidedBy ?? '',
        r.workflowType,
        r.workflowCode,
        r.decision,
        r.decisionReason ?? r.reason,
        ...r.workflowStages.map((st) => `${st.step} ${st.approverRole} ${st.assignee}`),
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(needle);
    });
  }, [reviews, appFilter, outcomeFilter, needle]);

  const keptCount = reviews.filter((r) => r.decision === 'Approved').length;
  const removedCount = reviews.filter((r) => r.decision === 'Revoked').length;
  const pendingCount = reviews.filter((r) => r.decision === 'Pending').length;

  return (
    <div className="space-y-4">
      {/* Summary Bar + Outcome Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <div>
            <span className="font-mono text-[10px] text-slate-400 uppercase">Total Cases</span>
            <div className="font-display text-lg font-extrabold text-[#0F172A]">
              {reviews.length}
            </div>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div>
            <span className="font-mono text-[10px] text-slate-400 uppercase">Access Kept</span>
            <div className="font-display text-lg font-extrabold text-emerald-600">
              {keptCount}
            </div>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div>
            <span className="font-mono text-[10px] text-slate-400 uppercase">Access Removed</span>
            <div className="font-display text-lg font-extrabold text-rose-600">
              {removedCount}
            </div>
          </div>
          <div className="h-6 w-px bg-slate-200" />
          <div>
            <span className="font-mono text-[10px] text-slate-400 uppercase">Pending</span>
            <div className="font-display text-lg font-extrabold text-amber-600">
              {pendingCount}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', 'Kept', 'Removed', 'Pending'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setOutcomeFilter(opt)}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors',
                outcomeFilter === opt
                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              )}
            >
              {opt === 'All' ? 'All Cases' : opt === 'Pending' ? 'Pending' : `Access ${opt}`}
            </button>
          ))}
        </div>
      </div>

      {/* Main Attestation Audit Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="h-4 w-4 text-[#0EA5E9]" />
            <div>
              <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                Access Reviews &amp; Attestation Audit Report
              </h2>
              <p className="text-xs text-slate-500">
                Complete certification audit trail capturing who answered, what decision was made, every workflow step, whether access was kept or removed, and the documented reason.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('access-reviews')}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
          >
            <span>Open Access Reviews</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Identity &amp; Reviewed Access</th>
                <th className="px-4 py-3">Workflow &amp; Steps Executed</th>
                <th className="px-4 py-3">Who Answered &amp; Response</th>
                <th className="px-4 py-3">Access Kept / Removed</th>
                <th className="px-4 py-3">Reason / Justification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((rev) => {
                const outcomeLabel =
                  rev.decision === 'Approved'
                    ? 'Access Kept'
                    : rev.decision === 'Revoked'
                      ? 'Access Removed'
                      : 'Pending Decision';
                const responder = rev.decidedBy ?? `${rev.reviewer} (Assigned)`;
                const explanation = rev.decisionReason ?? rev.reason;

                return (
                  <tr key={rev.id} className="align-top hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      {rev.personId ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPersonId(rev.personId!);
                            setActiveSection('people');
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 font-semibold text-[#0284C7] hover:underline"
                        >
                          <span>{rev.identity}</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <div className="font-semibold text-[#0F172A]">{rev.identity}</div>
                      )}
                      <div className="mt-0.5 font-mono text-[11px] font-semibold text-[#0F172A]">
                        {rev.roleOrEntitlement}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                        {rev.application} · {rev.accessType} · Risk: {rev.risk}
                      </div>
                    </td>

                    <td className="min-w-[230px] px-4 py-3.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-700">
                          {rev.workflowCode}
                        </span>
                        <span className="font-semibold text-[#0F172A]">{rev.workflowType}</span>
                      </div>
                      <div className="mt-1.5 space-y-1">
                        {rev.workflowStages.map((st, idx) => (
                          <div
                            key={`${rev.id}-st-${idx}`}
                            className="flex items-center gap-1.5 font-mono text-[10px]"
                          >
                            <span
                              className={cn(
                                'h-1.5 w-1.5 shrink-0 rounded-full',
                                st.status === 'Completed'
                                  ? 'bg-emerald-500'
                                  : st.status === 'Active'
                                    ? 'bg-[#0EA5E9]'
                                    : 'bg-slate-300'
                              )}
                            />
                            <span className="font-bold text-slate-700">{st.step}:</span>
                            <span className="text-slate-600">{st.approverRole}</span>
                            <span className="text-slate-400">({st.assignee})</span>
                            <span
                              className={cn(
                                'rounded px-1 text-[9px] font-semibold',
                                st.status === 'Completed'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : st.status === 'Active'
                                    ? 'bg-sky-50 text-[#0284C7]'
                                    : 'bg-slate-100 text-slate-500'
                              )}
                            >
                              {st.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-[#0F172A]">{responder}</div>
                      <div className="mt-1 flex items-center gap-1.5">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                            rev.decision === 'Approved'
                              ? 'bg-emerald-50 text-emerald-700'
                              : rev.decision === 'Revoked'
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-amber-50 text-amber-800'
                          )}
                        >
                          Answered: {rev.decision}
                        </span>
                      </div>
                      <div className="mt-1 font-mono text-[10px] text-slate-400">
                        {rev.decidedAt
                          ? `Decided ${rev.decidedAt}`
                          : `Triggered ${rev.triggeredAt}`}
                      </div>
                    </td>

                    <td className="px-4 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold',
                          rev.decision === 'Approved'
                            ? 'bg-emerald-100 text-emerald-800'
                            : rev.decision === 'Revoked'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-slate-100 text-slate-600'
                        )}
                      >
                        {rev.decision === 'Approved' && <CheckCircle2 className="h-3 w-3" />}
                        {rev.decision === 'Revoked' && <XCircle className="h-3 w-3" />}
                        <span>{outcomeLabel}</span>
                      </span>
                      {rev.provisioningOutcome && (
                        <div className="mt-1 font-mono text-[10px] text-slate-500">
                          {rev.provisioningOutcome}
                        </div>
                      )}
                      {rev.decision === 'Pending' && (
                        <div className="mt-2 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => decideReviewItem(rev.id, 'Approved')}
                            className="cursor-pointer rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-emerald-700"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            onClick={() => decideReviewItem(rev.id, 'Revoked')}
                            className="cursor-pointer rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-700"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </td>

                    <td className="max-w-xs px-4 py-3.5 text-slate-600">
                      <p className="leading-relaxed">{explanation}</p>
                      <div className="mt-1 font-mono text-[10px] text-slate-400">
                        Signal: {rev.usageSignal}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Access Marketplace Requests & Leave Delegation Report                   */
/* -------------------------------------------------------------------------- */

export function AccessRequestsReport({
  needle,
  appFilter = 'All',
}: {
  needle: string;
  appFilter?: string;
}) {
  const accessRequests = useDemoStore((s) => s.accessRequests);
  const leaveDelegation = useDemoStore((s) => s.leaveDelegation);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = accessRequests.filter((r) => {
    if (appFilter !== 'All' && r.application !== appFilter) return false;
    if (!needle) return true;
    return `${r.requestCode} ${r.targetPersonName} ${r.requestedByName} ${r.resourceName} ${r.application} ${r.status} ${r.motivation}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="space-y-4">
      {/* Active Leave Delegation Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs shadow-xs">
        <div className="flex items-center gap-2">
          <Plane className="h-4 w-4 text-indigo-600" />
          <div>
            <span className="font-semibold text-[#0F172A]">Out-of-Office Leave Delegation: </span>
            {leaveDelegation.enabled ? (
              <span className="text-indigo-700">
                Active — <strong>{leaveDelegation.delegatorName}</strong> delegated to{' '}
                <strong>{leaveDelegation.standInName}</strong> ({leaveDelegation.startDate} →{' '}
                {leaveDelegation.endDate})
              </span>
            ) : (
              <span className="text-slate-500">Not currently enabled</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('my-tasks')}
          className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
        >
          <span>My Tasks &amp; Delegation</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div>
            <h2 className="font-heading text-sm font-bold text-[#0F172A]">
              Access Marketplace Requests &amp; Multi-Step Approval Report
            </h2>
            <p className="text-xs text-slate-500">
              End-to-end audit of self-service requests, target account types (Standard vs Admin), SoD checks, approver stages, escalations, and motivation.
            </p>
          </div>
          <span className="font-mono text-[11px] font-semibold text-slate-500">
            {filtered.length} requests
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Request &amp; Target Identity</th>
                <th className="px-4 py-3">Resource &amp; Account</th>
                <th className="px-4 py-3">Approval Stages</th>
                <th className="px-4 py-3">SoD &amp; Dates</th>
                <th className="px-4 py-3">Outcome &amp; Motivation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((req) => (
                <tr key={req.id} className="align-top hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {req.requestCode}
                      </span>
                      <span className="font-semibold text-[#0F172A]">{req.targetPersonName}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      Requested by {req.requestedByName} · {req.submittedAt}
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">{req.resourceName}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {req.application} · {req.selectedAccountName} ({req.selectedAccountKind})
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="space-y-1 font-mono text-[10px]">
                      {req.stages.map((st, idx) => (
                        <div key={`${req.id}-st-${idx}`} className="flex items-center gap-1">
                          <span className="font-bold text-slate-700">{idx + 1}.</span>
                          <span>{st.approverName}</span>
                          <span className="text-slate-400">({st.status})</span>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 font-mono text-[10px]">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-bold',
                        req.sodStatus === 'Clean'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      )}
                    >
                      {req.sodStatus}
                    </span>
                    <div className="mt-1 text-slate-500">
                      {req.activationDate} → {req.deactivationDate ?? 'Indefinite'}
                    </div>
                    {req.escalatedCount > 0 && (
                      <div className="text-amber-700">Escalated {req.escalatedCount}x</div>
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3.5">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                        req.status === 'Approved & Provisioned'
                          ? 'bg-emerald-50 text-emerald-700'
                          : req.status === 'Rejected'
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-amber-50 text-amber-800'
                      )}
                    >
                      {req.status}
                    </span>
                    <p className="mt-1 text-[11px] text-slate-600">{req.motivation}</p>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. Governance Assurance Controls & Violations Report                       */
/* -------------------------------------------------------------------------- */

export function GovernanceAssuranceReport({ needle }: { needle: string }) {
  const governanceControls = useDemoStore((s) => s.governanceControls);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const violationsFlat = useMemo(() => {
    return governanceControls
      .flatMap((ctrl) =>
        ctrl.violations.map((v) => ({
          controlCode: ctrl.code,
          controlName: ctrl.name,
          domain: ctrl.domain,
          severity: ctrl.severity,
          ...v,
        }))
      )
      .filter((row) => {
        if (!needle) return true;
        return `${row.controlCode} ${row.controlName} ${row.objectName} ${row.detail} ${row.remediationOutcome ?? ''}`
          .toLowerCase()
          .includes(needle);
      });
  }, [governanceControls, needle]);

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0EA5E9]" />
            <div>
              <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                Governance Assurance Controls Posture ({governanceControls.length} Controls)
              </h2>
              <p className="text-xs text-slate-500">
                Preventative &amp; Detective enforcement status and open vs. remediated violation counts.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('governance-assurance')}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
          >
            <span>Open Governance Assurance</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Control</th>
                <th className="px-4 py-3">Domain &amp; Severity</th>
                <th className="px-4 py-3">Enforcement Levels</th>
                <th className="px-4 py-3">Evaluated</th>
                <th className="px-4 py-3 text-right">Posture</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {governanceControls.map((ctrl) => {
                const open = ctrl.detectiveEnabled
                  ? ctrl.violations.filter((v) => !v.resolved).length
                  : 0;
                return (
                  <tr key={ctrl.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                          {ctrl.code}
                        </span>
                        <span className="font-semibold text-[#0F172A]">{ctrl.name}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{ctrl.description}</div>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {ctrl.domain} · {ctrl.severity}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10px]">
                      <span
                        className={cn(
                          'mr-1.5 rounded px-1.5 py-0.5 font-semibold',
                          ctrl.preventativeEnabled
                            ? 'bg-sky-50 text-[#0284C7]'
                            : 'bg-slate-100 text-slate-400'
                        )}
                      >
                        Prev: {ctrl.preventativeEnabled ? 'ON' : 'OFF'}
                      </span>
                      <span
                        className={cn(
                          'rounded px-1.5 py-0.5 font-semibold',
                          ctrl.detectiveEnabled
                            ? 'bg-indigo-50 text-indigo-700'
                            : 'bg-slate-100 text-slate-400'
                        )}
                      >
                        Det: {ctrl.detectiveEnabled ? 'ON' : 'OFF'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                      {ctrl.totalEvaluated.toLocaleString()} {ctrl.evaluatedUnit}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={cn(
                          'rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold',
                          open > 0
                            ? 'bg-rose-50 text-rose-700'
                            : 'bg-emerald-50 text-emerald-700'
                        )}
                      >
                        {open > 0 ? `${open} Open Violation(s)` : 'Compliant'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Flattened Violations & Remediation Ledger */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-3">
          <h3 className="font-heading text-xs font-bold text-[#0F172A] uppercase">
            Detailed Governance Control Violations &amp; Remediation Evidence ({violationsFlat.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Control</th>
                <th className="px-4 py-2.5">Affected Object</th>
                <th className="px-4 py-2.5">Finding Detail</th>
                <th className="px-4 py-2.5">State &amp; Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {violationsFlat.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono text-[10px] font-bold text-[#0284C7]">
                    {v.controlCode}
                  </td>
                  <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                    {v.objectName}{' '}
                    <span className="font-mono text-[10px] font-normal text-slate-400">
                      ({v.objectType})
                    </span>
                  </td>
                  <td className="max-w-md px-4 py-2.5 text-slate-600">{v.detail}</td>
                  <td className="px-4 py-2.5 font-mono text-[10px]">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-bold',
                        v.resolved
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-50 text-rose-700'
                      )}
                    >
                      {v.resolved ? 'Resolved' : 'Open'}
                    </span>
                    {v.remediationOutcome && (
                      <div className="mt-0.5 text-slate-500">{v.remediationOutcome}</div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. License SKU Inventory & Licensed Identities by Type Report              */
/* -------------------------------------------------------------------------- */

export function LicenseInventoryReport({ needle }: { needle: string }) {
  const licenseSkus = useDemoStore((s) => s.licenseSkus);
  const birthrights = useDemoStore((s) => s.birthrights);
  const people = useDemoStore((s) => s.people);
  const nonHumans = useDemoStore((s) => s.nonHumans);
  const currency = useDemoStore((s) => s.platformConfig.governance.currencySymbol);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const evaluations = useMemo(
    () =>
      evaluateSkuBirthrightDemand(licenseSkus, birthrights, people).filter((ev) => {
        if (!needle) return true;
        return `${ev.sku.name} ${ev.sku.skuCode} ${ev.sku.vendor} ${ev.status}`
          .toLowerCase()
          .includes(needle);
      }),
    [licenseSkus, birthrights, people, needle]
  );

  const byType = useMemo(
    () => computeLicensedIdentitiesByType(licenseSkus, people, nonHumans),
    [licenseSkus, people, nonHumans]
  );

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-[#0EA5E9]" />
            <div>
              <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                License Consumption &amp; Birthright Capacity Report (Per SKU)
              </h2>
              <p className="text-xs text-slate-500">
                Purchased vs. consumed seats per SKU, projected Birthright overruns, and monthly spend in {currency}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('licenses')}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
          >
            <span>Manage Licenses</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Consumed / Purchased</th>
                <th className="px-4 py-3">Birthright Demand</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Monthly Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {evaluations.map((ev) => (
                <tr key={ev.sku.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#0F172A]">{ev.sku.name}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {ev.sku.skuCode} · {ev.sku.vendor} · {currency}
                      {ev.sku.monthlyCostZar.toLocaleString()}/seat
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    <strong>{ev.sku.consumed.toLocaleString()}</strong> /{' '}
                    {ev.sku.totalPurchased.toLocaleString()} ({ev.utilizationPct}%)
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px]">
                    {ev.birthrightProjectedSeats > 0
                      ? `+${ev.birthrightProjectedSeats} (${ev.contributingRules.map((r) => r.ruleCode).join(', ')})`
                      : '0'}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                        ev.exceedsPool
                          ? 'bg-rose-100 text-rose-700'
                          : ev.status === 'Near Limit'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                      )}
                    >
                      {ev.exceedsPool ? `Exceeds by ${ev.shortfallSeats}` : ev.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F172A]">
                    {currency}
                    {(ev.sku.consumed * ev.sku.monthlyCostZar).toLocaleString()}/mo
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Licensed Identities by Identity Type */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-3">
          <h3 className="font-heading text-xs font-bold text-[#0F172A] uppercase">
            Total Licensed Identities by Type ({byType.totalUniqueLicensedIdentities.toLocaleString()} Unique Identities)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Identity Type</th>
                <th className="px-4 py-2.5">Licensed Identities</th>
                <th className="px-4 py-2.5">Share</th>
                <th className="px-4 py-2.5">Total SKU Seats</th>
                <th className="px-4 py-2.5 text-right">Monthly Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byType.rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-semibold text-[#0F172A]">{row.identityType}</td>
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0284C7]">
                    {row.licensedIdentitiesCount.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">{row.sharePct}%</td>
                  <td className="px-4 py-2.5 font-mono text-slate-600">
                    {row.totalSeatsConsumed.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#0F172A]">
                    {currency}
                    {row.monthlySpendZar.toLocaleString()}/mo
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. Active Directory Structural Governance & OU Policies Report             */
/* -------------------------------------------------------------------------- */

export function AdStructuralReport({ needle }: { needle: string }) {
  const adOus = useDemoStore((s) => s.adOus);
  const ouAssignmentPolicies = useDemoStore((s) => s.ouAssignmentPolicies);
  const manualOuOverrides = useDemoStore((s) => s.manualOuOverrides);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filteredOus = adOus.filter((ou) => {
    if (!needle) return true;
    return `${ou.name} ${ou.distinguishedName} ${ou.objectGuid} ${ou.governanceState} ${ou.businessOwner ?? ''}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <FolderTree className="h-4 w-4 text-[#0EA5E9]" />
            <div>
              <h2 className="font-heading text-sm font-bold text-[#0F172A]">
                Active Directory Organizational Units &amp; Structural Drift Report ({filteredOus.length})
              </h2>
              <p className="text-xs text-slate-500">
                Full objectGUID-correlated OU inventory, ownership, delegated ACL risk, and compliance flags.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('ad-structural-governance')}
            className="inline-flex cursor-pointer items-center gap-1 font-mono text-[11px] font-semibold text-[#0284C7] hover:underline"
          >
            <span>Open AD Structural Gov</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">OU &amp; DN / objectGUID</th>
                <th className="px-4 py-3">Governance State</th>
                <th className="px-4 py-3">Business Owner &amp; Custodian</th>
                <th className="px-4 py-3">Objects &amp; Risk</th>
                <th className="px-4 py-3">Drift / Compliance Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOus.map((ou) => (
                <tr key={ou.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-[#0F172A]">{ou.name}</div>
                    <div className="max-w-xs truncate font-mono text-[10px] text-[#0284C7]">
                      {ou.distinguishedName}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400">
                      GUID: {ou.objectGuid}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                        ou.governanceState === 'Managed'
                          ? 'bg-emerald-50 text-emerald-700'
                          : ou.governanceState === 'Discovered'
                            ? 'bg-sky-50 text-[#0284C7]'
                            : 'bg-rose-50 text-rose-700'
                      )}
                    >
                      {ou.governanceState}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-[#0F172A]">
                      {ou.businessOwner ?? <span className="font-mono text-rose-600">Unassigned</span>}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {ou.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[10px]">
                    <div>
                      {ou.childCounts.users}u · {ou.childCounts.groups}g · {ou.childCounts.computers}c
                    </div>
                    <div className="font-bold text-slate-700">Risk {ou.riskScore}/100</div>
                  </td>
                  <td className="max-w-xs px-4 py-3 text-[11px] text-slate-600">
                    {ou.complianceFlags.length > 0
                      ? ou.complianceFlags.join(' · ')
                      : 'Compliant — No drift or ACL issues'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* OU Assignment Policies & Overrides Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-heading text-xs font-bold text-[#0F172A] uppercase">
            OU Assignment Policies ({ouAssignmentPolicies.length})
          </div>
          <div className="mt-2.5 space-y-2 text-xs">
            {ouAssignmentPolicies.map((pol) => (
              <div
                key={pol.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2"
              >
                <div>
                  <span className="mr-1.5 font-mono text-[10px] font-bold text-[#0284C7]">
                    {pol.code}
                  </span>
                  <span className="font-semibold text-[#0F172A]">{pol.name}</span>
                  <div className="font-mono text-[10px] text-slate-500">
                    → {pol.targetOuShort} · Priority {pol.priority}
                  </div>
                </div>
                <span className="font-mono text-[10px] font-bold text-slate-600">
                  {pol.simulationBaseline.matchedCount} matched
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="font-heading text-xs font-bold text-[#0F172A] uppercase">
            Approved Manual OU Override Exceptions ({manualOuOverrides.length})
          </div>
          <div className="mt-2.5 space-y-2 text-xs">
            {manualOuOverrides.map((ov) => (
              <div
                key={ov.id}
                className="rounded-xl border border-amber-200/80 bg-amber-50/40 px-3 py-2"
              >
                <div className="flex items-center justify-between font-semibold text-[#0F172A]">
                  <span>
                    {ov.approvalReference} · {ov.identityName}
                  </span>
                  <span className="font-mono text-[10px] text-amber-800">{ov.status}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1 font-mono text-[10px] text-slate-600">
                  <span>{ov.normalPolicyOuShort}</span>
                  <ArrowRight className="h-3 w-3" />
                  <strong className="text-amber-900">{ov.overrideTargetShort}</strong>
                </div>
                <div className="mt-0.5 text-[10px] text-slate-500">
                  Approved by {ov.approvedBy} · Expires {ov.expiresOn}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 6. Predicted Leavers, Orphan Adoptions & Onboarding Report                 */
/* -------------------------------------------------------------------------- */

export function LifecycleAdoptionsReport({ needle }: { needle: string }) {
  const predictedLeavers = useDemoStore((s) => s.predictedLeavers);
  const adoptionRecords = useDemoStore((s) => s.adoptionRecords);
  const contractorRequests = useDemoStore((s) => s.contractorRequests);
  const entitlementRequests = useDemoStore((s) => s.entitlementRequests);
  const currency = useDemoStore((s) => s.platformConfig.governance.currencySymbol);

  const filteredLeavers = predictedLeavers.filter((l) => {
    if (!needle) return true;
    return `${l.identityName} ${l.employeeNumber} ${l.department} ${l.predictionSource} ${l.status}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="space-y-4">
      {/* Predicted Future Leavers */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Predicted / Future Leavers &amp; Calculated Offboarding Impact ({filteredLeavers.length})
          </h2>
          <p className="text-xs text-slate-500">
            Scheduled terminations &amp; contractor expiries with calculated account disables, role revokes, license reclaims, and handoffs.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Identity</th>
                <th className="px-4 py-2.5">Exit Date &amp; Source</th>
                <th className="px-4 py-2.5">Calculated Changes</th>
                <th className="px-4 py-2.5">License Reclaim</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLeavers.map((l) => {
                const savings = l.calculatedChanges.reduce(
                  (s, c) => s + (c.monthlySavingsZar ?? 0),
                  0
                );
                return (
                  <tr key={l.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-[#0F172A]">
                      {l.identityName}{' '}
                      <span className="font-mono text-[10px] font-normal text-slate-400">
                        ({l.employeeNumber})
                      </span>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px] text-slate-600">
                      {l.scheduledExitDate} (in {l.daysUntilExit}d) · {l.predictionSource}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] font-bold text-[#0284C7]">
                      {l.calculatedChanges.length} calculated actions
                    </td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-emerald-700">
                      {currency}
                      {savings.toLocaleString()}/mo
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[10px]">{l.status}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Orphaned Account Adoption Provenance Ledger */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-3">
          <UserCheck className="h-4 w-4 text-[#0EA5E9]" />
          <h3 className="font-heading text-xs font-bold text-[#0F172A] uppercase">
            Orphaned Account Adoption Provenance Ledger ({adoptionRecords.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Ref</th>
                <th className="px-4 py-2.5">Action &amp; Classification</th>
                <th className="px-4 py-2.5">Original Account &amp; Source</th>
                <th className="px-4 py-2.5">Target Identity &amp; Authoritative Source</th>
                <th className="px-4 py-2.5">Adopted By &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {adoptionRecords.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0284C7]">
                    {rec.approvalReference}
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-[#0F172A]">{rec.actionKind}</span>
                    <div className="text-[10px] text-slate-500">{rec.classification}</div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px]">
                    {rec.originalAccountName} ({rec.originalSource})
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-[#0F172A]">{rec.targetIdentityName}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      Auth: {rec.authoritativeSource}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px]">
                    {rec.adoptedBy} ({rec.adoptionDate}) · <strong>{rec.status}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Onboarding Requests Summary */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 text-xs shadow-xs">
        <div className="font-heading text-xs font-bold text-[#0F172A] uppercase">
          Guided Onboarding Audit ({contractorRequests.length} Contractors · {entitlementRequests.length} Entitlements)
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {contractorRequests.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2"
            >
              <div>
                <div className="font-semibold text-[#0F172A]">
                  {c.requestCode} · {c.firstName} {c.lastName}
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  {c.vendorCompany} · Sponsor: {c.sponsorName}
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-[#0284C7]">{c.status}</span>
            </div>
          ))}
          {entitlementRequests.map((e) => (
            <div
              key={e.id}
              className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2"
            >
              <div>
                <div className="font-semibold text-[#0F172A]">
                  {e.requestCode} · {e.entitlementName}
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  {e.application} · Owner: {e.owner}
                </div>
              </div>
              <span className="font-mono text-[10px] font-bold text-[#0284C7]">{e.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 7. Role Mining, Non-Human IDs & Operations Telemetry Report                */
/* -------------------------------------------------------------------------- */

export function RoleMiningOpsReport({ needle }: { needle: string }) {
  const minedRoles = useDemoStore((s) => s.minedRoles);
  const miningOutliers = useDemoStore((s) => s.miningOutliers);
  const provisioningJobs = useDemoStore((s) => s.provisioningJobs);
  const importRuns = useDemoStore((s) => s.importRuns);
  const emailNotifications = useDemoStore((s) => s.emailNotifications);

  const filteredJobs = provisioningJobs
    .filter((j) =>
      !needle
        ? true
        : `${j.jobCode} ${j.identity} ${j.entitlementOrRole} ${j.application} ${j.operation} ${j.status}`
            .toLowerCase()
            .includes(needle)
    )
    .slice(0, 12);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Role Mining Recommendations & Outliers */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 font-heading text-xs font-bold text-[#0F172A] uppercase">
            <Sparkles className="h-3.5 w-3.5 text-[#0EA5E9]" />
            <span>
              Role Mining Discovery ({minedRoles.length} Clusters · {miningOutliers.length} Outliers)
            </span>
          </div>
          <div className="mt-2.5 space-y-2 text-xs">
            {minedRoles.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">
                    {r.code} · {r.suggestedRoleName}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {r.matchedIdentitiesCount} identities · {r.entitlements.length} entitlements ·{' '}
                    {r.confidenceScore}% confidence
                  </div>
                </div>
                <span className="rounded-full bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Email & Import Runs Telemetry */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 font-heading text-xs font-bold text-[#0F172A] uppercase">
            <Mail className="h-3.5 w-3.5 text-[#0EA5E9]" />
            <span>
              Connector Imports ({importRuns.length}) &amp; Email Logs ({emailNotifications.length})
            </span>
          </div>
          <div className="mt-2.5 space-y-2 text-xs">
            {importRuns.map((imp) => (
              <div
                key={imp.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] px-3 py-2"
              >
                <div>
                  <div className="font-semibold text-[#0F172A]">
                    {imp.runCode} · {imp.system}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {imp.recordsRead} read · {imp.created} created · {imp.updated} updated
                  </div>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 font-mono text-[10px] font-bold',
                    imp.status === 'Failed'
                      ? 'bg-rose-50 text-rose-700'
                      : 'bg-emerald-50 text-emerald-700'
                  )}
                >
                  {imp.status}
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between rounded-xl border border-sky-100 bg-sky-50/40 px-3 py-2 font-mono text-[10px]">
              <span className="font-semibold text-[#0F172A]">
                Email Delivery Health (Master Template Inherited)
              </span>
              <span className="font-bold text-[#0284C7]">
                {emailNotifications.filter((e) => e.status === 'Delivered').length}/
                {emailNotifications.length} Delivered
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Provisioning Engine Execution Report */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[#0EA5E9]" />
            <h3 className="font-heading text-xs font-bold text-[#0F172A] uppercase">
              Provisioning Engine Operations Report (Latest {filteredJobs.length} of {provisioningJobs.length})
            </h3>
          </div>
          {provisioningJobs.some((j) => j.status === 'Failed') && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-rose-600">
              <AlertTriangle className="h-3 w-3" /> Failed jobs require retry
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-2.5">Job</th>
                <th className="px-4 py-2.5">Identity / Target</th>
                <th className="px-4 py-2.5">System &amp; Operation</th>
                <th className="px-4 py-2.5">Trigger</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredJobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-2.5 font-mono font-bold text-[#0284C7]">
                    {job.jobCode}
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="font-semibold text-[#0F172A]">{job.identity}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {job.entitlementOrRole}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px]">
                    {job.application} · <strong>{job.operation}</strong>
                  </td>
                  <td className="max-w-xs truncate px-4 py-2.5 text-slate-600">
                    {job.triggeredBy}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[10px] font-bold">{job.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 8. Computers, Owners, AD Groups & Standing Local Admins Report             */
/* -------------------------------------------------------------------------- */

export function ComputersGovernanceReport({ needle }: { needle: string }) {
  const computers = useDemoStore((s) => s.computers);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const filtered = computers.filter((c) => {
    if (!needle) return true;
    return `${c.hostname} ${c.samAccountName} ${c.computerKind} ${c.osVersion} ${c.businessOwner ?? 'Unowned'} ${c.ouShort} ${c.adGroupMemberships.map((g) => g.groupName).join(' ')} ${c.localAdmins.map((la) => la.principalName).join(' ')}`
      .toLowerCase()
      .includes(needle);
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-3.5">
        <div>
          <h2 className="font-heading text-sm font-bold text-[#0F172A]">
            Computer Identities, Owners, AD Group Memberships &amp; Local Admins Report
          </h2>
          <p className="text-xs text-slate-500">
            Audit-ready inventory of Machine NHIs showing ownership accountability (GA-CTRL-08), AD computer groups, standing Local Administrator drift (GA-CTRL-09), Windows LAPS status, and Computer SoDs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('computers')}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
        >
          <span>Manage Computers</span>
          <ArrowUpRight className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] tracking-wider text-slate-500 uppercase">
            <tr>
              <th className="px-4 py-3">Computer Identity</th>
              <th className="px-4 py-3">Owner &amp; Custodian</th>
              <th className="px-4 py-3">AD Group Memberships</th>
              <th className="px-4 py-3">Active Local Administrators</th>
              <th className="px-4 py-3 text-right">LAPS &amp; Posture</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 align-top">
            {filtered.map((c) => {
              const activeLa = c.localAdmins.filter((la) => la.status === 'Active');
              const standingLa = activeLa.filter(
                (la) => la.grantMethod === 'Standing Direct (Drift)'
              );
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="font-mono font-bold text-[#0F172A]">{c.samAccountName}</div>
                    <div className="text-[11px] text-slate-500">
                      {c.computerKind} · {c.osVersion}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">{c.ouShort}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-[#0F172A]">
                      {c.businessOwner ?? (
                        <span className="text-rose-600">Unowned (GA-CTRL-08)</span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      Custodian: {c.technicalCustodian ?? 'Unassigned'}
                    </div>
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px] text-slate-600">
                    {c.adGroupMemberships
                      .map((g) => `${g.groupName}${g.reconciled ? '' : ' [DRIFT]'}`)
                      .join(', ')}
                  </td>
                  <td className="max-w-xs px-4 py-3.5 font-mono text-[10px]">
                    {activeLa.length === 0 ? (
                      <span className="text-emerald-700">Zero Standing Local Admins</span>
                    ) : (
                      activeLa.map((la) => (
                        <div
                          key={la.id}
                          className={
                            la.grantMethod === 'Standing Direct (Drift)'
                              ? 'font-bold text-rose-700'
                              : 'text-slate-600'
                          }
                        >
                          • {la.principalName} ({la.grantMethod})
                        </div>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="font-mono text-[10px] font-bold text-[#0284C7]">
                      LAPS: {c.lapsEnabled ? 'ON' : 'OFF'} · Risk {c.riskScore}/100
                    </div>
                    {standingLa.length > 0 && (
                      <div className="mt-0.5 font-mono text-[9px] font-bold text-rose-600">
                        {standingLa.length} Standing Drift
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

