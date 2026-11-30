import { useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  GitCompare,
  History,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  UserMinus,
  UserPlus,
  X,
  Zap,
} from 'lucide-react';
import type {
  LeaverExecutionStep,
  LeaverScenarioPolicy,
  LifecycleEventRule,
  RecalculationMode,
} from '@/data/lifecycleCenterData';
import { Dialog, Switch } from '@/components/ui/Primitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

export type LifecycleConfigSubtab =
  | 'joiners'
  | 'movers'
  | 'leavers'
  | 'events'
  | 'policies';

export function LifecycleConfigTab({
  subtab,
  onSubtabChange,
}: {
  subtab: LifecycleConfigSubtab;
  onSubtabChange: (sub: LifecycleConfigSubtab) => void;
}) {
  const joinerPolicies = useDemoStore((s) => s.joinerPolicies);
  const moverScenarios = useDemoStore((s) => s.moverScenarios);
  const leaverScenarios = useDemoStore((s) => s.leaverScenarios);
  const lifecycleEventRules = useDemoStore((s) => s.lifecycleEventRules);
  const policyVersions = useDemoStore((s) => s.policyVersions);
  const policyConflicts = useDemoStore((s) => s.policyConflicts);
  const birthrights = useDemoStore((s) => s.birthrights);

  // Joiner mutations
  const toggleJoinerPolicy = useDemoStore((s) => s.toggleJoinerPolicy);
  const addJoinerPolicy = useDemoStore((s) => s.addJoinerPolicy);
  const deleteJoinerPolicy = useDemoStore((s) => s.deleteJoinerPolicy);
  const updateJoinerPolicy = useDemoStore((s) => s.updateJoinerPolicy);
  const addJoinerCondition = useDemoStore((s) => s.addJoinerCondition);
  const removeJoinerCondition = useDemoStore((s) => s.removeJoinerCondition);
  const addJoinerAction = useDemoStore((s) => s.addJoinerAction);
  const updateJoinerAction = useDemoStore((s) => s.updateJoinerAction);
  const moveJoinerAction = useDemoStore((s) => s.moveJoinerAction);
  const removeJoinerAction = useDemoStore((s) => s.removeJoinerAction);

  // Mover mutations
  const addMoverScenario = useDemoStore((s) => s.addMoverScenario);
  const updateMoverScenario = useDemoStore((s) => s.updateMoverScenario);
  const deleteMoverScenario = useDemoStore((s) => s.deleteMoverScenario);

  // Leaver mutations
  const addLeaverScenario = useDemoStore((s) => s.addLeaverScenario);
  const updateLeaverScenario = useDemoStore((s) => s.updateLeaverScenario);
  const deleteLeaverScenario = useDemoStore((s) => s.deleteLeaverScenario);
  const toggleLeaverScenario = useDemoStore((s) => s.toggleLeaverScenario);
  const toggleLeaverStep = useDemoStore((s) => s.toggleLeaverStep);
  const addLeaverStep = useDemoStore((s) => s.addLeaverStep);
  const updateLeaverStep = useDemoStore((s) => s.updateLeaverStep);
  const moveLeaverStep = useDemoStore((s) => s.moveLeaverStep);
  const removeLeaverStep = useDemoStore((s) => s.removeLeaverStep);

  // Event-Action Rule mutations
  const addLifecycleEventRule = useDemoStore((s) => s.addLifecycleEventRule);
  const updateLifecycleEventRule = useDemoStore((s) => s.updateLifecycleEventRule);
  const deleteLifecycleEventRule = useDemoStore((s) => s.deleteLifecycleEventRule);
  const addEventRuleAction = useDemoStore((s) => s.addEventRuleAction);
  const removeEventRuleAction = useDemoStore((s) => s.removeEventRuleAction);

  // Policy mutations
  const resolveLifecyclePolicyConflict = useDemoStore((s) => s.resolveLifecyclePolicyConflict);
  const restoreLifecyclePolicyVersion = useDemoStore((s) => s.restoreLifecyclePolicyVersion);

  const [selectedLeaverId, setSelectedLeaverId] = useState(leaverScenarios[0]?.id ?? '');

  // Per-Joiner inline draft inputs
  const [joinerActionDrafts, setJoinerActionDrafts] = useState<Record<string, string>>({});
  const [joinerCondField, setJoinerCondField] = useState<Record<string, string>>({});
  const [joinerCondOp, setJoinerCondOp] = useState<Record<string, string>>({});
  const [joinerCondVal, setJoinerCondVal] = useState<Record<string, string>>({});

  // New Joiner Policy Dialog
  const [newJoinerOpen, setNewJoinerOpen] = useState(false);
  const [njName, setNjName] = useState('');
  const [njField, setNjField] = useState('Employment type');
  const [njValue, setNjValue] = useState('Intern / Graduate');
  const [njFallback, setNjFallback] = useState('Department Head → IAM Ops');
  const [njFirstAction, setNjFirstAction] = useState(
    'Create identity in IGA & assign baseline birthright role'
  );

  // New Mover Event Scenario inline form
  const [mvScenarioName, setMvScenarioName] = useState('');
  const [mvAttr, setMvAttr] = useState('costCenter');
  const [mvBehaviour, setMvBehaviour] = useState(
    'Recalculate ERP cost-center permissions & approval routing'
  );
  const [mvMode, setMvMode] = useState<RecalculationMode>('Partial Recalculation');
  const [mvGrace, setMvGrace] = useState(5);

  // Interactive Mover Change Diff Tester
  const [fromCompany, setFromCompany] = useState('Company A');
  const [toCompany, setToCompany] = useState('Company B');
  const [fromDept, setFromDept] = useState('Finance');
  const [toDept, setToDept] = useState('IT & Cloud');
  const [toTitle, setToTitle] = useState('Senior Consultant');

  // New Leaver Scenario Dialog & Add Step form
  const [newLeaverOpen, setNewLeaverOpen] = useState(false);
  const [nlName, setNlName] = useState('');
  const [nlType, setNlType] =
    useState<LeaverScenarioPolicy['scenarioType']>('Immediate termination');
  const [nlSla, setNlSla] = useState('< 15 minutes');
  const [nlTrigger, setNlTrigger] = useState('HRIS Event / Security Escalation');
  const [nlMailbox, setNlMailbox] = useState('Convert to Shared Mailbox + Litigation Hold');

  const [newStepTitle, setNewStepTitle] = useState('');
  const [newStepDesc, setNewStepDesc] = useState('');
  const [newStepEngine, setNewStepEngine] =
    useState<LeaverExecutionStep['engine']>('Provisioning Engine');

  // New Event-Action Rule Dialog & Inline Add Action
  const [newEventOpen, setNewEventOpen] = useState(false);
  const [evName, setEvName] = useState('');
  const [evCat, setEvCat] = useState<LifecycleEventRule['eventCategory']>('Mover');
  const [evTrigger, setEvTrigger] = useState('HRIS.LeaveOfAbsence.Started');
  const [evCond, setEvCond] = useState('identity.leaveDurationDays >= 30');
  const [evEngine, setEvEngine] =
    useState<LifecycleEventRule['assignedEngine']>('Policy Engine');
  const [evAction1, setEvAction1] = useState(
    'Suspend privileged roles & pause active access certifications'
  );
  const [eventActionDrafts, setEventActionDrafts] = useState<Record<string, string>>({});

  const selectedLeaver =
    leaverScenarios.find((l) => l.id === selectedLeaverId) ?? leaverScenarios[0];

  const deptScenario = moverScenarios.find((m) => m.attributeWatched === 'department');
  const compScenario = moverScenarios.find((m) => m.attributeWatched === 'company');
  const titleScenario = moverScenarios.find((m) => m.attributeWatched === 'title');

  const fullRecalcTriggered =
    (fromDept !== toDept && deptScenario?.recalculationMode === 'Full Recalculation') ||
    (fromCompany !== toCompany && compScenario?.recalculationMode === 'Full Recalculation');

  const handleCreateJoinerPolicy = () => {
    if (!njName.trim()) return;
    addJoinerPolicy({
      code: `JML-JOIN-0${joinerPolicies.length + 1}`,
      name: njName.trim(),
      enabled: true,
      version: 'v1.0',
      triggerConditions: [
        { field: 'Identity status', operator: '=', value: 'Active' },
        { field: njField.trim() || 'Employment type', operator: '=', value: njValue.trim() || 'Any' },
      ],
      actions: [
        njFirstAction.trim() || 'Create identity in IGA',
        'Calculate required birthright & AD OU assignments',
        'Provision connected application accounts',
      ],
      provisioningTiming: 'Employment start date',
      managerApprovalNonBirthright: true,
      missingManagerFallback: njFallback.trim() || 'IAM Operations Queue',
    });
    setNjName('');
    setNewJoinerOpen(false);
  };

  const handleCreateMoverScenario = () => {
    if (!mvScenarioName.trim() || !mvAttr.trim()) return;
    addMoverScenario({
      code: `MOV-0${moverScenarios.length + 1}`,
      scenario: mvScenarioName.trim(),
      attributeWatched: mvAttr.trim(),
      behaviour: mvBehaviour.trim() || 'Recalculate attribute-bound access policies',
      recalculationMode: mvMode,
      retainGraceDays: Number(mvGrace) || 0,
      approvalRequired: mvMode !== 'No Recalculation',
      triggerWorkflow: mvMode === 'Full Recalculation',
      workflowName:
        mvMode === 'Full Recalculation'
          ? `WF-MOV-${mvAttr.toUpperCase().slice(0, 4)} · Automated Access Recalculation`
          : 'Selective Delta Sync',
    });
    setMvScenarioName('');
    setMvAttr('');
  };

  const handleCreateLeaverScenario = () => {
    if (!nlName.trim()) return;
    addLeaverScenario({
      code: `JML-LEAV-0${leaverScenarios.length + 1}`,
      scenarioType: nlType,
      name: nlName.trim(),
      enabled: true,
      slaTarget: nlSla.trim() || '< 15 minutes',
      triggerTiming: nlTrigger.trim() || 'HRIS Termination Event',
      mailboxAction: nlMailbox.trim() || 'Convert to Shared Mailbox',
      steps: [
        {
          id: `ls-${Date.now()}-1`,
          order: 1,
          title: 'Identity status update',
          description: 'Mark identity as terminated and block new access requests.',
          engine: 'JML Engine',
          enabled: true,
        },
        {
          id: `ls-${Date.now()}-2`,
          order: 2,
          title: 'Account disablement & session revocation',
          description: 'Disable connected accounts and revoke active tokens.',
          engine: 'Provisioning Engine',
          enabled: true,
        },
        {
          id: `ls-${Date.now()}-3`,
          order: 3,
          title: 'Ownership reassignment & final verification',
          description: 'Reassign managed assets and record signed verification evidence.',
          engine: 'Workflow Engine',
          enabled: true,
        },
      ],
    });
    setNlName('');
    setNewLeaverOpen(false);
  };

  const handleAddLeaverStep = () => {
    if (!selectedLeaver || !newStepTitle.trim()) return;
    addLeaverStep(selectedLeaver.id, {
      title: newStepTitle.trim(),
      description:
        newStepDesc.trim() || 'Automated lifecycle step executed during offboarding.',
      engine: newStepEngine,
      enabled: true,
    });
    setNewStepTitle('');
    setNewStepDesc('');
  };

  const handleCreateEventRule = () => {
    if (!evName.trim() || !evTrigger.trim()) return;
    addLifecycleEventRule({
      code: `EVT-JML-0${lifecycleEventRules.length + 1}`,
      name: evName.trim(),
      eventCategory: evCat,
      triggerEvent: evTrigger.trim(),
      conditionExpression: evCond.trim() || 'true',
      assignedEngine: evEngine,
      actions: [evAction1.trim() || 'Notify IAM Operations & log audit event'],
      enabled: true,
      dryRunOnly: false,
      priority: 100 + lifecycleEventRules.length * 10,
    });
    setEvName('');
    setNewEventOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation pills */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'joiners', label: `Joiner Rules (${joinerPolicies.length})`, icon: UserPlus },
              { id: 'movers', label: `Mover Engine (${moverScenarios.length})`, icon: GitCompare },
              { id: 'leavers', label: `Leaver Plans (${leaverScenarios.length})`, icon: UserMinus },
              { id: 'events', label: `Events & Actions Studio (${lifecycleEventRules.length})`, icon: Zap },
              {
                id: 'policies',
                label: `Versions & Conflicts (${policyConflicts.filter((c) => !c.resolved).length})`,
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

        {/* Contextual "+ Add" Dialog Buttons */}
        {subtab === 'joiners' && (
          <Dialog.Root open={newJoinerOpen} onOpenChange={setNewJoinerOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Joiner Policy</span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
              <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <Dialog.Title className="font-display text-base font-extrabold text-[#0F172A]">
                    Create Joiner Policy
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100">
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Policy Name
                    </label>
                    <input
                      type="text"
                      value={njName}
                      onChange={(e) => setNjName(e.target.value)}
                      placeholder="e.g. Executive / VIP Joiner or Graduate Intern"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Trigger Field
                      </label>
                      <input
                        type="text"
                        value={njField}
                        onChange={(e) => setNjField(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Equals Value
                      </label>
                      <input
                        type="text"
                        value={njValue}
                        onChange={(e) => setNjValue(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Primary Action Step
                    </label>
                    <input
                      type="text"
                      value={njFirstAction}
                      onChange={(e) => setNjFirstAction(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Missing Manager Fallback Approver
                    </label>
                    <input
                      type="text"
                      value={njFallback}
                      onChange={(e) => setNjFallback(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Dialog.Close asChild>
                    <button type="button" className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={handleCreateJoinerPolicy}
                    disabled={!njName.trim()}
                    className="cursor-pointer rounded-xl bg-[#0EA5E9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
                  >
                    Create Policy
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}

        {subtab === 'leavers' && (
          <Dialog.Root open={newLeaverOpen} onOpenChange={setNewLeaverOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Leaver Scenario</span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
              <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <Dialog.Title className="font-display text-base font-extrabold text-[#0F172A]">
                    Create Leaver Execution Plan
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100">
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Scenario Plan Name
                    </label>
                    <input
                      type="text"
                      value={nlName}
                      onChange={(e) => setNlName(e.target.value)}
                      placeholder="e.g. Executive Garden Leave / Extended Sabbatical"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Termination Type
                      </label>
                      <select
                        value={nlType}
                        onChange={(e) =>
                          setNlType(e.target.value as LeaverScenarioPolicy['scenarioType'])
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <option value="Immediate termination">Immediate termination</option>
                        <option value="Future-dated termination">Future-dated termination</option>
                        <option value="Resignation">Resignation</option>
                        <option value="Contract expiry">Contract expiry</option>
                        <option value="Retirement">Retirement</option>
                        <option value="Involuntary termination">Involuntary termination</option>
                        <option value="Internal termination / rehire">Internal termination / rehire</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        SLA Target
                      </label>
                      <input
                        type="text"
                        value={nlSla}
                        onChange={(e) => setNlSla(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Trigger Timing
                    </label>
                    <input
                      type="text"
                      value={nlTrigger}
                      onChange={(e) => setNlTrigger(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Mailbox &amp; Retention Action
                    </label>
                    <input
                      type="text"
                      value={nlMailbox}
                      onChange={(e) => setNlMailbox(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Dialog.Close asChild>
                    <button type="button" className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={handleCreateLeaverScenario}
                    disabled={!nlName.trim()}
                    className="cursor-pointer rounded-xl bg-[#0EA5E9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
                  >
                    Create Scenario
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}

        {subtab === 'events' && (
          <Dialog.Root open={newEventOpen} onOpenChange={setNewEventOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0284C7]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Event-Action Rule</span>
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
              <Dialog.Content className="fixed top-1/2 left-1/2 z-50 w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <Dialog.Title className="font-display text-base font-extrabold text-[#0F172A]">
                    Create Custom JML Event → Action Rule
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button type="button" className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100">
                      <X className="h-4 w-4" />
                    </button>
                  </Dialog.Close>
                </div>
                <div className="mt-4 space-y-3 text-xs">
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Rule Name
                    </label>
                    <input
                      type="text"
                      value={evName}
                      onChange={(e) => setEvName(e.target.value)}
                      placeholder="e.g. Extended Leave of Absence Privilege Freeze"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Lifecycle Category
                      </label>
                      <select
                        value={evCat}
                        onChange={(e) =>
                          setEvCat(e.target.value as LifecycleEventRule['eventCategory'])
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <option value="Joiner">Joiner</option>
                        <option value="Mover">Mover</option>
                        <option value="Leaver">Leaver</option>
                        <option value="Rehire">Rehire</option>
                        <option value="Exception">Exception</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                        Assigned Engine
                      </label>
                      <select
                        value={evEngine}
                        onChange={(e) =>
                          setEvEngine(e.target.value as LifecycleEventRule['assignedEngine'])
                        }
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <option value="JML Engine">JML Engine</option>
                        <option value="Policy Engine">Policy Engine</option>
                        <option value="Workflow Engine">Workflow Engine</option>
                        <option value="Provisioning Engine">Provisioning Engine</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Trigger Event Key
                    </label>
                    <input
                      type="text"
                      value={evTrigger}
                      onChange={(e) => setEvTrigger(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Condition Expression
                    </label>
                    <input
                      type="text"
                      value={evCond}
                      onChange={(e) => setEvCond(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 font-mono text-xs"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Initial Automated Action
                    </label>
                    <input
                      type="text"
                      value={evAction1}
                      onChange={(e) => setEvAction1(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
                  <Dialog.Close asChild>
                    <button type="button" className="cursor-pointer rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600">
                      Cancel
                    </button>
                  </Dialog.Close>
                  <button
                    type="button"
                    onClick={handleCreateEventRule}
                    disabled={!evName.trim() || !evTrigger.trim()}
                    className="cursor-pointer rounded-xl bg-[#0EA5E9] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
                  >
                    Create Event Rule
                  </button>
                </div>
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
        )}
      </div>

      {/* ================================================================== */}
      {/* 1. JOINER CONFIGURATION (FULL CONDITION & ACTION PIPELINE CRUD)    */}
      {/* ================================================================== */}
      {subtab === 'joiners' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {joinerPolicies.map((jp) => (
            <div
              key={jp.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                        {jp.code}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">{jp.version}</span>
                    </div>
                    <input
                      type="text"
                      value={jp.name}
                      onChange={(e) => updateJoinerPolicy(jp.id, { name: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-transparent bg-transparent font-heading text-sm font-bold text-[#0F172A] hover:border-slate-200 focus:border-[#0EA5E9] focus:bg-[#F8FAFC] focus:px-2 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch.Root
                      checked={jp.enabled}
                      onCheckedChange={() => toggleJoinerPolicy(jp.id)}
                      className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                    {joinerPolicies.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteJoinerPolicy(jp.id)}
                        className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete policy"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Trigger conditions CRUD */}
                <div>
                  <div className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                    Trigger Conditions ({jp.triggerConditions.length})
                  </div>
                  <div className="mt-1.5 space-y-1.5">
                    {jp.triggerConditions.map((tc, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between gap-2 rounded-lg bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#0F172A]">{tc.field}</span>
                          <span className="text-[#0284C7]">{tc.operator}</span>
                          <span className="text-slate-600">{tc.value}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeJoinerCondition(jp.id, i)}
                          className="cursor-pointer text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {/* Add condition inline */}
                    <div className="grid grid-cols-12 gap-1.5 pt-1">
                      <input
                        type="text"
                        value={joinerCondField[jp.id] ?? ''}
                        onChange={(e) =>
                          setJoinerCondField((prev) => ({ ...prev, [jp.id]: e.target.value }))
                        }
                        placeholder="Field (e.g. Country)"
                        className="col-span-4 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px]"
                      />
                      <select
                        value={joinerCondOp[jp.id] ?? '='}
                        onChange={(e) =>
                          setJoinerCondOp((prev) => ({ ...prev, [jp.id]: e.target.value }))
                        }
                        className="col-span-2 rounded-lg border border-slate-200 bg-white px-1 py-1 font-mono text-[10px]"
                      >
                        <option value="=">=</option>
                        <option value="!=">!=</option>
                        <option value="IN">IN</option>
                      </select>
                      <input
                        type="text"
                        value={joinerCondVal[jp.id] ?? ''}
                        onChange={(e) =>
                          setJoinerCondVal((prev) => ({ ...prev, [jp.id]: e.target.value }))
                        }
                        placeholder="Value (e.g. ZA)"
                        className="col-span-4 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const f = (joinerCondField[jp.id] ?? '').trim();
                          const v = (joinerCondVal[jp.id] ?? '').trim();
                          if (!f || !v) return;
                          addJoinerCondition(jp.id, {
                            field: f,
                            operator: joinerCondOp[jp.id] ?? '=',
                            value: v,
                          });
                          setJoinerCondField((p) => ({ ...p, [jp.id]: '' }));
                          setJoinerCondVal((p) => ({ ...p, [jp.id]: '' }));
                        }}
                        className="col-span-2 inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#0F172A] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#0EA5E9]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Ordered Actions Pipeline CRUD */}
                <div>
                  <div className="font-mono text-[10px] font-bold text-slate-400 uppercase">
                    Ordered Execution Actions ({jp.actions.length}) — Editable &amp; Reorderable
                  </div>
                  <ol className="mt-1.5 space-y-1.5 text-xs">
                    {jp.actions.map((act, idx) => (
                      <li
                        key={`${jp.id}-act-${idx}`}
                        className="flex items-center gap-1.5 rounded-lg border border-slate-100 bg-[#FBFDFF] px-2 py-1.5"
                      >
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-sky-50 font-mono text-[9px] font-bold text-[#0284C7]">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={act}
                          onChange={(e) => updateJoinerAction(jp.id, idx, e.target.value)}
                          className="min-w-0 flex-1 bg-transparent text-xs text-slate-700 focus:bg-white focus:px-1.5 focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => moveJoinerAction(jp.id, idx, 'up')}
                          className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="Move step up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === jp.actions.length - 1}
                          onClick={() => moveJoinerAction(jp.id, idx, 'down')}
                          className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                          title="Move step down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeJoinerAction(jp.id, idx)}
                          className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Remove step"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ol>

                  {/* Add Action Inline */}
                  <div className="mt-2 flex gap-1.5">
                    <input
                      type="text"
                      value={joinerActionDrafts[jp.id] ?? ''}
                      onChange={(e) =>
                        setJoinerActionDrafts((prev) => ({ ...prev, [jp.id]: e.target.value }))
                      }
                      placeholder="Add new action step (e.g. Send welcome email & MFA enroll link)..."
                      className="flex-1 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const txt = (joinerActionDrafts[jp.id] ?? '').trim();
                        if (!txt) return;
                        addJoinerAction(jp.id, txt);
                        setJoinerActionDrafts((p) => ({ ...p, [jp.id]: '' }));
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0EA5E9] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0284C7]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Action</span>
                    </button>
                  </div>
                </div>

                {/* Additional Settings */}
                <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3 text-xs sm:grid-cols-2">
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
                  <div>
                    <label className="block font-mono text-[9px] font-bold text-slate-400 uppercase">
                      Missing Manager Fallback
                    </label>
                    <input
                      type="text"
                      value={jp.missingManagerFallback}
                      onChange={(e) =>
                        updateJoinerPolicy(jp.id, { missingManagerFallback: e.target.value })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#0F172A]"
                    />
                  </div>
                  <div className="flex items-center justify-between sm:col-span-2">
                    <span className="text-[11px] text-slate-600">
                      Require manager approval for non-birthright access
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
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 font-mono text-[10px] text-slate-500">
                <span>{jp.matchedJoiners30d} joiners (30d)</span>
                <span className="text-emerald-700">Avg {jp.avgCompletionMins}m completion</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================== */}
      {/* 2. MOVER IDENTITY CHANGE MANAGEMENT ENGINE (ADD / EDIT / DELETE)   */}
      {/* ================================================================== */}
      {subtab === 'movers' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h3 className="font-heading text-sm font-bold text-[#0F172A]">
                Identity Change Management Engine — Configurable Mover Events
              </h3>
              <p className="text-xs text-slate-500">
                Add watched attributes, edit recalculation depth (Full / Partial / None), adjust retain grace days, or remove Mover scenarios.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-100 bg-[#F8FAFC] font-mono text-[10px] text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">Change Event &amp; Watched Attr</th>
                    <th className="px-4 py-3">Behaviour</th>
                    <th className="px-4 py-3">Recalculation Scope</th>
                    <th className="px-4 py-3">Grace (d)</th>
                    <th className="px-4 py-3 text-center">Approval</th>
                    <th className="px-4 py-3 text-center">Workflow</th>
                    <th className="px-4 py-3 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {moverScenarios.map((mv) => (
                    <tr key={mv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#0F172A]">{mv.scenario}</div>
                        <div className="font-mono text-[10px] text-[#0284C7]">
                          attr: {mv.attributeWatched}
                        </div>
                      </td>
                      <td className="max-w-xs px-4 py-3">
                        <input
                          type="text"
                          value={mv.behaviour}
                          onChange={(e) =>
                            updateMoverScenario(mv.id, { behaviour: e.target.value })
                          }
                          className="w-full rounded border border-transparent bg-transparent text-xs text-slate-600 hover:border-slate-200 focus:border-[#0EA5E9] focus:bg-white focus:px-1.5 focus:outline-none"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={mv.recalculationMode}
                          onChange={(e) =>
                            updateMoverScenario(mv.id, {
                              recalculationMode: e.target.value as RecalculationMode,
                            })
                          }
                          className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 font-mono text-[11px] font-semibold text-[#0F172A]"
                        >
                          <option value="Full Recalculation">Full Recalculation</option>
                          <option value="Partial Recalculation">Partial Recalculation</option>
                          <option value="No Recalculation">No Recalculation</option>
                        </select>
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          value={mv.retainGraceDays}
                          onChange={(e) =>
                            updateMoverScenario(mv.id, {
                              retainGraceDays: Number(e.target.value) || 0,
                            })
                          }
                          className="w-14 rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-center font-mono text-[11px]"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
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
                      <td className="px-4 py-3 text-center">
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
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteMoverScenario(mv.id)}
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

            {/* Add New Mover Change Event Bar */}
            <div className="border-t border-slate-100 bg-[#F8FAFC] p-4">
              <div className="mb-2 font-mono text-[10px] font-bold text-slate-500 uppercase">
                + Add Watched Identity Attribute Change Scenario
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={mvScenarioName}
                  onChange={(e) => setMvScenarioName(e.target.value)}
                  placeholder="Scenario (e.g. Cost center change)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                />
                <input
                  type="text"
                  value={mvAttr}
                  onChange={(e) => setMvAttr(e.target.value)}
                  placeholder="Attribute (e.g. costCenter)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs sm:col-span-2"
                />
                <input
                  type="text"
                  value={mvBehaviour}
                  onChange={(e) => setMvBehaviour(e.target.value)}
                  placeholder="Behaviour description"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-3"
                />
                <select
                  value={mvMode}
                  onChange={(e) => setMvMode(e.target.value as RecalculationMode)}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[11px] sm:col-span-2"
                >
                  <option value="Full Recalculation">Full Recalc</option>
                  <option value="Partial Recalculation">Partial Recalc</option>
                  <option value="No Recalculation">No Recalc</option>
                </select>
                <div className="flex gap-1.5 sm:col-span-2">
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={mvGrace}
                    onChange={(e) => setMvGrace(Number(e.target.value) || 0)}
                    className="w-14 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-center font-mono text-xs"
                    title="Grace days"
                  />
                  <button
                    type="button"
                    onClick={handleCreateMoverScenario}
                    disabled={!mvScenarioName.trim() || !mvAttr.trim()}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#0EA5E9] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>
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
                  Preview how your active Mover rules evaluate Retained, Removed, Granted access, Approvals, and Workflows.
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

            <div className="mt-4 grid grid-cols-1 gap-3 text-xs md:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
                <div className="font-mono text-[10px] font-bold text-slate-500 uppercase">1. Retained</div>
                <ul className="mt-1.5 space-y-1 text-slate-700">
                  <li>• Core Workforce M365 E3</li>
                  <li>• Global Intranet &amp; Okta SSO</li>
                </ul>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-3">
                <div className="font-mono text-[10px] font-bold text-rose-700 uppercase">2. Removed</div>
                <ul className="mt-1.5 space-y-1 text-rose-900">
                  {fromDept !== toDept ? (
                    <>
                      <li>• {fromDept} Role ({deptScenario?.retainGraceDays ?? 7}d grace)</li>
                      <li>• AD OU: {fromCompany}/{fromDept}</li>
                    </>
                  ) : (
                    <li>• No department roles removed</li>
                  )}
                </ul>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3">
                <div className="font-mono text-[10px] font-bold text-emerald-700 uppercase">3. Granted</div>
                <ul className="mt-1.5 space-y-1 text-emerald-900">
                  <li>• {toDept} Birthright Role</li>
                  <li>• AD OU → {toCompany}/{toDept}</li>
                  <li>• {toTitle} Profile</li>
                </ul>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-3">
                <div className="font-mono text-[10px] font-bold text-[#0284C7] uppercase">4–5. Approvals &amp; Flow</div>
                <div className="mt-1.5 space-y-1 text-slate-700">
                  <div>
                    Approvals:{' '}
                    <strong>
                      {deptScenario?.approvalRequired || titleScenario?.approvalRequired
                        ? 'Receiving Manager + SoD'
                        : 'Auto-Approved'}
                    </strong>
                  </div>
                  <div>
                    Workflow:{' '}
                    <strong>
                      {deptScenario?.triggerWorkflow ? 'WF-MOV-DEPT' : 'Direct Sync'}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* 3. LEAVER EXECUTION PLANS (FULL SCENARIO & STEP CRUD + REORDER)    */}
      {/* ================================================================== */}
      {subtab === 'leavers' && selectedLeaver && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {leaverScenarios.map((lv) => (
              <button
                key={lv.id}
                type="button"
                onClick={() => setSelectedLeaverId(lv.id)}
                className={cn(
                  'flex w-full cursor-pointer items-start justify-between gap-2 rounded-2xl border p-3.5 text-left transition-all',
                  selectedLeaver.id === lv.id
                    ? 'border-[#0EA5E9] bg-sky-50/40 ring-1 ring-sky-200'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[9px] font-bold text-slate-700">
                      {lv.code}
                    </span>
                    <span className="truncate text-xs font-bold text-[#0F172A]">
                      {lv.scenarioType}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-600">{lv.name}</div>
                  <div className="mt-0.5 truncate font-mono text-[9px] text-slate-400">
                    {lv.steps.length} steps · {lv.slaTarget}
                  </div>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] font-bold',
                    lv.enabled ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  )}
                >
                  {lv.enabled ? 'Enabled' : 'Paused'}
                </span>
              </button>
            ))}
          </div>

          <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="font-mono text-[10px] font-bold text-rose-600 uppercase">
                  {selectedLeaver.code} · {selectedLeaver.scenarioType}
                </div>
                <input
                  type="text"
                  value={selectedLeaver.name}
                  onChange={(e) =>
                    updateLeaverScenario(selectedLeaver.id, { name: e.target.value })
                  }
                  className="w-full rounded-lg border border-transparent bg-transparent font-heading text-base font-bold text-[#0F172A] hover:border-slate-200 focus:border-[#0EA5E9] focus:bg-[#F8FAFC] focus:px-2 focus:outline-none"
                />
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block font-mono text-[9px] font-semibold text-slate-400 uppercase">
                      Trigger Timing
                    </label>
                    <input
                      type="text"
                      value={selectedLeaver.triggerTiming}
                      onChange={(e) =>
                        updateLeaverScenario(selectedLeaver.id, {
                          triggerTiming: e.target.value,
                        })
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px]"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[9px] font-semibold text-slate-400 uppercase">
                      Mailbox &amp; Retention Action
                    </label>
                    <input
                      type="text"
                      value={selectedLeaver.mailboxAction}
                      onChange={(e) =>
                        updateLeaverScenario(selectedLeaver.id, {
                          mailboxAction: e.target.value,
                        })
                      }
                      className="mt-0.5 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[11px]"
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch.Root
                  checked={selectedLeaver.enabled}
                  onCheckedChange={() => toggleLeaverScenario(selectedLeaver.id)}
                  className="relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
                >
                  <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                </Switch.Root>
                {leaverScenarios.length > 1 && (
                  <button
                    type="button"
                    onClick={() => deleteLeaverScenario(selectedLeaver.id)}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete scenario"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Ordered Leaver Execution Steps CRUD */}
            <div className="space-y-2">
              {selectedLeaver.steps.map((st, idx) => (
                <div
                  key={st.id}
                  className={cn(
                    'flex items-start justify-between gap-2 rounded-xl border p-3 text-xs transition-all',
                    st.enabled
                      ? 'border-slate-200 bg-[#FBFDFF]'
                      : 'border-slate-100 bg-slate-50 opacity-60'
                  )}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0F172A] font-mono text-[11px] font-bold text-white">
                      {st.order}
                    </span>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={st.title}
                          onChange={(e) =>
                            updateLeaverStep(selectedLeaver.id, st.id, {
                              title: e.target.value,
                            })
                          }
                          className="min-w-[160px] flex-1 rounded bg-transparent font-bold text-[#0F172A] hover:bg-slate-100/70 focus:bg-white focus:px-1.5 focus:outline-none"
                        />
                        <select
                          value={st.engine}
                          onChange={(e) =>
                            updateLeaverStep(selectedLeaver.id, st.id, {
                              engine: e.target.value as LeaverExecutionStep['engine'],
                            })
                          }
                          className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[#0284C7]"
                        >
                          <option value="JML Engine">JML Engine</option>
                          <option value="Policy Engine">Policy Engine</option>
                          <option value="Workflow Engine">Workflow Engine</option>
                          <option value="Provisioning Engine">Provisioning Engine</option>
                        </select>
                      </div>
                      <input
                        type="text"
                        value={st.description}
                        onChange={(e) =>
                          updateLeaverStep(selectedLeaver.id, st.id, {
                            description: e.target.value,
                          })
                        }
                        className="w-full rounded bg-transparent text-[11px] text-slate-600 hover:bg-slate-100/70 focus:bg-white focus:px-1.5 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveLeaverStep(selectedLeaver.id, st.id, 'up')}
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      title="Move up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === selectedLeaver.steps.length - 1}
                      onClick={() => moveLeaverStep(selectedLeaver.id, st.id, 'down')}
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                      title="Move down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <Switch.Root
                      checked={st.enabled}
                      onCheckedChange={() => toggleLeaverStep(selectedLeaver.id, st.id)}
                      className="relative mx-1 h-5 w-9 shrink-0 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-[#0EA5E9]"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                    <button
                      type="button"
                      onClick={() => removeLeaverStep(selectedLeaver.id, st.id)}
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete step"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Add Execution Step Inline Form */}
            <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
              <div className="mb-2 font-mono text-[10px] font-bold text-slate-500 uppercase">
                + Add Custom Offboarding Step
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                <input
                  type="text"
                  value={newStepTitle}
                  onChange={(e) => setNewStepTitle(e.target.value)}
                  placeholder="Step title (e.g. Revoke physical badge)"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                />
                <input
                  type="text"
                  value={newStepDesc}
                  onChange={(e) => setNewStepDesc(e.target.value)}
                  placeholder="Execution description"
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs sm:col-span-4"
                />
                <select
                  value={newStepEngine}
                  onChange={(e) =>
                    setNewStepEngine(e.target.value as LeaverExecutionStep['engine'])
                  }
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[10px] sm:col-span-2"
                >
                  <option value="Provisioning Engine">Provisioning</option>
                  <option value="Policy Engine">Policy</option>
                  <option value="Workflow Engine">Workflow</option>
                  <option value="JML Engine">JML Engine</option>
                </select>
                <button
                  type="button"
                  onClick={handleAddLeaverStep}
                  disabled={!newStepTitle.trim()}
                  className="inline-flex cursor-pointer items-center justify-center gap-1 rounded-lg bg-[#0EA5E9] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50 sm:col-span-2"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Step</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================================================================== */}
      {/* 4. CUSTOM JML EVENTS & ACTIONS STUDIO                              */}
      {/* ================================================================== */}
      {subtab === 'events' && (
        <div className="space-y-3">
          {lifecycleEventRules.map((rule) => (
            <div
              key={rule.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {rule.code}
                    </span>
                    <span className="rounded-full bg-sky-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0284C7]">
                      {rule.eventCategory}
                    </span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-indigo-700">
                      P{rule.priority}
                    </span>
                    {rule.dryRunOnly && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[10px] font-bold text-amber-700">
                        Dry-Run Mode
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={rule.name}
                    onChange={(e) =>
                      updateLifecycleEventRule(rule.id, { name: e.target.value })
                    }
                    className="w-full rounded bg-transparent font-heading text-sm font-bold text-[#0F172A] hover:bg-slate-50 focus:bg-[#F8FAFC] focus:px-2 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <label className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
                    <span>Dry-Run</span>
                    <Switch.Root
                      checked={rule.dryRunOnly}
                      onCheckedChange={(checked) =>
                        updateLifecycleEventRule(rule.id, { dryRunOnly: checked })
                      }
                      className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-amber-500"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </label>
                  <label className="flex items-center gap-1.5 font-mono text-[10px] text-slate-500">
                    <span>Active</span>
                    <Switch.Root
                      checked={rule.enabled}
                      onCheckedChange={(checked) =>
                        updateLifecycleEventRule(rule.id, { enabled: checked })
                      }
                      className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-emerald-500"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </label>
                  <button
                    type="button"
                    onClick={() => deleteLifecycleEventRule(rule.id)}
                    className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete event rule"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 text-xs md:grid-cols-12">
                <div className="md:col-span-4">
                  <label className="block font-mono text-[9px] font-bold text-slate-400 uppercase">
                    Trigger Event
                  </label>
                  <input
                    type="text"
                    value={rule.triggerEvent}
                    onChange={(e) =>
                      updateLifecycleEventRule(rule.id, { triggerEvent: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#0284C7]"
                  />
                </div>
                <div className="md:col-span-5">
                  <label className="block font-mono text-[9px] font-bold text-slate-400 uppercase">
                    Condition Expression
                  </label>
                  <input
                    type="text"
                    value={rule.conditionExpression}
                    onChange={(e) =>
                      updateLifecycleEventRule(rule.id, {
                        conditionExpression: e.target.value,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] text-slate-700"
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block font-mono text-[9px] font-bold text-slate-400 uppercase">
                    Target Engine
                  </label>
                  <select
                    value={rule.assignedEngine}
                    onChange={(e) =>
                      updateLifecycleEventRule(rule.id, {
                        assignedEngine: e.target.value as LifecycleEventRule['assignedEngine'],
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#0F172A]"
                  >
                    <option value="JML Engine">JML Engine</option>
                    <option value="Policy Engine">Policy Engine</option>
                    <option value="Workflow Engine">Workflow Engine</option>
                    <option value="Provisioning Engine">Provisioning Engine</option>
                  </select>
                </div>
              </div>

              {/* Event Rule Actions */}
              <div className="mt-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3">
                <div className="font-mono text-[9px] font-bold text-slate-400 uppercase">
                  Automated Actions ({rule.actions.length})
                </div>
                <div className="mt-1.5 space-y-1.5">
                  {rule.actions.map((a, idx) => (
                    <div
                      key={`${rule.id}-a-${idx}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                    >
                      <span className="text-slate-700">
                        <strong className="mr-1.5 font-mono text-[10px] text-[#0284C7]">
                          {idx + 1}.
                        </strong>
                        {a}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeEventRuleAction(rule.id, idx)}
                        className="cursor-pointer text-slate-400 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="flex gap-1.5 pt-1">
                    <input
                      type="text"
                      value={eventActionDrafts[rule.id] ?? ''}
                      onChange={(e) =>
                        setEventActionDrafts((prev) => ({
                          ...prev,
                          [rule.id]: e.target.value,
                        }))
                      }
                      placeholder="Add automated action to execute when this event fires..."
                      className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const txt = (eventActionDrafts[rule.id] ?? '').trim();
                        if (!txt) return;
                        addEventRuleAction(rule.id, txt);
                        setEventActionDrafts((p) => ({ ...p, [rule.id]: '' }));
                      }}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0F172A] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0EA5E9]"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Action</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ================================================================== */}
      {/* 5. POLICIES, VERSIONING & CONFLICT DETECTION                       */}
      {/* ================================================================== */}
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
