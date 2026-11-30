import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Cpu,
  GitBranch,
  Play,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { evaluateBirthrightMatches } from '@/data/demoSampleData';
import { Switch } from '@/components/ui/Primitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

/* ========================================================================== */
/* TAB 3: POLICY IMPACT SIMULATION & LIFECYCLE WORKFLOWS                      */
/* ========================================================================== */

export function LifecycleSimulationAndWorkflowsTab() {
  const people = useDemoStore((s) => s.people);
  const lifecycleWorkflows = useDemoStore((s) => s.lifecycleWorkflows);
  const toggleLifecycleWorkflow = useDemoStore((s) => s.toggleLifecycleWorkflow);
  const setActiveSection = useDemoStore((s) => s.setActiveSection);

  const [simPolicyName, setSimPolicyName] = useState('Finance Department Access Policy');
  const [simDept, setSimDept] = useState<'Finance' | 'Engineering' | 'Security' | 'Operations' | 'Any'>('Finance');
  const [simCompany, setSimCompany] = useState<'Company A' | 'Company B' | 'All Entities'>('Company A');
  const [simEmpType, setSimEmpType] = useState<'Permanent' | 'Contractor' | 'Any'>('Permanent');
  const [simTargetRole, setSimTargetRole] = useState('Finance Controller & SAP AP Baseline');
  const [dryRunOnly, setDryRunOnly] = useState(true);
  const [simRunCount, setSimRunCount] = useState(1);

  const simulation = useMemo(() => {
    const baseByDept: Record<string, { matched: number; added: number; removed: number; conflicts: number }> = {
      Finance: { matched: 142, added: 38, removed: 12, conflicts: 4 },
      Engineering: { matched: 264, added: 52, removed: 19, conflicts: 2 },
      Security: { matched: 68, added: 11, removed: 3, conflicts: 1 },
      Operations: { matched: 190, added: 27, removed: 9, conflicts: 3 },
      Any: { matched: 664, added: 128, removed: 43, conflicts: 6 },
    };
    const raw = baseByDept[simDept] ?? baseByDept.Finance;
    const companyScale = simCompany === 'All Entities' ? 1.35 : simCompany === 'Company B' ? 0.72 : 1;
    const typeScale = simEmpType === 'Contractor' ? 0.28 : simEmpType === 'Any' ? 1.15 : 1;
    const matched = Math.max(4, Math.round(raw.matched * companyScale * typeScale));
    const added = Math.max(1, Math.round(raw.added * companyScale * typeScale));
    const removed = Math.max(0, Math.round(raw.removed * companyScale * typeScale));
    const conflicts = Math.max(0, Math.round(raw.conflicts * companyScale * typeScale));

    const matchedPeople = people.filter((p) => {
      if (simDept !== 'Any' && !p.department.toLowerCase().includes(simDept.toLowerCase())) {
        return false;
      }
      if (simEmpType === 'Permanent' && p.type !== 'Employee') return false;
      if (simEmpType === 'Contractor' && p.type !== 'Contractor') return false;
      return true;
    });

    return { matched, added, removed, conflicts, matchedPeople };
  }, [simDept, simCompany, simEmpType, people, simRunCount]);

  return (
    <div className="space-y-5">
      {/* POLICY IMPACT & BULK LIFECYCLE SIMULATION */}
      <div className="rounded-2xl border border-sky-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
              <Sparkles className="h-3 w-3" />
              <span>Policy Impact &amp; Bulk Lifecycle Simulation</span>
            </div>
            <h2 className="mt-1.5 font-heading text-base font-bold text-[#0F172A]">
              Simulate Lifecycle &amp; Assignment Policies Before Activation
            </h2>
            <p className="text-xs text-slate-500">
              Evaluate policy conditions across your workforce in Dry-Run mode to preview exact access grants, revocations, and rule conflicts with zero provisioning side effects.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs">
            <span className="font-mono text-[10px] font-bold text-slate-600 uppercase">
              Dry-Run Only (No Provisioning)
            </span>
            <Switch.Root
              checked={dryRunOnly}
              onCheckedChange={setDryRunOnly}
              className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
            >
              <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
            </Switch.Root>
          </div>
        </div>

        {/* Interactive Policy Filter Builder */}
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12">
          <div className="sm:col-span-3">
            <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
              Policy Name
            </label>
            <input
              type="text"
              value={simPolicyName}
              onChange={(e) => setSimPolicyName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
              Department =
            </label>
            <select
              value={simDept}
              onChange={(e) => setSimDept(e.target.value as typeof simDept)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
            >
              <option value="Finance">Finance</option>
              <option value="Engineering">Engineering</option>
              <option value="Security">Security</option>
              <option value="Operations">Operations</option>
              <option value="Any">Any Department</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
              AND Company =
            </label>
            <select
              value={simCompany}
              onChange={(e) => setSimCompany(e.target.value as typeof simCompany)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
            >
              <option value="Company A">Company A</option>
              <option value="Company B">Company B</option>
              <option value="All Entities">All Entities</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
              AND Type =
            </label>
            <select
              value={simEmpType}
              onChange={(e) => setSimEmpType(e.target.value as typeof simEmpType)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
            >
              <option value="Permanent">Permanent</option>
              <option value="Contractor">Contractor</option>
              <option value="Any">Any Type</option>
            </select>
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="button"
              onClick={() => setSimRunCount((c) => c + 1)}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0EA5E9]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>Run Impact Simulation</span>
            </button>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
            Target Role / Assignment:
          </span>
          <input
            type="text"
            value={simTargetRole}
            onChange={(e) => setSimTargetRole(e.target.value)}
            className="w-72 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#0284C7]"
          />
          <span className="font-mono text-[10px] text-emerald-700">
            Simulation #{simRunCount} · {dryRunOnly ? 'Safe Dry-Run' : 'Ready to Commit'}
          </span>
        </div>

        {/* Simulation KPI Impact Cards */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
            <div className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
              Identities Matched
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-[#0F172A]">
              {simulation.matched}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
            <div className="font-mono text-[10px] font-semibold text-emerald-700 uppercase">
              New Assignments
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-emerald-700">
              +{simulation.added}
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-4">
            <div className="font-mono text-[10px] font-semibold text-amber-700 uppercase">
              Assignments Removed
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-amber-700">
              -{simulation.removed}
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
            <div className="font-mono text-[10px] font-semibold text-rose-700 uppercase">
              Potential Conflicts
            </div>
            <div className="mt-1 font-display text-2xl font-extrabold text-rose-600">
              {simulation.conflicts}
            </div>
          </div>
        </div>

        {/* Plain-English Simulation Results Summary */}
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs lg:col-span-6">
            <div className="flex items-center justify-between">
              <span className="font-heading font-bold text-[#0F172A]">
                Expected Changes — {simPolicyName}
              </span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                Ready
              </span>
            </div>
            <ul className="mt-2.5 space-y-1.5 text-slate-700">
              <li>
                • <strong>{simulation.added} identities</strong> receive <em>{simTargetRole}</em>.
              </li>
              <li>
                • <strong>{simulation.removed} identities</strong> lose access to their previous department role.
              </li>
              <li>
                • <strong>{simulation.conflicts} identities</strong> have conflicting assignment or SoD rules flagged for review prior to provisioning.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs lg:col-span-6">
            <div className="font-heading font-bold text-[#0F172A]">
              Sample Matched Live Identities ({simulation.matchedPeople.length} in Demo Directory)
            </div>
            <div className="mt-2 space-y-1.5">
              {simulation.matchedPeople.length === 0 ? (
                <div className="text-slate-500">
                  No direct sample directory person matches this narrow filter — enterprise projection ({simulation.matched} identities) still evaluated.
                </div>
              ) : (
                simulation.matchedPeople.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-1.5"
                  >
                    <div>
                      <span className="font-semibold text-[#0F172A]">{p.name}</span>{' '}
                      <span className="font-mono text-[10px] text-slate-400">
                        ({p.employeeNumber} · {p.department})
                      </span>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                      + Grant Role
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* LIFECYCLE WORKFLOWS & ORCHESTRATION */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h3 className="font-heading text-sm font-bold text-[#0F172A]">
              Lifecycle Workflows &amp; Approval Orchestration ({lifecycleWorkflows.length})
            </h3>
            <p className="text-xs text-slate-500">
              {lifecycleWorkflows.filter((w) => w.active).length} active ·{' '}
              {lifecycleWorkflows.filter((w) => !w.active).length} inactive workflows orchestrated by the Workflow Engine.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveSection('workflows')}
            className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
          >
            <GitBranch className="h-3.5 w-3.5" />
            <span>Open Process++ Workflow Studio</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Workflow</th>
                <th className="px-4 py-3">Trigger &amp; Approval Routing</th>
                <th className="px-4 py-3">SLA / 30d Runs</th>
                <th className="px-4 py-3">Success Rate</th>
                <th className="px-4 py-3 text-right">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lifecycleWorkflows.map((wf) => (
                <tr key={wf.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {wf.code}
                      </span>
                      <span className="rounded-full bg-sky-50 px-2 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                        {wf.category}
                      </span>
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0F172A]">{wf.name}</div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-slate-700">{wf.triggerSummary}</div>
                    <div className="font-mono text-[10px] text-slate-500">{wf.approvalRouting}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">
                    ≤ {wf.slaHours}h · {wf.runs30d} runs
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-emerald-700">
                    {wf.successRatePct}%
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Switch.Root
                      checked={wf.active}
                      onCheckedChange={() => toggleLifecycleWorkflow(wf.id)}
                      className="relative inline-flex h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 translate-y-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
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

/* ========================================================================== */
/* TAB 4: LIFECYCLE EXPLORER, EXCEPTIONS, SLA MONITORING & EVENT REPLAY       */
/* ========================================================================== */

export function LifecycleExplorerAndMonitoringTab() {
  const people = useDemoStore((s) => s.people);
  const birthrights = useDemoStore((s) => s.birthrights);
  const provisioningJobs = useDemoStore((s) => s.provisioningJobs);
  const lifecycleExceptions = useDemoStore((s) => s.lifecycleExceptions);
  const rehireDetections = useDemoStore((s) => s.rehireDetections);
  const replayLifecycleException = useDemoStore((s) => s.replayLifecycleException);
  const approveRehireMatch = useDemoStore((s) => s.approveRehireMatch);

  const [explorerPersonId, setExplorerPersonId] = useState(people[0]?.id ?? '');

  const person = useMemo(
    () => people.find((p) => p.id === explorerPersonId) ?? people[0],
    [people, explorerPersonId]
  );

  const affectingBirthrights = useMemo(() => {
    if (!person) return [];
    return birthrights.filter((br) =>
      evaluateBirthrightMatches(br, [person]).length > 0
    );
  }, [birthrights, person]);

  const personJobs = useMemo(() => {
    if (!person) return [];
    return provisioningJobs.filter(
      (j) =>
        j.identity.toLowerCase().includes(person.name.toLowerCase()) ||
        j.identityEmail.toLowerCase() === person.email.toLowerCase()
    );
  }, [provisioningJobs, person]);

  const openExceptionsCount = lifecycleExceptions.filter(
    (e) => e.status === 'Requires Attention'
  ).length;

  return (
    <div className="space-y-5">
      {/* LIFECYCLE EXPLORER (3 CORE QUESTIONS + POLICY DEPENDENCY VIEWER) */}
      {person && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                <Search className="h-3 w-3" />
                <span>Lifecycle Explorer &amp; Policy Dependency Viewer</span>
              </div>
              <h2 className="mt-1 font-heading text-base font-bold text-[#0F172A]">
                Trace Why {person.name} Has Access &amp; Whether Every Decision Executed
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <label className="font-mono text-[10px] font-semibold text-slate-400 uppercase">
                Inspect Identity:
              </label>
              <select
                value={person.id}
                onChange={(e) => setExplorerPersonId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.employeeNumber} · {p.jmlStatus})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 4-Stage Visual Decision Lineage Chain */}
          <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-4">
            {/* Stage 1 */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                <span>1. JML Event Trigger</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 font-bold text-[#0F172A]">{person.jmlStatus} State</div>
              <p className="mt-1 text-slate-600">
                {person.changeHistory[0]?.summary ??
                  `${person.type} in ${person.department} (${person.location}).`}
              </p>
              <div className="mt-2 font-mono text-[10px] text-slate-400">
                Source: {person.changeHistory[0]?.source ?? 'Workday HRIS'}
              </div>
            </div>

            {/* Stage 2 */}
            <div className="rounded-xl border border-violet-200 bg-violet-50/30 p-3.5 text-xs">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-violet-700 uppercase">
                <span>2. Policy Dependencies</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 font-bold text-[#0F172A]">
                {affectingBirthrights.length} Active Birthright Policies
              </div>
              <ul className="mt-1 space-y-1 font-mono text-[10px] text-slate-700">
                {affectingBirthrights.slice(0, 3).map((br) => (
                  <li key={br.id}>• {br.code}: {br.name}</li>
                ))}
                {affectingBirthrights.length === 0 && (
                  <li>• Standard Baseline Policy (JML-JOIN-01)</li>
                )}
              </ul>
            </div>

            {/* Stage 3 */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-3.5 text-xs">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-indigo-700 uppercase">
                <span>3. Workflow &amp; Approval</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
              </div>
              <div className="mt-1.5 font-bold text-[#0F172A]">
                {person.jmlStatus === 'Mover'
                  ? 'WF-JML-03 · Mover SoD Gate'
                  : person.jmlStatus === 'Deactivated'
                    ? 'WF-JML-04 · 6-Step Leaver'
                    : 'WF-JML-01 · Day-1 Joiner'}
              </div>
              <p className="mt-1 text-slate-600">
                Approver: <strong>{person.manager}</strong> · Current roles: {person.roles.join(', ')}
              </p>
            </div>

            {/* Stage 4 */}
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5 text-xs">
              <div className="flex items-center justify-between font-mono text-[10px] font-bold text-emerald-700 uppercase">
                <span>4. Provisioning Proof</span>
                <Cpu className="h-3.5 w-3.5 text-emerald-600" />
              </div>
              <div className="mt-1.5 font-bold text-[#0F172A]">
                {personJobs.length > 0
                  ? `${personJobs.length} Verified Target Jobs`
                  : 'Target Systems Reconciled'}
              </div>
              <div className="mt-1 space-y-1 font-mono text-[10px] text-emerald-900">
                {personJobs.slice(0, 2).map((j) => (
                  <div key={j.id}>
                    • {j.jobCode}: {j.application} ({j.status})
                  </div>
                ))}
                {personJobs.length === 0 && (
                  <div>• AD, Entra ID &amp; M365 parity 100% verified</div>
                )}
              </div>
            </div>
          </div>

          {/* Per-Identity Lifecycle Event Timeline */}
          <div className="mt-4 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5">
            <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">
              Lifecycle Event Timeline ({person.changeHistory.length} Recorded Events)
            </div>
            <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-2">
              {person.changeHistory.slice(0, 4).map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="font-bold text-[#0284C7]">{ev.category}</span>
                    <span className="text-slate-400">{ev.timestamp}</span>
                  </div>
                  <div className="mt-0.5 text-slate-700">{ev.summary}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* REHIRE DETECTION + LIFECYCLE SLA METERS */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#0F172A]">
            <UserCheck className="h-4 w-4 text-[#0EA5E9]" />
            <span>Rehire Detection &amp; Clean Baseline Restoration</span>
          </div>
          <div className="mt-3 space-y-3">
            {rehireDetections.map((reh) => (
              <div
                key={reh.id}
                className="rounded-xl border border-sky-200/80 bg-sky-50/30 p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-[#0F172A]">{reh.identityName}</span>{' '}
                    <span className="font-mono text-[10px] text-slate-500">
                      ({reh.priorEmployeeNumber} → {reh.newEmployeeNumber})
                    </span>
                  </div>
                  {reh.status === 'Detected — Review' ? (
                    <button
                      type="button"
                      onClick={() => approveRehireMatch(reh.id)}
                      className="cursor-pointer rounded-lg bg-[#0EA5E9] px-3 py-1 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                    >
                      Approve &amp; Restore Clean Access
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> {reh.status}
                    </span>
                  )}
                </div>
                <div className="mt-1 font-mono text-[10px] text-[#0284C7]">
                  {reh.matchSignal} · Prior exit {reh.priorExitDate} · Rehire start {reh.rehireStartDate}
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg bg-white p-2 text-[11px]">
                    <span className="font-mono text-[9px] font-bold text-emerald-700 uppercase">
                      Restored Clean Roles
                    </span>
                    <div className="mt-0.5 text-slate-700">{reh.priorCleanRoles.join(' · ')}</div>
                  </div>
                  <div className="rounded-lg bg-white p-2 text-[11px]">
                    <span className="font-mono text-[9px] font-bold text-rose-700 uppercase">
                      Blocked Legacy Privileges
                    </span>
                    <div className="mt-0.5 text-slate-700">
                      {reh.blockedLegacyPrivileges.join(' · ')}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* SLA Monitoring */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#0F172A]">
            <Activity className="h-4 w-4 text-emerald-600" />
            <span>Lifecycle SLA Monitoring</span>
          </div>
          <div className="mt-3 space-y-3 text-xs">
            {[
              { label: 'Joiner Day-1 Ready SLA (< 4h)', pct: 98.4, color: 'bg-emerald-500' },
              { label: 'Mover Recalculation SLA (< 12h)', pct: 95.8, color: 'bg-[#0EA5E9]' },
              { label: 'Immediate Leaver Kill-Switch (< 5m)', pct: 100, color: 'bg-emerald-500' },
              { label: 'Standard Termination Completion', pct: 99.1, color: 'bg-indigo-500' },
            ].map((sla) => (
              <div key={sla.label}>
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-700">{sla.label}</span>
                  <span className="font-mono font-bold text-[#0F172A]">{sla.pct}%</span>
                </div>
                <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn('h-full rounded-full', sla.color)}
                    style={{ width: `${sla.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* EXCEPTIONS & EVENT REPLAY QUEUE */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-rose-600" />
            <div>
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Lifecycle Exceptions &amp; Event Replay Queue
              </h3>
              <p className="text-xs text-slate-500">
                Inspect failed, delayed, or incomplete JML actions across all engines and replay events with one click.
              </p>
            </div>
          </div>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 font-mono text-[10px] font-bold',
              openExceptionsCount > 0
                ? 'bg-rose-100 text-rose-700'
                : 'bg-emerald-50 text-emerald-700'
            )}
          >
            {openExceptionsCount} requiring attention
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">Event &amp; Identity</th>
                <th className="px-4 py-3">Engine &amp; Target</th>
                <th className="px-4 py-3">Failure Detail</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Event Replay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lifecycleExceptions.map((exc) => (
                <tr key={exc.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-[#0284C7]">{exc.eventCode}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-600">
                        {exc.category}
                      </span>
                    </div>
                    <div className="mt-0.5 font-semibold text-[#0F172A]">
                      {exc.identityName}{' '}
                      <span className="font-mono text-[10px] text-slate-400">
                        ({exc.employeeNumber})
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-slate-700">{exc.engine}</div>
                    <div className="font-mono text-[10px] text-slate-500">{exc.targetSystem}</div>
                  </td>
                  <td className="max-w-sm px-4 py-3.5">
                    <div className="text-slate-700">{exc.issue}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {exc.failedStep} · {exc.occurredAt} · Retries: {exc.retryCount}
                    </div>
                  </td>
                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-bold',
                        exc.status === 'Replayed & Resolved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-rose-100 text-rose-700'
                      )}
                    >
                      {exc.status === 'Replayed & Resolved' ? (
                        <ShieldCheck className="h-3 w-3" />
                      ) : (
                        <ShieldAlert className="h-3 w-3" />
                      )}
                      {exc.status}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    {exc.status !== 'Replayed & Resolved' ? (
                      <button
                        type="button"
                        onClick={() => replayLifecycleException(exc.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Replay Event</span>
                      </button>
                    ) : (
                      <span className="font-mono text-[10px] text-emerald-700">Verified</span>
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
