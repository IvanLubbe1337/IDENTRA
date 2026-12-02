import { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Clock,
  Filter,
  GitBranch,
  KeyRound,
  Layers,
  Play,
  Plus,
  Sliders,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  AVAILABLE_IDENTITY_CONTEXTS,
  EVENT_OBJECT_PROPERTIES,
  ORCHESTRATED_ACTION_CATALOG,
  SAMPLE_TARGET_ENTITLEMENTS,
  getOrchestratedActionMeta,
  type EventActionCategory,
  type EventAttributeMutation,
  type EventJmlTieIn,
  type EventPropertyFilter,
  type EventTargetObject,
  type EventTriggerKind,
  type LifecycleEventRule,
  type OrchestratedActionType,
  type ReconciliationFilterMode,
  type StructuredOrchestratedAction,
} from '@/data/lifecycleCenterData';
import { Dialog, Switch } from '@/components/ui/Primitives';
import { useDemoStore } from '@/store/useDemoStore';
import { cn } from '@/lib/cn';

const CATEGORIES: EventActionCategory[] = [
  'JML',
  'Entitlement',
  'AD OU',
  'Computer / Endpoint',
  'License',
  'Access Review',
  'Non-Human / AI',
  'Compliance / SoD',
  'Account / Connector',
];

const TRIGGER_KINDS: EventTriggerKind[] = ['Create', 'Update', 'Delete', 'Timer'];

const TARGET_OBJECTS: EventTargetObject[] = [
  'Identity',
  'Entitlement',
  'Target Account',
  'Active Directory OU',
  'Computer Identity',
  'License SKU',
  'Non-Human ID',
  'Business Role',
];

const RECONCILIATION_MODES: ReconciliationFilterMode[] = [
  'Any',
  'Reconciled Only',
  'Unreconciled (Direct Drift) Only',
  'Pending Certification',
];

