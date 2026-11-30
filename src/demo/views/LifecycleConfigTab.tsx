import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitCompare,
  History,
  RotateCcw,
  ShieldAlert,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import type { RecalculationMode } from '@/data/lifecycleCenterData';
import { Switch } from '@/components/ui/Primitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

export function LifecycleConfigTab({
  subtab,
  onSubtabChange,
}: {
  subtab: 'joiners' | 'movers' | 'leavers' | 'policies';
  onSubtabChange: (sub: 'joiners' | 'movers' | 'leavers' | 'policies') => void;
}) {
  const joinerPolicies = useDemoStore((s) => s.joinerPolicies);
  const moverScenarios = useDemoStore((s) => s.moverScenarios);
  const leaverScenarios = useDemoStore((s) => s.leaverScenarios);
  const policyVersions = useDemoStore((s) => s.policyVersions);
  const policyConflicts = useDemoStore((s) => s.policyConflicts);
  const birthrights = useDemoStore((s) => s.birthrights);

  const toggleJoinerPolicy = useDemoStore((s) => s.toggleJoinerPolicy);
  const updateJoinerPolicy = useDemoStore((s) => s.updateJoinerPolicy);
  const updateMoverScenario = useDemoStore((s) => s.updateMoverScenario);
  const toggleLeaverScenario = useDemoStore((s) => s.toggleLeaverScenario);
  const toggleLeaverStep = useDemoStore((s) => s.toggleLeaverStep);
  const resolveLifecyclePolicyConflict = useDemoStore((s) => s.resolveLifecyclePolicyConflict);
  const restoreLifecyclePolicyVersion = useDemoStore((s) => s.restoreLifecyclePolicyVersion);

  const [selectedLeaverId, setSelectedLeaverId] = useState(leaverScenarios[0]?.id ?? '');

  // Interactive Mover Change Diff Tester
  const [fromCompany, setFromCompany] = useState('Company A');
  const [toCompany, setToCompany] = useState('Company B');
  const [fromDept, setFromDept] = useState('Finance');
  const [toDept, setToDept] = useState('IT & Cloud');
  const [toTitle, setToTitle] = useState('Senior Consultant');

  const selectedLeaver =
    leaverScenarios.find((l) => l.id === selectedLeaverId) ?? leaverScenarios[0];

  const deptScenario = moverScenarios.find((m) => m.attributeWatched === 'department');
  const compScenario = moverScenarios.find((m) => m.attributeWatched === 'company');
  const titleScenario = moverScenarios.find((m) => m.attributeWatched === 'title');

  const fullRecalcTriggered =
    (fromDept !== toDept && deptScenario?.recalculationMode === 'Full Recalculation') ||
    (fromCompany !== toCompany && compScenario?.recalculationMode === 'Full Recalculation');

  return (
    <div className="space-y-4">
      {/* Sub-navigation pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'joiners', label: `Joiner Configuration (${joinerPolicies.length})`, icon: UserPlus },
            { id: 'movers', label: `Mover Change Engine (${moverScenarios.length})`, icon: GitCompare },
            { id: 'leavers', label: `Leaver Scenarios (${leaverScenarios.length})`, icon: UserMinus },
            {
              id: 'policies',
              label: `Policies, Versions & Conflicts (${policyConflicts.filter((c) => !c.resolved).length})`,
              icon: History,
            },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSubtabChange(t.id)}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all',
                subtab === t.id
                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* 1. JOINER CONFIGURATION */}
      {subtab === 'joiners' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {joinerPolicies.map((jp) => (
            <div
              key={jp.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {jp.code}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{jp.version}</span>
                    </div>
                    <h3 className="mt-1 font-heading text-sm font-bold text-[#0F172A]">
                      {jp.name}
                    </h3>
                  </div>
                  <Switch.Root
                    checked={jp.enabled}
                    onCheckedChange={() => toggleJoinerPolicy(jp.id)}
                    className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
                  >
                    <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                  </Switch.Root>
                </div>

                {/* Trigger conditions */}
                <div>
                  <div className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                    Trigger Conditions
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {jp.triggerConditions.map((tc, i) => (
                      <div
                        key={i}
                        className="flex items-center gap-1.5 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px]"
                      >
                        <span className="font-semibold text-[#0F172A]">{tc.field}</span>
                        <span className="text-[#0284C7]">{tc.operator}</span>
                        <span className="text-slate-600">{tc.value}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Ordered actions */}
                <div>
                  <div className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                    Execution Actions
                  </div>
                  <ol className="mt-1.5 space-y-1.5 text-xs text-slate-700">
                    {jp.actions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sky-50 font-mono text-[9px] font-bold text-[#0284C7]">
                          {idx + 1}
                        </span>
                        <span>{act}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Additional Settings */}
                <div className="space-y-2 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 text-xs">
                  <div>
                    <label className="block font-mono text-[9px] font-bold text-slate-400 uppercase">
                      Provisioning Date
                    </label>
                    <select
                      value={jp.provisioningTiming}
                      onChange={(e) =>
                        updateJoinerPolicy(jp.id, {
                          provisioningTiming: e.target
                            .value as typeof jp.provisioningTiming,
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0F172A]"
                    >
                      <option value="Employment start date">Employment start date</option>
                      <option value="3 days prior to start date">3 days prior to start date</option>
                      <option value="Immediate upon HRIS sync">Immediate upon HRIS sync</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-slate-600">
                      Manager approval (non-birthright)
                    </span>
                    <Switch.Root
                      checked={jp.managerApprovalNonBirthright}
                      onCheckedChange={(checked) =>
                        updateJoinerPolicy(jp.id, {
                          managerApprovalNonBirthright: checked,
                        })
                      }
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                  <div className="font-mono text-[10px] text-slate-500">
                    Missing manager fallback: <strong className="text-[#0F172A]">{jp.missingManagerFallback}</strong>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 font-mono text-[10px] text-slate-500">
                <span>{jp.matchedJoiners30d} joiners (30d)</span>
                <span className="text-emerald-700">Avg {jp.avgCompletionMins}m</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. MOVER IDENTITY CHANGE MANAGEMENT ENGINE */}
      {subtab === 'movers' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Identity Change Management Engine — Configurable Mover Scenarios
              </h3>
              <p className="text-xs text-slate-500">
                Control whether each identity attribute change triggers a Full recalculation, Partial recalculation, or No recalculation, plus approval &amp; workflow orchestration.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Change Scenario</th>
                    <th className="px-4 py-3">Behaviour</th>
                    <th className="px-4 py-3">Recalculation Scope</th>
                    <th className="px-4 py-3 text-center">Approval</th>
                    <th className="px-4 py-3 text-center">New Workflow</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {moverScenarios.map((mv) => (
                    <tr key={mv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-[#0F172A]">{mv.scenario}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          Watched: {mv.attributeWatched} · {mv.events30d} events (30d)
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-slate-600">{mv.behaviour}</td>
                      <td className="px-4 py-3.5">
                        <select
                          value={mv.recalculationMode}
                          onChange={(e) =>
                            updateMoverScenario(mv.id, {
                              recalculationMode: e.target.value as RecalculationMode,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#0F172A]"
                        >
                          <option value="Full Recalculation">Full Recalculation</option>
                          <option value="Partial Recalculation">Partial Recalculation</option>
                          <option value="No Recalculation">No Recalculation</option>
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Switch.Root
                          checked={mv.approvalRequired}
                          onCheckedChange={(checked) =>
                            updateMoverScenario(mv.id, { approvalRequired: checked })
                          }
                          className="relative inline-flex h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                        >
                          <Switch.Thumb className="block h-4 w-4 translate-x-0.5 translate-y-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                        </Switch.Root>
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <Switch.Root
                          checked={mv.triggerWorkflow}
                          onCheckedChange={(checked) =>
                            updateMoverScenario(mv.id, { triggerWorkflow: checked })
                          }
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

          {/* Live Mover Decision Evaluator */}
          <div className="rounded-2xl border border-sky-200/80 bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                  Interactive Mover Access Delta Evaluator
                </h3>
                <p className="text-xs text-slate-500">
                  Preview how your active Mover configuration evaluates Retained, Removed, Granted access, Approvals, and Workflows.
                </p>
              </div>
              <span className="rounded-full bg-sky-50 px-2.5 py-1 font-mono text-[10px] font-bold text-[#0284C7]">
                {fullRecalcTriggered ? 'Full Recalculation Active' : 'Partial / Selective Delta'}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-xs">
                <span className="font-mono text-[10px] text-slate-400 uppercase">Company Transfer</span>
                <div className="mt-1 flex items-center gap-1.5">
                  <select
                    value={fromCompany}
                    onChange={(e) => setFromCompany(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    <option value="Company A">Company A</option>
                    <option value="Company B">Company B</option>
                  </select>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={toCompany}
                    onChange={(e) => setToCompany(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#0284C7]"
                  >
                    <option value="Company A">Company A</option>
                    <option value="Company B">Company B</option>
                  </select>
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-xs">
                <span className="font-mono text-[10px] text-slate-400 uppercase">Department Transfer</span>
                <div className="mt-1 flex items-center gap-1.5">
                  <select
                    value={fromDept}
                    onChange={(e) => setFromDept(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                  >
                    <option value="Finance">Finance</option>
                    <option value="IT & Cloud">IT &amp; Cloud</option>
                    <option value="Engineering">Engineering</option>
                  </select>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
                  <select
                    value={toDept}
                    onChange={(e) => setToDept(e.target.value)}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#0284C7]"
                  >
                    <option value="IT & Cloud">IT &amp; Cloud</option>
                    <option value="Finance">Finance</option>
                    <option value="Engineering">Engineering</option>
                  </select>
                </div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3 text-xs">
                <span className="font-mono text-[10px] text-slate-400 uppercase">New Job Title</span>
                <select
                  value={toTitle}
                  onChange={(e) => setToTitle(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-[#0F172A]"
                >
                  <option value="Senior Consultant">Senior Consultant</option>
                  <option value="Principal Engineer">Principal Engineer</option>
                  <option value="Finance Controller">Finance Controller</option>
                </select>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">1. Retained Access</div>
                <ul className="mt-1.5 space-y-1 text-slate-700">
                  <li>• Core Workforce M365 E3</li>
                  <li>• Global Intranet &amp; Okta SSO</li>
                </ul>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3">
                <div className="font-mono text-[10px] font-bold text-rose-700 uppercase">2. Removed Access</div>
                <ul className="mt-1.5 space-y-1 text-rose-900">
                  {fromDept !== toDept ? (
                    <>
                      <li>• {fromDept} Business Role ({deptScenario?.retainGraceDays ?? 7}d grace)</li>
                      <li>• AD OU: {fromCompany}/{fromDept}</li>
                    </>
                  ) : (
                    <li>• No department roles removed</li>
                  )}
                </ul>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <div className="font-mono text-[10px] font-bold text-emerald-700 uppercase">3. New Access Granted</div>
                <ul className="mt-1.5 space-y-1 text-emerald-900">
                  <li>• {toDept} Birthright Role</li>
                  <li>• AD OU Move → {toCompany}/{toDept}</li>
                  <li>• {toTitle} Elevation Profile</li>
                </ul>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3">
                <div className="font-mono text-[10px] font-bold text-[#0284C7] uppercase">4–5. Approvals &amp; Workflow</div>
                <div className="mt-1.5 space-y-1 text-slate-700">
                  <div>
                    Approvals:{' '}
                    <strong>
                      {deptScenario?.approvalRequired || titleScenario?.approvalRequired
                        ? 'Receiving Manager + SoD Check'
                        : 'Auto-Approved'}
                    </strong>
                  </div>
                  <div>
                    Workflow:{' '}
                    <strong>
                      {deptScenario?.triggerWorkflow ? 'WF-MOV-DEPT Triggered' : 'Direct Sync'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. LEAVER MULTI-SCENARIO EXECUTION PLANS */}
      {subtab === 'leavers' && selectedLeaver && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-5">
            {leaverScenarios.map((lv) => (
              <button
                key={lv.id}
                type="button"
                onClick={() => setSelectedLeaverId(lv.id)}
                className={cn(
                  'flex w-full cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 text-left transition-all',
                  selectedLeaver.id === lv.id
                    ? 'border-[#0EA5E9] bg-sky-50/40 ring-1 ring-sky-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-700">
                      {lv.code}
                    </span>
                    <span className="text-xs font-bold text-[#0F172A]">{lv.scenarioType}</span>
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-slate-500">{lv.slaTarget}</div>
                </div>
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                    lv.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  )}
                >
                  {lv.enabled ? 'Enabled' : 'Paused'}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div>
                <div className="font-mono text-[10px] font-bold text-rose-600 uppercase">
                  {selectedLeaver.code} · {selectedLeaver.scenarioType}
                </div>
                <h3 className="mt-0.5 font-heading text-base font-bold text-[#0F172A]">
                  {selectedLeaver.name}
                </h3>
                <div className="mt-1 text-xs text-slate-500">
                  Trigger: <strong>{selectedLeaver.triggerTiming}</strong> · Mailbox:{' '}
                  <strong>{selectedLeaver.mailboxAction}</strong>
                </div>
              </div>
              <Switch.Root
                checked={selectedLeaver.enabled}
                onCheckedChange={() => toggleLeaverScenario(selectedLeaver.id)}
                className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
              >
                <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
              </Switch.Root>
            </div>

            <div className="space-y-2.5">
              {selectedLeaver.steps.map((st) => (
                <div
                  key={st.id}
                  className={cn(
                    'flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs transition-all',
                    st.enabled
                      ? 'border-slate-200 bg-[#FBFDFF]'
                      : 'border-slate-100 bg-slate-50 opacity-60'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F172A] font-mono text-[11px] font-bold text-white">
                      {st.order}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#0F172A]">{st.title}</span>
                        <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#0284C7]">
                          {st.engine}
                        </span>
                      </div>
                      <p className="mt-0.5 text-slate-600">{st.description}</p>
                    </div>
                  </div>
                  <Switch.Root
                    checked={st.enabled}
                    onCheckedChange={() => toggleLeaverStep(selectedLeaver.id, st.id)}
                    className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                  >
                    <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                  </Switch.Root>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. POLICIES, VERSIONING & CONFLICT DETECTION */}
      {subtab === 'policies' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Policy Conflicts */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#0F172A]">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                <span>Policy Conflict Detection</span>
              </div>
              <span className="font-mono text-[10px] font-semibold text-slate-500">
                {birthrights.length} Assignment Policies Evaluated
              </span>
            </div>
            <div className="space-y-3">
              {policyConflicts.map((c) => (
                <div
                  key={c.id}
                  className={cn(
                    'rounded-xl border p-3.5 text-xs',
                    c.resolved
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : 'border-amber-200 bg-amber-50/40'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold text-[#0F172A]">
                      {c.code} · {c.affectedIdentities} affected identities
                    </span>
                    {c.resolved ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" /> Resolved
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => resolveLifecyclePolicyConflict(c.id)}
                        className="cursor-pointer rounded-lg bg-amber-600 px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-amber-700"
                      >
                        Apply Resolution
                      </button>
                    )}
                  </div>
                  <div className="mt-1.5 font-semibold text-[#0F172A]">
                    {c.policyA} ↔ {c.policyB}
                  </div>
                  <p className="mt-1 text-slate-600">{c.conflictDetail}</p>
                  <div className="mt-1.5 font-mono text-[10px] text-[#0284C7]">
                    Fix: {c.suggestedResolution}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Policy Versioning & Rollback */}
          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2 font-heading text-sm font-bold text-[#0F172A]">
                <History className="h-4 w-4 text-[#0EA5E9]" />
                <span>Policy Versioning &amp; Restore</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">Immutable Snapshots</span>
            </div>
            <div className="space-y-2.5">
              {policyVersions.map((pv) => (
                <div
                  key={pv.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {pv.policyCode} · {pv.version}
                      </span>
                      <span className="font-semibold text-[#0F172A]">{pv.policyName}</span>
                    </div>
                    <p className="mt-1 text-slate-600">{pv.changeSummary}</p>
                    <div className="mt-1 font-mono text-[10px] text-slate-400">
                      {pv.updatedBy} · {pv.updatedAt}
                    </div>
                  </div>
                  {pv.isCurrent ? (
                    <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                      Current
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => restoreLifecyclePolicyVersion(pv.id)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-[#0284C7] hover:bg-sky-50"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Restore</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