function triggerKindBadge(kind: EventTriggerKind): string {
  switch (kind) {
    case 'Create':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Update':
      return 'bg-sky-50 text-[#0284C7] border-sky-200';
    case 'Delete':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    case 'Timer':
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

export function EventsActionsStudio({
  compactHeader = false,
}: {
  compactHeader?: boolean;
}) {
  const rules = useDemoStore((s) => s.lifecycleEventRules);
  const schemaObjects = useDemoStore((s) => s.schemaObjects);
  const entitlements = useDemoStore((s) => s.entitlements);
  const people = useDemoStore((s) => s.people);
  const adOus = useDemoStore((s) => s.adOus);
  const licenseSkus = useDemoStore((s) => s.licenseSkus);
  const nonHumans = useDemoStore((s) => s.nonHumans);
  const configuredConnectors = useDemoStore((s) => s.configuredConnectors);
  const lifecycleWorkflows = useDemoStore((s) => s.lifecycleWorkflows);
  const customWorkflows = useDemoStore((s) => s.customWorkflows);

  const addLifecycleEventRule = useDemoStore((s) => s.addLifecycleEventRule);
  const updateLifecycleEventRule = useDemoStore((s) => s.updateLifecycleEventRule);
  const deleteLifecycleEventRule = useDemoStore((s) => s.deleteLifecycleEventRule);
  const addEventPropertyFilter = useDemoStore((s) => s.addEventPropertyFilter);
  const removeEventPropertyFilter = useDemoStore((s) => s.removeEventPropertyFilter);
  const addEventAttributeMutation = useDemoStore((s) => s.addEventAttributeMutation);
  const removeEventAttributeMutation = useDemoStore((s) => s.removeEventAttributeMutation);
  const addStructuredOrchestratedAction = useDemoStore(
    (s) => s.addStructuredOrchestratedAction
  );
  const removeStructuredOrchestratedAction = useDemoStore(
    (s) => s.removeStructuredOrchestratedAction
  );
  const moveStructuredOrchestratedAction = useDemoStore(
    (s) => s.moveStructuredOrchestratedAction
  );

  const [categoryFilter, setCategoryFilter] = useState<'All' | EventActionCategory>('All');
  const [triggerFilter, setTriggerFilter] = useState<'All' | EventTriggerKind>('All');
  const [simulatedRuleId, setSimulatedRuleId] = useState<string | null>(null);
  const [showActionCatalog, setShowActionCatalog] = useState(false);

  // Per-rule inline drafts
  const [pfProp, setPfProp] = useState<Record<string, string>>({});
  const [pfOp, setPfOp] = useState<Record<string, EventPropertyFilter['operator']>>({});
  const [pfVal, setPfVal] = useState<Record<string, string>>({});

  const [mutTarget, setMutTarget] = useState<
    Record<string, EventAttributeMutation['targetObject']>
  >({});
  const [mutProp, setMutProp] = useState<Record<string, string>>({});
  const [mutOp, setMutOp] = useState<Record<string, EventAttributeMutation['operation']>>({});
  const [mutVal, setMutVal] = useState<Record<string, string>>({});

  // Typed Orchestrated Action inline picker state per rule
  const [oaType, setOaType] = useState<Record<string, OrchestratedActionType>>({});
  const [oaTarget, setOaTarget] = useState<Record<string, string>>({});
  const [oaParams, setOaParams] = useState<Record<string, string>>({});
  const [oaFail, setOaFail] = useState<
    Record<string, StructuredOrchestratedAction['onFailure']>
  >({});

  // Create New Event/Action Dialog State
  const [createOpen, setCreateOpen] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftCat, setDraftCat] = useState<EventActionCategory>('JML');
  const [draftTriggerKind, setDraftTriggerKind] = useState<EventTriggerKind>('Update');
  const [draftTimerSchedule, setDraftTimerSchedule] = useState('Daily 06:00 SAST');
  const [draftTargetObj, setDraftTargetObj] = useState<EventTargetObject>('Identity');
  const [draftJmlTieIn, setDraftJmlTieIn] = useState<EventJmlTieIn>('Leaver');
  const [draftEngine, setDraftEngine] =
    useState<LifecycleEventRule['assignedEngine']>('Policy Engine');
  const [draftFilterProp, setDraftFilterProp] = useState('department');
  const [draftFilterOp, setDraftFilterOp] =
    useState<EventPropertyFilter['operator']>('equals');
  const [draftFilterVal, setDraftFilterVal] = useState('Finance');
  const [draftContextOp, setDraftContextOp] = useState<'ANY_OF' | 'ALL_OF' | 'NONE_OF'>('ANY_OF');
  const [draftContexts, setDraftContexts] = useState<string[]>(['EMEA Finance']);
  const [draftEnableEntScope, setDraftEnableEntScope] = useState(false);
  const [draftEntName, setDraftEntName] = useState('SAP:FI_PAYMENT_APPROVER');
  const [draftReconMode, setDraftReconMode] = useState<ReconciliationFilterMode>(
    'Unreconciled (Direct Drift) Only'
  );
  const [draftMutTarget, setDraftMutTarget] =
    useState<EventAttributeMutation['targetObject']>('Triggering Object');
  const [draftMutProp, setDraftMutProp] = useState('riskScore');
  const [draftMutOp, setDraftMutOp] =
    useState<EventAttributeMutation['operation']>('Set Value');
  const [draftMutVal, setDraftMutVal] = useState('85');
  const [draftOaType, setDraftOaType] =
    useState<OrchestratedActionType>('revoke-entitlement');
  const [draftOaTarget, setDraftOaTarget] = useState('SAP:FI_PAYMENT_APPROVER');
  const [draftOaParams, setDraftOaParams] = useState('graceDays=0, auditReason=EventRule');
  const [draftDryRun, setDraftDryRun] = useState(false);

  const allEntitlementChoices = useMemo(() => {
    const set = new Set<string>(SAMPLE_TARGET_ENTITLEMENTS);
    entitlements.forEach((e) => set.add(e.name));
    return Array.from(set);
  }, [entitlements]);

  const targetOptionsForAction = (actionType: OrchestratedActionType): string[] => {
    const meta = getOrchestratedActionMeta(actionType);
    switch (meta.targetSourceKind) {
      case 'entitlement':
        return allEntitlementChoices;
      case 'connector':
        return [
          'All Connected Systems',
          ...configuredConnectors.map((c) => c.name),
        ];
      case 'ad-ou':
        return [
          'Resolve via OU Assignment Policy',
          ...adOus.map((ou) => `${ou.name} (${ou.distinguishedName})`),
        ];
      case 'license-sku':
        return licenseSkus.map((s) => s.name);
      case 'powershell-script': {
        const psConnectors = configuredConnectors.filter(
          (c) => c.connectorType === 'powershell'
        );
        const list: string[] = [];
        psConnectors.forEach((c) => {
          [
            'New-Account.ps1',
            'Set-Account.ps1',
            'Disable-Account.ps1',
            'Manage-Entitlement.ps1',
          ].forEach((sc) => list.push(`${c.name} · ${sc}`));
        });
        return list.length > 0
          ? list
          : ['Legacy Payroll SQL Engine · Disable-Account.ps1'];
      }
      case 'workflow':
        return [
          ...lifecycleWorkflows.map((w) => `${w.code} · ${w.name}`),
          ...customWorkflows.map((w) => `${w.code} · ${w.name}`),
        ];
      case 'reviewer-role':
        return [
          'Entitlement Owner → SecOps Escalation',
          'Direct Manager → Department Head',
          'Application Owner',
          'AD Technical Custodian (David Kalu)',
        ];
      case 'owner-target':
        return [
          'Skip-Level Manager / Department Head',
          'IAM Operations Queue',
          'SecOps Custodian Pool',
        ];
      case 'email-recipient':
        return [
          'Manager + IAM Operations',
          'Hiring Manager + IT Service Desk',
          'Contractor Sponsor',
          'Entitlement Owner',
          'Affected Identity + Manager',
        ];
      case 'itsm-channel':
        return [
          'ServiceNow IAM Queue',
          'Governance Assurance GA-CTRL-07 Deletion Queue',
          'Jira Service Management (SecOps)',
          'Microsoft Teams SecOps Webhook',
        ];
    }
  };

  const propertiesForObject = (targetObj: EventTargetObject): string[] => {
    const base = EVENT_OBJECT_PROPERTIES[targetObj] ?? [];
    // Also merge any custom properties added in Schema Studio for Identity/Core objects
    const schemaMatch = schemaObjects.find(
      (so) =>
        (targetObj === 'Identity' && so.code === 'CORE_IDENTITY') ||
        so.name.toLowerCase().includes(targetObj.toLowerCase())
    );
    const customProps = schemaMatch ? schemaMatch.properties.map((p) => p.key) : [];
    return Array.from(new Set([...base, ...customProps]));
  };

  const filteredRules = useMemo(() => {
    return rules.filter((r) => {
      if (categoryFilter !== 'All' && r.eventCategory !== categoryFilter) return false;
      if (triggerFilter !== 'All' && r.triggerKind !== triggerFilter) return false;
      return true;
    });
  }, [rules, categoryFilter, triggerFilter]);

  const handleCreateRule = () => {
    if (!draftName.trim()) return;
    const prefix =
      draftCat === 'JML'
        ? 'EVT-JML'
        : draftCat === 'Entitlement'
          ? 'EVT-ENT'
          : draftCat === 'AD OU'
            ? 'EVT-ADOU'
            : draftCat === 'License'
              ? 'EVT-LIC'
              : draftCat === 'Non-Human / AI'
                ? 'EVT-NHI'
                : 'EVT-CFG';

    const eventKey = `${draftTargetObj.replace(/\s+/g, '')}.${draftTriggerKind}.${draftName
      .trim()
      .replace(/[^a-zA-Z0-9]+/g, '')
      .slice(0, 18)}`;

    addLifecycleEventRule({
      code: `${prefix}-${String(rules.length + 1).padStart(2, '0')}`,
      name: draftName.trim(),
      eventCategory: draftCat,
      triggerKind: draftTriggerKind,
      triggerEvent: eventKey,
      timerSchedule: draftTriggerKind === 'Timer' ? draftTimerSchedule.trim() : undefined,
      targetObject: draftTargetObj,
      jmlTieIn: draftJmlTieIn,
      propertyFilters: draftFilterProp.trim()
        ? [
            {
              id: `pf-${Date.now()}`,
              property: draftFilterProp.trim(),
              operator: draftFilterOp,
              value: draftFilterVal.trim() || '*',
            },
          ]
        : [],
      contextFilter:
        draftTargetObj === 'Identity' && draftContexts.length > 0
          ? { operator: draftContextOp, contexts: draftContexts }
          : undefined,
      entitlementScope: draftEnableEntScope
        ? {
            enabled: true,
            entitlementName: draftEntName,
            reconciliationMode: draftReconMode,
          }
        : undefined,
      conditionExpression: `${draftTargetObj.toLowerCase()}.${draftFilterProp} ${draftFilterOp} "${draftFilterVal}"${
        draftEnableEntScope ? ` && entitlement(${draftReconMode})` : ''
      }`,
      assignedEngine: draftEngine,
      attributeMutations: draftMutProp.trim()
        ? [
            {
              id: `mut-${Date.now()}`,
              targetObject: draftMutTarget,
              property: draftMutProp.trim(),
              operation: draftMutOp,
              value: draftMutVal.trim() || '""',
            },
          ]
        : [],
      orchestratedActions: [
        {
          id: `oa-${Date.now()}`,
          actionType: draftOaType,
          engine: getOrchestratedActionMeta(draftOaType).engine,
          targetRef: draftOaTarget,
          parameters: draftOaParams.trim() || getOrchestratedActionMeta(draftOaType).defaultParams,
          onFailure: 'Halt & Raise Exception',
        },
      ],
      actions: [
        `${getOrchestratedActionMeta(draftOaType).label} → ${draftOaTarget}`,
      ],
      enabled: true,
      dryRunOnly: draftDryRun,
      priority: 100 + rules.length * 10,
    });

    setDraftName('');
    setCreateOpen(false);
  };

  const simulateRulePreview = (rule: LifecycleEventRule): {
    matchedCount: number;
    matchedSummary: string;
    reconcileNote: string;
  } => {
    if (rule.targetObject === 'Identity') {
      const matched = people.filter((p) => {
        const typeF = rule.propertyFilters.find((f) => f.property === 'type');
        if (typeF && typeF.operator === 'equals') {
          return p.type.toLowerCase() === typeF.value.toLowerCase();
        }
        return true;
      });
      return {
        matchedCount: matched.length,
        matchedSummary: matched
          .slice(0, 3)
          .map((p) => p.name)
          .join(', '),
        reconcileNote: rule.contextFilter
          ? `Context (${rule.contextFilter.operator}): ${rule.contextFilter.contexts.join(', ')}`
          : 'Evaluated across all active Identity contexts',
      };
    }
    if (rule.targetObject === 'Entitlement') {
      const matched = entitlements.filter((e) => {
        if (!rule.entitlementScope?.enabled) return true;
        if (
          rule.entitlementScope.reconciliationMode ===
            'Unreconciled (Direct Drift) Only' &&
          e.status !== 'Drift'
        ) {
          return false;
        }
        if (
          rule.entitlementScope.reconciliationMode === 'Reconciled Only' &&
          e.status !== 'Reconciled'
        ) {
          return false;
        }
        return true;
      });
      return {
        matchedCount: matched.length,
        matchedSummary:
          matched
            .slice(0, 3)
            .map((e) => `${e.name} (${e.status})`)
            .join(', ') || '0 matching entitlements currently',
        reconcileNote: rule.entitlementScope?.enabled
          ? `Reconciliation Gate: ${rule.entitlementScope.reconciliationMode}`
          : 'All reconciliation states included',
      };
    }
    if (rule.targetObject === 'Active Directory OU') {
      return {
        matchedCount: adOus.length,
        matchedSummary: adOus
          .slice(0, 3)
          .map((o) => o.name)
          .join(', '),
        reconcileNote: 'Evaluated against objectGUID-correlated AD OU hierarchy',
      };
    }
    if (rule.targetObject === 'License SKU') {
      return {
        matchedCount: licenseSkus.length,
        matchedSummary: licenseSkus
          .slice(0, 3)
          .map((s) => s.shortLabel)
          .join(', '),
        reconcileNote: rule.entitlementScope?.enabled
          ? `Reconciliation Gate: ${rule.entitlementScope.reconciliationMode}`
          : 'Evaluated across all SKU pools',
      };
    }
    return {
      matchedCount: nonHumans.length,
      matchedSummary: nonHumans
        .slice(0, 3)
        .map((n) => n.name)
        .join(', '),
      reconcileNote: 'Live evaluation against target object catalog',
    };
  };

  return (
    <div className="space-y-4">
      {/* Header & Create Button */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
            <Zap className="h-3 w-3" />
            <span>Unified Events &amp; Actions Engine</span>
          </div>
          {!compactHeader && (
            <h2 className="mt-1 font-heading text-base font-bold text-[#0F172A]">
              Object-Aware Events, Property Filters, Reconciliation Gates &amp; Attribute Mutations
            </h2>
          )}
          <p className="mt-0.5 text-xs text-slate-500">
            Trigger on <strong>Create</strong>, <strong>Update</strong>, <strong>Delete</strong>, or{' '}
            <strong>Timer</strong> across any object, filter by properties, Identity contexts &amp; entitlement reconciliation state, and mutate any target attribute. JML-linked rules automatically update Lifecycle Overview &amp; Calculated Changes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowActionCatalog((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0EA5E9] hover:text-[#0284C7]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>
              {showActionCatalog
                ? 'Hide Action Catalog'
                : `Action Catalog (${ORCHESTRATED_ACTION_CATALOG.length})`}
            </span>
          </button>

          <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
          <Dialog.Trigger asChild>
            <button
              type="button"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#0284C7]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Create Event / Action Rule</span>
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs" />
            <Dialog.Content className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[95vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <Dialog.Title className="font-display text-lg font-extrabold text-[#0F172A]">
                    Create Event &amp; Action Rule
                  </Dialog.Title>
                  <Dialog.Description className="text-xs text-slate-500">
                    Define trigger, target object, property &amp; context filters, entitlement reconciliation check, and attribute mutations.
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

              <div className="mt-4 space-y-4 text-xs">
                {/* 1. Core Identity & Category */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                  <div className="sm:col-span-6">
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Rule Name
                    </label>
                    <input
                      type="text"
                      value={draftName}
                      onChange={(e) => setDraftName(e.target.value)}
                      placeholder="e.g. Revoke Unreconciled AWS Admin on Contractor Exit"
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Category
                    </label>
                    <select
                      value={draftCat}
                      onChange={(e) => setDraftCat(e.target.value as EventActionCategory)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Trigger Mode
                    </label>
                    <select
                      value={draftTriggerKind}
                      onChange={(e) => setDraftTriggerKind(e.target.value as EventTriggerKind)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold"
                    >
                      {TRIGGER_KINDS.map((tk) => (
                        <option key={tk} value={tk}>
                          {tk}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 2. Target Object, JML Tie-In, Engine */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Target Object
                    </label>
                    <select
                      value={draftTargetObj}
                      onChange={(e) => {
                        const next = e.target.value as EventTargetObject;
                        setDraftTargetObj(next);
                        const props = propertiesForObject(next);
                        setDraftFilterProp(props[0] ?? 'status');
                        setDraftMutProp(props[0] ?? 'status');
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold"
                    >
                      {TARGET_OBJECTS.map((obj) => (
                        <option key={obj} value={obj}>
                          {obj}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Holistic JML Tie-In
                    </label>
                    <select
                      value={draftJmlTieIn}
                      onChange={(e) => setDraftJmlTieIn(e.target.value as EventJmlTieIn)}
                      className="mt-1 w-full rounded-xl border border-sky-200 bg-sky-50/60 px-2.5 py-2 text-xs font-bold text-[#0284C7]"
                    >
                      <option value="Leaver">Leaver (Shows in Predicted Leavers)</option>
                      <option value="Mover">Mover (Shows in Mover Delta)</option>
                      <option value="Joiner">Joiner (Day-1 Onboarding)</option>
                      <option value="Rehire">Rehire Detection</option>
                      <option value="All JML">All JML (Joiner + Mover + Leaver)</option>
                      <option value="None">Standalone (Non-JML)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Assigned Engine
                    </label>
                    <select
                      value={draftEngine}
                      onChange={(e) =>
                        setDraftEngine(e.target.value as LifecycleEventRule['assignedEngine'])
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-2.5 py-2 text-xs font-semibold"
                    >
                      <option value="JML Engine">JML Engine</option>
                      <option value="Policy Engine">Policy Engine</option>
                      <option value="Workflow Engine">Workflow Engine</option>
                      <option value="Provisioning Engine">Provisioning Engine</option>
                    </select>
                  </div>
                </div>

                {draftTriggerKind === 'Timer' && (
                  <div>
                    <label className="block font-mono text-[10px] font-semibold text-slate-500 uppercase">
                      Timer / Cron Schedule
                    </label>
                    <input
                      type="text"
                      value={draftTimerSchedule}
                      onChange={(e) => setDraftTimerSchedule(e.target.value)}
                      placeholder="e.g. Daily 06:00 SAST or T-7d before exit"
                      className="mt-1 w-full rounded-xl border border-amber-200 bg-amber-50/40 px-3 py-2 font-mono text-xs"
                    />
                  </div>
                )}

                {/* 3. Property Filter */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <div className="font-mono text-[10px] font-bold text-slate-600 uppercase">
                    Object Property Filter ({draftTargetObj})
                  </div>
                  <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <select
                      value={draftFilterProp}
                      onChange={(e) => setDraftFilterProp(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                    >
                      {propertiesForObject(draftTargetObj).map((prop) => (
                        <option key={prop} value={prop}>
                          {prop}
                        </option>
                      ))}
                    </select>
                    <select
                      value={draftFilterOp}
                      onChange={(e) =>
                        setDraftFilterOp(e.target.value as EventPropertyFilter['operator'])
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                    >
                      <option value="equals">equals</option>
                      <option value="not_equals">not_equals</option>
                      <option value="contains">contains</option>
                      <option value="greater_than">greater_than</option>
                      <option value="less_than">less_than</option>
                      <option value="is_empty">is_empty</option>
                      <option value="changed_to">changed_to</option>
                    </select>
                    <input
                      type="text"
                      value={draftFilterVal}
                      onChange={(e) => setDraftFilterVal(e.target.value)}
                      placeholder="Match value"
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>

                  {/* Identity Context Filter */}
                  {draftTargetObj === 'Identity' && (
                    <div className="mt-3 border-t border-slate-200/80 pt-3">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                          Identity Context Filter
                        </span>
                        <select
                          value={draftContextOp}
                          onChange={(e) =>
                            setDraftContextOp(e.target.value as typeof draftContextOp)
                          }
                          className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[10px]"
                        >
                          <option value="ANY_OF">ANY_OF</option>
                          <option value="ALL_OF">ALL_OF</option>
                          <option value="NONE_OF">NONE_OF</option>
                        </select>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {AVAILABLE_IDENTITY_CONTEXTS.map((ctx) => {
                          const selected = draftContexts.includes(ctx);
                          return (
                            <button
                              key={ctx}
                              type="button"
                              onClick={() =>
                                setDraftContexts((prev) =>
                                  selected ? prev.filter((c) => c !== ctx) : [...prev, ctx]
                                )
                              }
                              className={cn(
                                'cursor-pointer rounded-full border px-2.5 py-0.5 text-[10px] font-semibold',
                                selected
                                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                                  : 'border-slate-200 bg-white text-slate-500'
                              )}
                            >
                              {ctx}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 4. Entitlement Targeting & Reconciliation State */}
                <div className="rounded-xl border border-indigo-200/70 bg-indigo-50/30 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-indigo-800 uppercase">
                      Target Specific Entitlement &amp; Reconciliation Check
                    </span>
                    <Switch.Root
                      checked={draftEnableEntScope}
                      onCheckedChange={setDraftEnableEntScope}
                      className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-indigo-600"
                    >
                      <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                    </Switch.Root>
                  </div>
                  {draftEnableEntScope && (
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[9px] text-slate-500 uppercase">
                          Target Entitlement
                        </label>
                        <select
                          value={draftEntName}
                          onChange={(e) => setDraftEntName(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        >
                          {allEntitlementChoices.map((ent) => (
                            <option key={ent} value={ent}>
                              {ent}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-mono text-[9px] text-slate-500 uppercase">
                          Reconciliation State Requirement
                        </label>
                        <select
                          value={draftReconMode}
                          onChange={(e) =>
                            setDraftReconMode(e.target.value as ReconciliationFilterMode)
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs"
                        >
                          {RECONCILIATION_MODES.map((rm) => (
                            <option key={rm} value={rm}>
                              {rm}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>

                {/* 5. Attribute / Property Mutation */}
                <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-3.5">
                  <div className="font-mono text-[10px] font-bold text-emerald-800 uppercase">
                    Attribute / Property Modification Action
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <select
                      value={draftMutTarget}
                      onChange={(e) =>
                        setDraftMutTarget(
                          e.target.value as EventAttributeMutation['targetObject']
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px]"
                    >
                      <option value="Triggering Object">Triggering Object</option>
                      <option value="Related Identity">Related Identity</option>
                      <option value="Target Account">Target Account</option>
                      <option value="Target Entitlement">Target Entitlement</option>
                      <option value="Target AD OU">Target AD OU</option>
                    </select>
                    <input
                      type="text"
                      value={draftMutProp}
                      onChange={(e) => setDraftMutProp(e.target.value)}
                      placeholder="Property key"
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[11px]"
                    />
                    <select
                      value={draftMutOp}
                      onChange={(e) =>
                        setDraftMutOp(
                          e.target.value as EventAttributeMutation['operation']
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px]"
                    >
                      <option value="Set Value">Set Value</option>
                      <option value="Append">Append</option>
                      <option value="Clear">Clear</option>
                      <option value="Increment">Increment</option>
                      <option value="Compute Expression">Compute Expression</option>
                    </select>
                    <input
                      type="text"
                      value={draftMutVal}
                      onChange={(e) => setDraftMutVal(e.target.value)}
                      placeholder="New value / expr"
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 font-mono text-[11px]"
                    />
                  </div>
                </div>

                {/* 6. Typed Orchestrated Action & Dry-Run */}
                <div className="space-y-2.5 rounded-xl border border-sky-200/80 bg-sky-50/30 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                      Orchestrated Action (Bound to Platform Capability)
                    </span>
                    <label className="flex items-center gap-1.5 font-mono text-[10px] font-semibold text-slate-600">
                      <span>Dry-Run Only</span>
                      <Switch.Root
                        checked={draftDryRun}
                        onCheckedChange={setDraftDryRun}
                        className="relative h-5 w-9 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-amber-500"
                      >
                        <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[18px]" />
                      </Switch.Root>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block font-mono text-[9px] text-slate-500 uppercase">
                        Action Type ({getOrchestratedActionMeta(draftOaType).engine})
                      </label>
                      <select
                        value={draftOaType}
                        onChange={(e) => {
                          const next = e.target.value as OrchestratedActionType;
                          setDraftOaType(next);
                          const opts = targetOptionsForAction(next);
                          setDraftOaTarget(opts[0] ?? getOrchestratedActionMeta(next).defaultTarget);
                          setDraftOaParams(getOrchestratedActionMeta(next).defaultParams);
                        }}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                      >
                        {ORCHESTRATED_ACTION_CATALOG.map((item) => (
                          <option key={item.type} value={item.type}>
                            [{item.group.split(' ')[0]}] {item.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block font-mono text-[9px] text-slate-500 uppercase">
                        Target ({getOrchestratedActionMeta(draftOaType).sourceModule})
                      </label>
                      <select
                        value={draftOaTarget}
                        onChange={(e) => setDraftOaTarget(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                      >
                        {targetOptionsForAction(draftOaType).map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-mono text-[9px] text-slate-500 uppercase">
                      Action Parameters (key=value)
                    </label>
                    <input
                      type="text"
                      value={draftOaParams}
                      onChange={(e) => setDraftOaParams(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                    />
                  </div>
                </div>
              </div>

              <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="cursor-pointer rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                  >
                    Cancel
                  </button>
                </Dialog.Close>
                <button
                  type="button"
                  onClick={handleCreateRule}
                  disabled={!draftName.trim()}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#0EA5E9] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0284C7] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Save Event &amp; Action Rule</span>
                </button>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        </div>
      </div>

      {/* Collapsible Built-In Orchestrated Action Catalog Reference */}
      {showActionCatalog && (
        <div className="rounded-2xl border border-sky-200/80 bg-sky-50/30 p-4">
          <div className="flex items-center justify-between border-b border-sky-200/60 pb-2.5">
            <div>
              <div className="font-heading text-xs font-bold text-[#0F172A]">
                IDENTRA Executable Action Catalog ({ORCHESTRATED_ACTION_CATALOG.length} Typed Capabilities)
              </div>
              <p className="text-[11px] text-slate-500">
                Every orchestrated action binds directly to a real IDENTRA engine and module (Connectors, AD OUs, License SKUs, Workflows, PowerShell scripts, or Email Templates)—never free-text guesses.
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ORCHESTRATED_ACTION_CATALOG.map((item) => (
              <div
                key={item.type}
                className="rounded-xl border border-slate-200 bg-white p-3 text-xs"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="font-bold text-[#0F172A]">{item.label}</span>
                  <span className="shrink-0 rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                    {item.engine}
                  </span>
                </div>
                <div className="mt-1 font-mono text-[10px] text-slate-500">
                  Lives in: {item.sourceModule}
                </div>
                <div className="mt-1 truncate font-mono text-[9px] text-slate-400">
                  Params: {item.defaultParams}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Category & Trigger Type Filter Strips */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={cn(
              'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold',
              categoryFilter === 'All'
                ? 'border-[#0F172A] bg-[#0F172A] text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            )}
          >
            All Categories ({rules.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = rules.filter((r) => r.eventCategory === cat).length;
            if (count === 0 && categoryFilter !== cat) return null;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold',
                  categoryFilter === cat
                    ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                )}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...TRIGGER_KINDS] as const).map((tk) => (
            <button
              key={tk}
              type="button"
              onClick={() => setTriggerFilter(tk)}
              className={cn(
                'cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold',
                triggerFilter === tk
                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                  : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
              )}
            >
              {tk === 'All' ? 'All Triggers' : tk}
            </button>
          ))}
        </div>
      </div>

      {/* Rules List */}
      <div className="space-y-4">
        {filteredRules.map((rule) => {
          const objProps = propertiesForObject(rule.targetObject);
          const simPreview = simulatedRuleId === rule.id ? simulateRulePreview(rule) : null;

          return (
            <div
              key={rule.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              {/* Top Row: Badges + Title + Controls */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {rule.code}
                    </span>
                    <span className="rounded-full bg-[#0F172A] px-2.5 py-0.5 font-mono text-[10px] font-bold text-white">
                      {rule.eventCategory}
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-bold',
                        triggerKindBadge(rule.triggerKind)
                      )}
                    >
                      {rule.triggerKind === 'Timer' && <Clock className="h-2.5 w-2.5" />}
                      On {rule.triggerKind}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-700">
                      Object: {rule.targetObject}
                    </span>
                    {rule.jmlTieIn !== 'None' && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                        <Layers className="h-2.5 w-2.5" />
                        JML Tie-In: {rule.jmlTieIn}
                      </span>
                    )}
                    {rule.entitlementScope?.enabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                        <KeyRound className="h-2.5 w-2.5" />
                        {rule.entitlementScope.reconciliationMode}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={rule.name}
                      onChange={(e) =>
                        updateLifecycleEventRule(rule.id, { name: e.target.value })
                      }
                      className="min-w-[260px] flex-1 rounded bg-transparent font-heading text-sm font-bold text-[#0F172A] hover:bg-slate-50 focus:bg-[#F8FAFC] focus:px-2 focus:outline-none"
                    />
                    {rule.timerSchedule && (
                      <span className="font-mono text-[10px] text-amber-700">
                        Schedule: {rule.timerSchedule}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSimulatedRuleId((prev) => (prev === rule.id ? null : rule.id))
                    }
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-[#0284C7] hover:bg-sky-100"
                  >
                    <Play className="h-3 w-3" />
                    <span>{simPreview ? 'Hide Test' : 'Test Rule'}</span>
                  </button>

                  <select
                    value={rule.jmlTieIn}
                    onChange={(e) =>
                      updateLifecycleEventRule(rule.id, {
                        jmlTieIn: e.target.value as EventJmlTieIn,
                      })
                    }
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2 py-1 font-mono text-[10px] font-semibold text-slate-700"
                    title="Lifecycle JML Tie-In"
                  >
                    <option value="None">No JML Tie-In</option>
                    <option value="Joiner">Tie: Joiner</option>
                    <option value="Mover">Tie: Mover</option>
                    <option value="Leaver">Tie: Leaver</option>
                    <option value="Rehire">Tie: Rehire</option>
                    <option value="All JML">Tie: All JML</option>
                  </select>

                  <label className="flex items-center gap-1 font-mono text-[10px] text-slate-500">
                    <span>Dry</span>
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

                  <label className="flex items-center gap-1 font-mono text-[10px] text-slate-500">
                    <span>On</span>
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
                    title="Delete rule"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Live Dry-Run Test Output */}
              {simPreview && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      <span>
                        Dry-Run Matched {simPreview.matchedCount} live {rule.targetObject}(s):{' '}
                        <span className="font-mono">{simPreview.matchedSummary}</span>
                      </span>
                    </div>
                    <div className="font-mono text-[10px] text-emerald-800">
                      {simPreview.reconcileNote} · Will apply {rule.attributeMutations.length}{' '}
                      property mutation(s) &amp; {rule.orchestratedActions.length} orchestrated action(s) via {rule.assignedEngine}.
                    </div>
                  </div>
                  <Sparkles className="h-4 w-4 text-emerald-600" />
                </div>
              )}

              {/* 2-Column Body: Left = Filters, Contexts & Entitlement Reconciliation | Right = Attribute Mutations & Actions */}
              <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* LEFT: FILTERS & SCOPE */}
                <div className="space-y-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 lg:col-span-6">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-slate-500 uppercase">
                      <Filter className="h-3 w-3 text-[#0EA5E9]" />
                      <span>Property Filters ({rule.propertyFilters.length})</span>
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">
                      Engine: {rule.assignedEngine}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {rule.propertyFilters.map((pf) => (
                      <div
                        key={pf.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-[#0F172A]">{pf.property}</span>
                          <span className="text-[#0284C7]">{pf.operator}</span>
                          <span className="text-slate-600">{pf.value}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeEventPropertyFilter(rule.id, pf.id)}
                          className="cursor-pointer text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {/* Inline Add Property Filter */}
                    <div className="grid grid-cols-12 gap-1.5 pt-1">
                      <select
                        value={pfProp[rule.id] ?? objProps[0] ?? 'status'}
                        onChange={(e) =>
                          setPfProp((p) => ({ ...p, [rule.id]: e.target.value }))
                        }
                        className="col-span-4 rounded-lg border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px]"
                      >
                        {objProps.map((pr) => (
                          <option key={pr} value={pr}>
                            {pr}
                          </option>
                        ))}
                      </select>
                      <select
                        value={pfOp[rule.id] ?? 'equals'}
                        onChange={(e) =>
                          setPfOp((p) => ({
                            ...p,
                            [rule.id]: e.target.value as EventPropertyFilter['operator'],
                          }))
                        }
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-1 py-1 font-mono text-[10px]"
                      >
                        <option value="equals">equals</option>
                        <option value="not_equals">not_equals</option>
                        <option value="contains">contains</option>
                        <option value="greater_than">&gt;</option>
                        <option value="less_than">&lt;</option>
                        <option value="is_empty">is_empty</option>
                        <option value="changed_to">changed_to</option>
                      </select>
                      <input
                        type="text"
                        value={pfVal[rule.id] ?? ''}
                        onChange={(e) =>
                          setPfVal((p) => ({ ...p, [rule.id]: e.target.value }))
                        }
                        placeholder="Value"
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-[10px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = (pfVal[rule.id] ?? '').trim();
                          if (!v) return;
                          addEventPropertyFilter(rule.id, {
                            property: pfProp[rule.id] ?? objProps[0] ?? 'status',
                            operator: pfOp[rule.id] ?? 'equals',
                            value: v,
                          });
                          setPfVal((p) => ({ ...p, [rule.id]: '' }));
                        }}
                        className="col-span-2 inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#0F172A] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#0EA5E9]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Identity Contexts (when targeting Identity) */}
                  {rule.targetObject === 'Identity' && (
                    <div className="border-t border-slate-200/80 pt-2.5">
                      <div className="flex items-center justify-between font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                        <span>Identity Contexts ({rule.contextFilter?.operator ?? 'ANY_OF'})</span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {AVAILABLE_IDENTITY_CONTEXTS.map((ctx) => {
                          const active = rule.contextFilter?.contexts.includes(ctx) ?? false;
                          return (
                            <button
                              key={ctx}
                              type="button"
                              onClick={() => {
                                const current = rule.contextFilter?.contexts ?? [];
                                const next = active
                                  ? current.filter((c) => c !== ctx)
                                  : [...current, ctx];
                                updateLifecycleEventRule(rule.id, {
                                  contextFilter:
                                    next.length > 0
                                      ? {
                                          operator: rule.contextFilter?.operator ?? 'ANY_OF',
                                          contexts: next,
                                        }
                                      : undefined,
                                });
                              }}
                              className={cn(
                                'cursor-pointer rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors',
                                active
                                  ? 'border-[#0EA5E9] bg-sky-50 text-[#0284C7]'
                                  : 'border-slate-200 bg-white text-slate-400 hover:text-slate-600'
                              )}
                            >
                              {ctx}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Entitlement & Reconciliation Scope */}
                  <div className="border-t border-slate-200/80 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-indigo-700 uppercase">
                        Entitlement &amp; Reconciliation Gate
                      </span>
                      <Switch.Root
                        checked={Boolean(rule.entitlementScope?.enabled)}
                        onCheckedChange={(checked) =>
                          updateLifecycleEventRule(rule.id, {
                            entitlementScope: checked
                              ? {
                                  enabled: true,
                                  entitlementName:
                                    rule.entitlementScope?.entitlementName ?? 'Any Entitlement',
                                  reconciliationMode:
                                    rule.entitlementScope?.reconciliationMode ??
                                    'Unreconciled (Direct Drift) Only',
                                }
                              : undefined,
                          })
                        }
                        className="relative h-4 w-8 cursor-pointer rounded-full bg-slate-200 transition-colors data-[state=checked]:bg-indigo-600"
                      >
                        <Switch.Thumb className="block h-3 w-3 translate-x-0.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[16px]" />
                      </Switch.Root>
                    </div>
                    {rule.entitlementScope?.enabled && (
                      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        <select
                          value={rule.entitlementScope.entitlementName}
                          onChange={(e) =>
                            updateLifecycleEventRule(rule.id, {
                              entitlementScope: {
                                ...rule.entitlementScope!,
                                entitlementName: e.target.value,
                              },
                            })
                          }
                          className="rounded-lg border border-indigo-200 bg-white px-2 py-1 font-mono text-[10px] text-[#0F172A]"
                        >
                          {allEntitlementChoices.map((ent) => (
                            <option key={ent} value={ent}>
                              {ent}
                            </option>
                          ))}
                        </select>
                        <select
                          value={rule.entitlementScope.reconciliationMode}
                          onChange={(e) =>
                            updateLifecycleEventRule(rule.id, {
                              entitlementScope: {
                                ...rule.entitlementScope!,
                                reconciliationMode: e.target
                                  .value as ReconciliationFilterMode,
                              },
                            })
                          }
                          className="rounded-lg border border-indigo-200 bg-white px-2 py-1 font-mono text-[10px] font-semibold text-indigo-800"
                        >
                          {RECONCILIATION_MODES.map((rm) => (
                            <option key={rm} value={rm}>
                              {rm}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>
                </div>

                {/* RIGHT: ATTRIBUTE / PROPERTY MUTATIONS & ACTIONS */}
                <div className="space-y-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-3.5 lg:col-span-6">
                  <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-700 uppercase">
                    <Sliders className="h-3 w-3" />
                    <span>
                      Attribute / Property Modifications ({rule.attributeMutations.length})
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {rule.attributeMutations.map((mut) => (
                      <div
                        key={mut.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200/70 bg-white px-2.5 py-1.5 font-mono text-[11px]"
                      >
                        <div className="flex flex-wrap items-center gap-1">
                          <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[9px] font-bold text-emerald-700">
                            {mut.targetObject}
                          </span>
                          <span className="font-bold text-[#0F172A]">{mut.property}</span>
                          <span className="text-slate-400">({mut.operation})</span>
                          <span className="text-[#0284C7]">→ {mut.value}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeEventAttributeMutation(rule.id, mut.id)}
                          className="cursor-pointer text-slate-400 hover:text-rose-600"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}

                    {/* Inline Add Attribute Mutation */}
                    <div className="grid grid-cols-12 gap-1.5 pt-1">
                      <select
                        value={mutTarget[rule.id] ?? 'Triggering Object'}
                        onChange={(e) =>
                          setMutTarget((p) => ({
                            ...p,
                            [rule.id]: e.target
                              .value as EventAttributeMutation['targetObject'],
                          }))
                        }
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-1 py-1 text-[10px]"
                      >
                        <option value="Triggering Object">Trigger Obj</option>
                        <option value="Related Identity">Identity</option>
                        <option value="Target Account">Account</option>
                        <option value="Target Entitlement">Entitlement</option>
                        <option value="Target AD OU">AD OU</option>
                      </select>
                      <input
                        type="text"
                        value={mutProp[rule.id] ?? ''}
                        onChange={(e) =>
                          setMutProp((p) => ({ ...p, [rule.id]: e.target.value }))
                        }
                        placeholder="property"
                        className="col-span-3 rounded-lg border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px]"
                      />
                      <select
                        value={mutOp[rule.id] ?? 'Set Value'}
                        onChange={(e) =>
                          setMutOp((p) => ({
                            ...p,
                            [rule.id]: e.target
                              .value as EventAttributeMutation['operation'],
                          }))
                        }
                        className="col-span-2 rounded-lg border border-slate-200 bg-white px-1 py-1 text-[10px]"
                      >
                        <option value="Set Value">Set</option>
                        <option value="Append">Append</option>
                        <option value="Clear">Clear</option>
                        <option value="Increment">Inc</option>
                        <option value="Compute Expression">Expr</option>
                      </select>
                      <input
                        type="text"
                        value={mutVal[rule.id] ?? ''}
                        onChange={(e) =>
                          setMutVal((p) => ({ ...p, [rule.id]: e.target.value }))
                        }
                        placeholder="value"
                        className="col-span-2 rounded-lg border border-slate-200 bg-white px-1.5 py-1 font-mono text-[10px]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const prop = (mutProp[rule.id] ?? '').trim();
                          if (!prop) return;
                          addEventAttributeMutation(rule.id, {
                            targetObject: mutTarget[rule.id] ?? 'Triggering Object',
                            property: prop,
                            operation: mutOp[rule.id] ?? 'Set Value',
                            value: (mutVal[rule.id] ?? '').trim() || '""',
                          });
                          setMutProp((p) => ({ ...p, [rule.id]: '' }));
                          setMutVal((p) => ({ ...p, [rule.id]: '' }));
                        }}
                        className="col-span-2 inline-flex cursor-pointer items-center justify-center rounded-lg bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-700"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {/* Typed Orchestrated Actions (Live-Bound to Platform Capabilities) */}
                  <div className="border-t border-slate-200/80 pt-2.5">
                    <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-[#0284C7] uppercase">
                      <GitBranch className="h-3 w-3 text-[#0EA5E9]" />
                      <span>
                        Orchestrated Actions ({rule.orchestratedActions.length}) — Typed &amp; Live-Bound
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-1.5">
                      {rule.orchestratedActions.map((oa, idx) => {
                        const meta = getOrchestratedActionMeta(oa.actionType);
                        return (
                          <div
                            key={oa.id}
                            className="rounded-lg border border-sky-200/70 bg-white px-2.5 py-2 text-[11px]"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono text-[10px] font-bold text-[#0284C7]">
                                    {idx + 1}.
                                  </span>
                                  <span className="font-bold text-[#0F172A]">{meta.label}</span>
                                  <span className="rounded bg-sky-50 px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0284C7]">
                                    {oa.engine}
                                  </span>
                                </div>
                                <div className="mt-0.5 font-mono text-[10px] text-slate-600">
                                  Target: <strong className="text-[#0F172A]">{oa.targetRef}</strong>
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono text-[9px] text-slate-400">
                                  <span>Params: {oa.parameters}</span>
                                  <span>·</span>
                                  <span>On Error: {oa.onFailure}</span>
                                </div>
                              </div>
                              <div className="flex shrink-0 items-center gap-0.5">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() =>
                                    moveStructuredOrchestratedAction(rule.id, oa.id, 'up')
                                  }
                                  className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                >
                                  <ArrowUp className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === rule.orchestratedActions.length - 1}
                                  onClick={() =>
                                    moveStructuredOrchestratedAction(rule.id, oa.id, 'down')
                                  }
                                  className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                                >
                                  <ArrowDown className="h-3 w-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    removeStructuredOrchestratedAction(rule.id, oa.id)
                                  }
                                  className="cursor-pointer rounded p-0.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* Structured Add Orchestrated Action Picker */}
                      {(() => {
                        const selType = oaType[rule.id] ?? 'revoke-entitlement';
                        const selMeta = getOrchestratedActionMeta(selType);
                        const targets = targetOptionsForAction(selType);
                        const selTarget = oaTarget[rule.id] ?? targets[0] ?? selMeta.defaultTarget;
                        const selParams = oaParams[rule.id] ?? selMeta.defaultParams;
                        const selFail = oaFail[rule.id] ?? 'Halt & Raise Exception';
                        return (
                          <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-2">
                            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              <select
                                value={selType}
                                onChange={(e) => {
                                  const next = e.target.value as OrchestratedActionType;
                                  const nextOpts = targetOptionsForAction(next);
                                  setOaType((p) => ({ ...p, [rule.id]: next }));
                                  setOaTarget((p) => ({
                                    ...p,
                                    [rule.id]:
                                      nextOpts[0] ?? getOrchestratedActionMeta(next).defaultTarget,
                                  }));
                                  setOaParams((p) => ({
                                    ...p,
                                    [rule.id]: getOrchestratedActionMeta(next).defaultParams,
                                  }));
                                }}
                                className="rounded border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[10px] font-semibold text-[#0F172A]"
                              >
                                {ORCHESTRATED_ACTION_CATALOG.map((item) => (
                                  <option key={item.type} value={item.type}>
                                    {item.label}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={selTarget}
                                onChange={(e) =>
                                  setOaTarget((p) => ({ ...p, [rule.id]: e.target.value }))
                                }
                                className="rounded border border-slate-200 bg-[#F8FAFC] px-2 py-1 font-mono text-[10px] text-slate-700"
                              >
                                {targets.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              <input
                                type="text"
                                value={selParams}
                                onChange={(e) =>
                                  setOaParams((p) => ({ ...p, [rule.id]: e.target.value }))
                                }
                                placeholder="key=value parameters"
                                className="min-w-[140px] flex-1 rounded border border-slate-200 bg-[#F8FAFC] px-2 py-1 font-mono text-[10px]"
                              />
                              <select
                                value={selFail}
                                onChange={(e) =>
                                  setOaFail((p) => ({
                                    ...p,
                                    [rule.id]: e.target
                                      .value as StructuredOrchestratedAction['onFailure'],
                                  }))
                                }
                                className="rounded border border-slate-200 bg-[#F8FAFC] px-1.5 py-1 font-mono text-[9px] text-slate-600"
                              >
                                <option value="Halt & Raise Exception">On Error: Halt</option>
                                <option value="Continue & Log">On Error: Continue</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => {
                                  addStructuredOrchestratedAction(rule.id, {
                                    actionType: selType,
                                    engine: selMeta.engine,
                                    targetRef: selTarget,
                                    parameters: selParams.trim() || selMeta.defaultParams,
                                    onFailure: selFail,
                                  });
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#0F172A] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[#0EA5E9]"
                              >
                                <Plus className="h-3 w-3" />
                                <span>Bind Action</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
