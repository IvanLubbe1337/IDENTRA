export type RecalculationMode =
  | 'Full Recalculation'
  | 'Partial Recalculation'
  | 'No Recalculation';

export interface JoinerPolicyConfig {
  id: string;
  code: string;
  name: string;
  enabled: boolean;
  version: string;
  triggerConditions: { field: string; operator: string; value: string }[];
  actions: string[];
  provisioningTiming:
    | 'Employment start date'
    | '3 days prior to start date'
    | 'Immediate upon HRIS sync';
  managerApprovalNonBirthright: boolean;
  missingManagerFallback: string;
  matchedJoiners30d: number;
  avgCompletionMins: number;
}

export interface MoverChangeScenario {
  id: string;
  code: string;
  scenario: string;
  attributeWatched: string;
  behaviour: string;
  recalculationMode: RecalculationMode;
  retainGraceDays: number;
  approvalRequired: boolean;
  triggerWorkflow: boolean;
  workflowName: string;
  events30d: number;
}

export interface LeaverExecutionStep {
  id: string;
  order: number;
  title: string;
  description: string;
  engine: 'JML Engine' | 'Policy Engine' | 'Workflow Engine' | 'Provisioning Engine';
  enabled: boolean;
}

export interface LeaverScenarioPolicy {
  id: string;
  code: string;
  scenarioType:
    | 'Immediate termination'
    | 'Future-dated termination'
    | 'Retirement'
    | 'Contract expiry'
    | 'Resignation'
    | 'Involuntary termination'
    | 'Internal termination / rehire';
  name: string;
  enabled: boolean;
  slaTarget: string;
  triggerTiming: string;
  mailboxAction: string;
  events30d: number;
  steps: LeaverExecutionStep[];
}

export interface LifecycleWorkflowDef {
  id: string;
  code: string;
  name: string;
  category: 'Joiner' | 'Mover' | 'Leaver' | 'Rehire' | 'Exception';
  active: boolean;
  triggerSummary: string;
  approvalRouting: string;
  slaHours: number;
  runs30d: number;
  successRatePct: number;
}

export interface LifecycleExceptionItem {
  id: string;
  eventCode: string;
  category: 'Joiner' | 'Mover' | 'Leaver';
  identityName: string;
  employeeNumber: string;
  engine: 'JML Engine' | 'Policy Engine' | 'Workflow Engine' | 'Provisioning Engine';
  targetSystem: string;
  severity: 'Critical' | 'High' | 'Medium';
  issue: string;
  failedStep: string;
  occurredAt: string;
  retryCount: number;
  status: 'Requires Attention' | 'Replayed & Resolved' | 'Escalated';
}

export interface PolicyVersionRecord {
  id: string;
  policyCode: string;
  policyName: string;
  version: string;
  updatedBy: string;
  updatedAt: string;
  changeSummary: string;
  isCurrent: boolean;
}

export interface PolicyConflictItem {
  id: string;
  code: string;
  severity: 'High' | 'Medium';
  policyA: string;
  policyB: string;
  affectedIdentities: number;
  conflictDetail: string;
  suggestedResolution: string;
  resolved: boolean;
}

export interface RehireDetectionCase {
  id: string;
  identityName: string;
  priorEmployeeNumber: string;
  newEmployeeNumber: string;
  priorExitDate: string;
  rehireStartDate: string;
  matchSignal: string;
  priorCleanRoles: string[];
  blockedLegacyPrivileges: string[];
  status: 'Detected — Review' | 'Approved (Restored Clean Access)';
}

export type EventActionCategory =
  | 'JML'
  | 'Entitlement'
  | 'AD OU'
  | 'Computer / Endpoint'
  | 'License'
  | 'Access Review'
  | 'Non-Human / AI'
  | 'Compliance / SoD'
  | 'Account / Connector';

export type EventTriggerKind = 'Create' | 'Update' | 'Delete' | 'Timer';

export type EventTargetObject =
  | 'Identity'
  | 'Entitlement'
  | 'Target Account'
  | 'Active Directory OU'
  | 'Computer Identity'
  | 'License SKU'
  | 'Non-Human ID'
  | 'Business Role';

export type EventJmlTieIn =
  | 'None'
  | 'Joiner'
  | 'Mover'
  | 'Leaver'
  | 'Rehire'
  | 'All JML';

export type ReconciliationFilterMode =
  | 'Any'
  | 'Reconciled Only'
  | 'Unreconciled (Direct Drift) Only'
  | 'Pending Certification';

export interface EventPropertyFilter {
  id: string;
  property: string;
  operator:
    | 'equals'
    | 'not_equals'
    | 'contains'
    | 'greater_than'
    | 'less_than'
    | 'is_empty'
    | 'changed_to';
  value: string;
}

export interface EventContextFilter {
  operator: 'ALL_OF' | 'ANY_OF' | 'NONE_OF';
  contexts: string[];
}

export interface EventEntitlementScope {
  enabled: boolean;
  entitlementName: string;
  reconciliationMode: ReconciliationFilterMode;
}

export interface EventAttributeMutation {
  id: string;
  targetObject:
    | 'Triggering Object'
    | 'Related Identity'
    | 'Target Account'
    | 'Target Entitlement'
    | 'Target AD OU';
  property: string;
  operation: 'Set Value' | 'Append' | 'Clear' | 'Increment' | 'Compute Expression';
  value: string;
}

export type OrchestratedActionType =
  | 'grant-entitlement'
  | 'revoke-entitlement'
  | 'disable-account'
  | 'enable-account'
  | 'move-ad-ou'
  | 'reclaim-license'
  | 'run-powershell-script'
  | 'trigger-workflow'
  | 'launch-access-review'
  | 'reassign-ownership'
  | 'send-email-notification'
  | 'create-itsm-ticket';

export interface OrchestratedActionCatalogItem {
  type: OrchestratedActionType;
  label: string;
  group: 'Provisioning & Connectors' | 'Workflows & Governance' | 'Notifications & ITSM';
  engine: 'JML Engine' | 'Policy Engine' | 'Workflow Engine' | 'Provisioning Engine';
  sourceModule: string;
  targetSourceKind:
    | 'entitlement'
    | 'connector'
    | 'ad-ou'
    | 'license-sku'
    | 'powershell-script'
    | 'workflow'
    | 'reviewer-role'
    | 'owner-target'
    | 'email-recipient'
    | 'itsm-channel';
  defaultTarget: string;
  defaultParams: string;
}

export interface StructuredOrchestratedAction {
  id: string;
  actionType: OrchestratedActionType;
  engine: 'JML Engine' | 'Policy Engine' | 'Workflow Engine' | 'Provisioning Engine';
  targetRef: string;
  parameters: string;
  onFailure: 'Halt & Raise Exception' | 'Continue & Log';
}

export const ORCHESTRATED_ACTION_CATALOG: OrchestratedActionCatalogItem[] = [
  {
    type: 'grant-entitlement',
    label: 'Grant Entitlement / Role',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Access → Entitlements & Connectors',
    targetSourceKind: 'entitlement',
    defaultTarget: 'Microsoft 365 E3 (SPE_E3)',
    defaultParams: 'enforceSod=true, reconcileTag=Policy',
  },
  {
    type: 'revoke-entitlement',
    label: 'Revoke Entitlement / Role',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Access → Entitlements & Connectors',
    targetSourceKind: 'entitlement',
    defaultTarget: 'SAP:FI_PAYMENT_APPROVER',
    defaultParams: 'graceDays=0, auditReason=EventRule',
  },
  {
    type: 'disable-account',
    label: 'Disable Target Account & Revoke Sessions',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Configuration → Apps & Connectors',
    targetSourceKind: 'connector',
    defaultTarget: 'All Connected Systems',
    defaultParams: 'revokeRefreshTokens=true, hideFromGal=true',
  },
  {
    type: 'enable-account',
    label: 'Create / Enable Target Account',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Configuration → Apps & Connectors',
    targetSourceKind: 'connector',
    defaultTarget: 'Active Directory (corp.identra.net)',
    defaultParams: 'scheduleAt=StartDate, sendWelcome=true',
  },
  {
    type: 'move-ad-ou',
    label: 'Move Active Directory Account to OU',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Governance → AD Structural Gov',
    targetSourceKind: 'ad-ou',
    defaultTarget: 'Resolve via OU Assignment Policy',
    defaultParams: 'respectManualOverride=true, protocol=LDAPS',
  },
  {
    type: 'reclaim-license',
    label: 'Reclaim / Downgrade License SKU',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Access → Licenses',
    targetSourceKind: 'license-sku',
    defaultTarget: 'Microsoft 365 E5 (SPE_E5)',
    defaultParams: 'downgradeTo=SPE_E3, returnToPool=true',
  },
  {
    type: 'run-powershell-script',
    label: 'Execute PowerShell Connector Script',
    group: 'Provisioning & Connectors',
    engine: 'Provisioning Engine',
    sourceModule: 'Configuration → PowerShell Connectors',
    targetSourceKind: 'powershell-script',
    defaultTarget: 'Legacy Payroll SQL Engine · Disable-Account.ps1',
    defaultParams: 'vaultMasked=true, timeoutSec=90',
  },
  {
    type: 'trigger-workflow',
    label: 'Trigger Approval / Lifecycle Workflow',
    group: 'Workflows & Governance',
    engine: 'Workflow Engine',
    sourceModule: 'Lifecycle → Workflows & Config Workflows',
    targetSourceKind: 'workflow',
    defaultTarget: 'WF-JML-03 · Department & Company Mover + SoD Gate',
    defaultParams: 'escalateAfterHours=24, fallback=DeptHead',
  },
  {
    type: 'launch-access-review',
    label: 'Launch Ad-Hoc Access Review / Attestation',
    group: 'Workflows & Governance',
    engine: 'Workflow Engine',
    sourceModule: 'Governance → Access Reviews',
    targetSourceKind: 'reviewer-role',
    defaultTarget: 'Entitlement Owner → SecOps Escalation',
    defaultParams: 'slaDays=5, autoRevokeOnNoResponse=true',
  },
  {
    type: 'reassign-ownership',
    label: 'Transfer Asset / OU / NHI Ownership',
    group: 'Workflows & Governance',
    engine: 'Policy Engine',
    sourceModule: 'Governance → AD OUs & Non-Human IDs',
    targetSourceKind: 'owner-target',
    defaultTarget: 'Skip-Level Manager / Department Head',
    defaultParams: 'includeAdOus=true, includeNonHumanIds=true',
  },
  {
    type: 'send-email-notification',
    label: 'Send Branded Email (Master Template)',
    group: 'Notifications & ITSM',
    engine: 'Workflow Engine',
    sourceModule: 'Configuration → Email & SMTP Relay',
    targetSourceKind: 'email-recipient',
    defaultTarget: 'Manager + IAM Operations',
    defaultParams: 'template=MasterBranded, priority=High',
  },
  {
    type: 'create-itsm-ticket',
    label: 'Create ITSM Ticket / Webhook Alert',
    group: 'Notifications & ITSM',
    engine: 'Workflow Engine',
    sourceModule: 'Configuration → Apps & Connectors (REST)',
    targetSourceKind: 'itsm-channel',
    defaultTarget: 'ServiceNow IAM Queue',
    defaultParams: 'priority=P2, attachAuditSnapshot=true',
  },
];

export function getOrchestratedActionMeta(
  type: OrchestratedActionType
): OrchestratedActionCatalogItem {
  return (
    ORCHESTRATED_ACTION_CATALOG.find((a) => a.type === type) ??
    ORCHESTRATED_ACTION_CATALOG[0]
  );
}

export interface LifecycleEventRule {
  id: string;
  code: string;
  name: string;
  eventCategory: EventActionCategory;
  triggerKind: EventTriggerKind;
  triggerEvent: string;
  timerSchedule?: string;
  targetObject: EventTargetObject;
  jmlTieIn: EventJmlTieIn;
  propertyFilters: EventPropertyFilter[];
  contextFilter?: EventContextFilter;
  entitlementScope?: EventEntitlementScope;
  conditionExpression: string;
  assignedEngine: 'JML Engine' | 'Policy Engine' | 'Workflow Engine' | 'Provisioning Engine';
  attributeMutations: EventAttributeMutation[];
  orchestratedActions: StructuredOrchestratedAction[];
  actions: string[];
  enabled: boolean;
  dryRunOnly: boolean;
  priority: number;
}

export const EVENT_OBJECT_PROPERTIES: Record<EventTargetObject, string[]> = {
  Identity: [
    'jmlStatus',
    'department',
    'company',
    'title',
    'type',
    'location',
    'manager',
    'costCenter',
    'riskScore',
    'daysUntilExit',
    'provisioningDate',
    'licenseSku',
    'adOuDn',
    'reviewRequired',
  ],
  Entitlement: [
    'name',
    'application',
    'sensitivity',
    'source',
    'status',
    'memberCount',
    'daysEmpty',
    'owner',
    'reconciliationState',
  ],
  'Target Account': [
    'accountName',
    'application',
    'correlationState',
    'accountStatus',
    'privileged',
    'daysInactive',
    'distinguishedName',
    'riskScore',
  ],
  'Active Directory OU': [
    'name',
    'distinguishedName',
    'domain',
    'businessOwner',
    'technicalCustodian',
    'governanceState',
    'riskScore',
    'containsPrivilegedAccounts',
    'namingCompliant',
  ],
  'Computer Identity': [
    'hostname',
    'samAccountName',
    'computerKind',
    'businessOwner',
    'technicalCustodian',
    'status',
    'lapsEnabled',
    'bitLockerEncrypted',
    'daysInactive',
    'riskScore',
    'localAdminDriftCount',
  ],
  'License SKU': [
    'skuCode',
    'name',
    'vendor',
    'consumed',
    'totalPurchased',
    'reclaimableInactive',
    'utilizationPct',
  ],
  'Non-Human ID': [
    'name',
    'kind',
    'owner',
    'targetSystem',
    'status',
    'privilegeScope',
    'secretTtlHours',
  ],
  'Business Role': [
    'name',
    'owner',
    'members',
    'riskLevel',
    'sodConflicts',
    'recertificationDays',
  ],
};

export const AVAILABLE_IDENTITY_CONTEXTS: string[] = [
  'EMEA Finance',
  'ZA-JHB HQ',
  'PCI-DSS Scope',
  'Privileged Ops',
  'External Contractor',
  'Cloud & Platform Eng',
  'Executive Leadership',
  'Remote Workforce',
];

export const SAMPLE_TARGET_ENTITLEMENTS: string[] = [
  'Any Entitlement',
  'SAP:FI_PAYMENT_APPROVER',
  'SAP:FI_AP_CLERK',
  'AWS:ProdVaultAdmin',
  'Snowflake:PII_LAKE_READER',
  'Microsoft 365 E5 (SPE_E5)',
  'Microsoft 365 E3 (SPE_E3)',
  'AD:SG_FIN_APPROVERS',
  'AD:Domain_Admins_Breakglass',
  'GitHub Enterprise Cloud',
];

export const INITIAL_JOINER_POLICIES: JoinerPolicyConfig[] = [
  {
    id: 'jp-std-emp',
    code: 'JML-JOIN-01',
    name: 'Standard Permanent Employee',
    enabled: true,
    version: 'v2.4',
    triggerConditions: [
      { field: 'Identity status', operator: '=', value: 'Active' },
      { field: 'Employment type', operator: '=', value: 'Permanent' },
      { field: 'Company', operator: '=', value: 'Any' },
    ],
    actions: [
      'Create identity in IGA',
      'Assign default employee role',
      'Determine department and company assignments (incl. AD OU Policy)',
      'Calculate required birthright & SKU license access',
      'Create Active Directory & Entra ID accounts',
      'Provision application access via Provisioning Engine',
    ],
    provisioningTiming: 'Employment start date',
    managerApprovalNonBirthright: true,
    missingManagerFallback: 'Department Head → IAM Operations Queue',
    matchedJoiners30d: 89,
    avgCompletionMins: 14,
  },
  {
    id: 'jp-contractor',
    code: 'JML-JOIN-02',
    name: 'External Contractor & Vendor',
    enabled: true,
    version: 'v1.8',
    triggerConditions: [
      { field: 'Identity status', operator: '=', value: 'Active' },
      { field: 'Employment type', operator: '=', value: 'Contractor' },
      { field: 'End date', operator: 'IS NOT', value: 'Null (Mandatory ≤ 180d)' },
    ],
    actions: [
      'Create time-bound Contractor identity with sponsor link',
      'Place AD account in OU=Contractors,OU=External',
      'Assign contractor baseline role (no M365 E5 birthright)',
      'Route sponsor & security approval for privileged SaaS',
      'Schedule automatic expiry offboarding trigger',
    ],
    provisioningTiming: 'Employment start date',
    managerApprovalNonBirthright: true,
    missingManagerFallback: 'Vendor Governance Office',
    matchedJoiners30d: 31,
    avgCompletionMins: 22,
  },
  {
    id: 'jp-rehire',
    code: 'JML-JOIN-03',
    name: 'Rehire Detection & Controlled Restoration',
    enabled: true,
    version: 'v1.3',
    triggerConditions: [
      { field: 'Rehire match', operator: '=', value: 'Verified (National ID / Prior EmpID)' },
      { field: 'Prior termination', operator: '!=', value: 'Involuntary / Security Hold' },
    ],
    actions: [
      'Link new HRIS record to historical identity timeline',
      'Re-enable or recreate directory accounts without privilege creep',
      'Restore only clean, non-privileged birthright roles matching new department',
      'Block restoration of legacy elevated or SoD-conflicting grants',
    ],
    provisioningTiming: '3 days prior to start date',
    managerApprovalNonBirthright: true,
    missingManagerFallback: 'HR Operations + Security Review',
    matchedJoiners30d: 8,
    avgCompletionMins: 18,
  },
];

export const INITIAL_MOVER_SCENARIOS: MoverChangeScenario[] = [
  {
    id: 'mv-dept',
    code: 'MOV-01',
    scenario: 'Department change',
    attributeWatched: 'department',
    behaviour: 'Recalculate department roles, birthrights, and dynamic AD OU placement',
    recalculationMode: 'Full Recalculation',
    retainGraceDays: 7,
    approvalRequired: true,
    triggerWorkflow: true,
    workflowName: 'WF-MOV-DEPT · Cross-Department Transfer & SoD Check',
    events30d: 18,
  },
  {
    id: 'mv-company',
    code: 'MOV-02',
    scenario: 'Company / legal entity change',
    attributeWatched: 'company',
    behaviour: 'Recalculate company assignments, ERP entity codes, and AD OU hierarchy',
    recalculationMode: 'Full Recalculation',
    retainGraceDays: 3,
    approvalRequired: true,
    triggerWorkflow: true,
    workflowName: 'WF-MOV-COMP · Legal Entity Access & License Re-Allocation',
    events30d: 6,
  },
  {
    id: 'mv-manager',
    code: 'MOV-03',
    scenario: 'Manager change',
    attributeWatched: 'managerRefId',
    behaviour: 'Update approval routing, active review assignees, and AD manager attribute',
    recalculationMode: 'No Recalculation',
    retainGraceDays: 0,
    approvalRequired: false,
    triggerWorkflow: false,
    workflowName: 'Direct Attribute Sync (No Access Workflow)',
    events30d: 11,
  },
  {
    id: 'mv-title',
    code: 'MOV-04',
    scenario: 'Job title / seniority change',
    attributeWatched: 'title',
    behaviour: 'Re-evaluate business role eligibility and privileged tier entitlements',
    recalculationMode: 'Partial Recalculation',
    retainGraceDays: 14,
    approvalRequired: true,
    triggerWorkflow: true,
    workflowName: 'WF-MOV-ROLE · Role Elevation & Manager Attestation',
    events30d: 7,
  },
  {
    id: 'mv-emptype',
    code: 'MOV-05',
    scenario: 'Employment type change (Contractor → Permanent)',
    attributeWatched: 'type',
    behaviour: 'Re-evaluate birthright eligibility, M365 license SKU, and remove expiry date',
    recalculationMode: 'Full Recalculation',
    retainGraceDays: 0,
    approvalRequired: true,
    triggerWorkflow: true,
    workflowName: 'WF-MOV-CONV · Contractor-to-FTE Conversion',
    events30d: 2,
  },
  {
    id: 'mv-location',
    code: 'MOV-06',
    scenario: 'Location / region change',
    attributeWatched: 'location',
    behaviour: 'Recalculate location-based VPN, facility groups, and Entra usageLocation',
    recalculationMode: 'Partial Recalculation',
    retainGraceDays: 5,
    approvalRequired: false,
    triggerWorkflow: false,
    workflowName: 'Policy-Driven Regional Group Sync',
    events30d: 2,
  },
];

const STANDARD_LEAVER_STEPS: LeaverExecutionStep[] = [
  {
    id: 'ls-1',
    order: 1,
    title: 'Identity status update',
    description: 'Mark identity as terminated and freeze new access requests.',
    engine: 'JML Engine',
    enabled: true,
  },
  {
    id: 'ls-2',
    order: 2,
    title: 'Account disablement',
    description: 'Disable connected accounts in AD, Entra ID, SAP, AWS, Snowflake & PowerShell targets.',
    engine: 'Provisioning Engine',
    enabled: true,
  },
  {
    id: 'ls-3',
    order: 3,
    title: 'Entitlement removal',
    description: 'Strip assigned roles, security groups, direct grants, and reclaim M365/ERP licenses.',
    engine: 'Policy Engine',
    enabled: true,
  },
  {
    id: 'ls-4',
    order: 4,
    title: 'Session revocation',
    description: 'Revoke active Entra refresh tokens, OAuth sessions, and Kerberos tickets immediately.',
    engine: 'Provisioning Engine',
    enabled: true,
  },
  {
    id: 'ls-5',
    order: 5,
    title: 'Ownership reassignment',
    description: 'Transfer ownership of managed apps, OUs, shared mailboxes, and non-human IDs to manager.',
    engine: 'Workflow Engine',
    enabled: true,
  },
  {
    id: 'ls-6',
    order: 6,
    title: 'Final verification',
    description: 'Re-reconcile all target systems and generate signed offboarding evidence packet.',
    engine: 'JML Engine',
    enabled: true,
  },
];

export const INITIAL_LEAVER_SCENARIOS: LeaverScenarioPolicy[] = [
  {
    id: 'lv-std-resign',
    code: 'JML-LEAV-01',
    scenarioType: 'Resignation',
    name: 'Standard Termination / Resignation',
    enabled: true,
    slaTarget: '17:00 SAST on Last Working Day',
    triggerTiming: 'Scheduled Last Day',
    mailboxAction: 'Convert to Shared Mailbox (90d) + Manager Delegation',
    events30d: 5,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({ ...s })),
  },
  {
    id: 'lv-immediate',
    code: 'JML-LEAV-02',
    scenarioType: 'Immediate termination',
    name: 'Immediate / Emergency Termination',
    enabled: true,
    slaTarget: '< 5 minutes end-to-end',
    triggerTiming: 'Immediate (Zero-Delay Priority Queue)',
    mailboxAction: 'Enable Litigation Hold + Hide from GAL + Block Sign-In',
    events30d: 1,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({ ...s, id: `imm-${s.id}` })),
  },
  {
    id: 'lv-future',
    code: 'JML-LEAV-03',
    scenarioType: 'Future-dated termination',
    name: 'Future-Dated Scheduled Termination',
    enabled: true,
    slaTarget: 'Pre-staged 14d ahead · Executes at 00:01 on Exit Date',
    triggerTiming: 'Workday Future Termination Date',
    mailboxAction: 'Pre-notify Manager for Ownership Handover 14d prior',
    events30d: 2,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({ ...s, id: `fut-${s.id}` })),
  },
  {
    id: 'lv-contract',
    code: 'JML-LEAV-04',
    scenarioType: 'Contract expiry',
    name: 'Contractor End-Date Expiry',
    enabled: true,
    slaTarget: 'Auto-disable at 23:59 on Contract End Date',
    triggerTiming: 'B2B Contract End Date (7d Renewal Warning to Sponsor)',
    mailboxAction: 'Revoke B2B Guest & External VPN Certificates',
    events30d: 2,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({ ...s, id: `ctr-${s.id}` })),
  },
  {
    id: 'lv-retire',
    code: 'JML-LEAV-05',
    scenarioType: 'Retirement',
    name: 'Employee Retirement',
    enabled: true,
    slaTarget: 'Last Day 18:00 SAST · Alumni Portal Retain',
    triggerTiming: 'HRIS Retirement Effective Date',
    mailboxAction: 'Auto-Reply 30d → Archive Mailbox + Alumni Read-Only',
    events30d: 1,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({
      ...s,
      id: `ret-${s.id}`,
      enabled: s.order !== 4 ? true : false,
    })),
  },
  {
    id: 'lv-involuntary',
    code: 'JML-LEAV-06',
    scenarioType: 'Involuntary termination',
    name: 'Involuntary Termination (Security Hold)',
    enabled: true,
    slaTarget: '< 2 minutes · Forensic Snapshot',
    triggerTiming: 'HR Legal / SecOps Kill-Switch',
    mailboxAction: 'Mandatory Litigation Hold + Block Rehire Flag',
    events30d: 1,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({ ...s, id: `inv-${s.id}` })),
  },
  {
    id: 'lv-internal',
    code: 'JML-LEAV-07',
    scenarioType: 'Internal termination / rehire',
    name: 'Internal Entity Termination & Rehire Transfer',
    enabled: true,
    slaTarget: 'Atomic cutover at 00:00 effective date',
    triggerTiming: 'Cross-Entity HRIS Transfer Pair',
    mailboxAction: 'Preserve Primary Mailbox + Re-Parent AD OU & ERP Profile',
    events30d: 0,
    steps: STANDARD_LEAVER_STEPS.map((s) => ({
      ...s,
      id: `int-${s.id}`,
      enabled: s.order !== 2 && s.order !== 4,
    })),
  },
];

export const INITIAL_LIFECYCLE_WORKFLOWS: LifecycleWorkflowDef[] = [
  {
    id: 'lwf-1',
    code: 'WF-JML-01',
    name: 'Day-1 Permanent Joiner Provisioning & Welcome Pack',
    category: 'Joiner',
    active: true,
    triggerSummary: 'HRIS New Hire (Active + Permanent)',
    approvalRouting: 'Auto-Approve Birthright · Manager for Extras',
    slaHours: 4,
    runs30d: 89,
    successRatePct: 98.9,
  },
  {
    id: 'lwf-2',
    code: 'WF-JML-02',
    name: 'Contractor Sponsored Onboarding & Expiry Timer',
    category: 'Joiner',
    active: true,
    triggerSummary: 'Contractor Request Approved',
    approvalRouting: 'Sponsor → Vendor Governance → SecOps',
    slaHours: 24,
    runs30d: 31,
    successRatePct: 96.8,
  },
  {
    id: 'lwf-3',
    code: 'WF-JML-03',
    name: 'Department & Company Mover Recalculation + SoD Gate',
    category: 'Mover',
    active: true,
    triggerSummary: 'HRIS Department / Company Delta',
    approvalRouting: 'New Manager → App Owner (if SoD flagged)',
    slaHours: 12,
    runs30d: 24,
    successRatePct: 95.8,
  },
  {
    id: 'lwf-4',
    code: 'WF-JML-04',
    name: 'Standard & Future-Dated Leaver 6-Step Deprovisioning',
    category: 'Leaver',
    active: true,
    triggerSummary: 'HRIS Termination / Contract Expiry',
    approvalRouting: 'Automated · Ownership Handover to Manager',
    slaHours: 1,
    runs30d: 10,
    successRatePct: 100,
  },
  {
    id: 'lwf-5',
    code: 'WF-JML-05',
    name: 'Involuntary Immediate Kill-Switch & Session Revocation',
    category: 'Leaver',
    active: true,
    triggerSummary: 'HR Legal / SecOps Emergency Trigger',
    approvalRouting: 'Dual-Control SecOps Confirmation',
    slaHours: 1,
    runs30d: 2,
    successRatePct: 100,
  },
  {
    id: 'lwf-6',
    code: 'WF-JML-06',
    name: 'Rehire Identity Linking & Clean Baseline Restore',
    category: 'Rehire',
    active: true,
    triggerSummary: 'JML Engine Rehire Match Confidence ≥ 95%',
    approvalRouting: 'HR Ops → Receiving Manager',
    slaHours: 8,
    runs30d: 8,
    successRatePct: 100,
  },
  {
    id: 'lwf-7',
    code: 'WF-JML-07',
    name: 'Legacy Contractor Bulk Renewal Review',
    category: 'Exception',
    active: false,
    triggerSummary: 'Manual Bulk Batch (Deprecated by WF-JML-02)',
    approvalRouting: 'Procurement Lead',
    slaHours: 72,
    runs30d: 0,
    successRatePct: 100,
  },
];

export const INITIAL_LIFECYCLE_EXCEPTIONS: LifecycleExceptionItem[] = [
  {
    id: 'exc-1',
    eventCode: 'JML-EVT-9041',
    category: 'Mover',
    identityName: 'Elena Vance',
    employeeNumber: 'EMP-10088',
    engine: 'Policy Engine',
    targetSystem: 'SAP S/4HANA Finance',
    severity: 'Critical',
    issue: 'SoD conflict blocked automatic retention of SAP AP-Clerk after promotion to Payment Approver.',
    failedStep: 'Policy Evaluation · SoD Rule SOD-FIN-001',
    occurredAt: '2026-11-30 09:14',
    retryCount: 1,
    status: 'Requires Attention',
  },
  {
    id: 'exc-2',
    eventCode: 'JML-EVT-9038',
    category: 'Joiner',
    identityName: 'Sipho Dlamini',
    employeeNumber: 'EMP-10412',
    engine: 'Workflow Engine',
    targetSystem: 'Microsoft Entra ID',
    severity: 'High',
    issue: 'Manager reference attribute was null on HRIS delta; paused before routing to fallback approver.',
    failedStep: 'Step 2 · Manager Approval Routing',
    occurredAt: '2026-11-30 08:42',
    retryCount: 0,
    status: 'Requires Attention',
  },
  {
    id: 'exc-3',
    eventCode: 'JML-EVT-9033',
    category: 'Leaver',
    identityName: 'Mark Wilson',
    employeeNumber: 'CTR-88210',
    engine: 'Provisioning Engine',
    targetSystem: 'AWS Prod Vault',
    severity: 'Critical',
    issue: 'Orphaned IAM access key AKIA-9921 remained active after AD disablement due to connector timeout.',
    failedStep: 'Step 3 · Entitlement & Key Revocation',
    occurredAt: '2026-11-29 18:10',
    retryCount: 2,
    status: 'Requires Attention',
  },
  {
    id: 'exc-4',
    eventCode: 'JML-EVT-9029',
    category: 'Joiner',
    identityName: 'Naledi Khumalo',
    employeeNumber: 'EMP-10409',
    engine: 'Provisioning Engine',
    targetSystem: 'Legacy Payroll SQL Engine (PowerShell)',
    severity: 'Medium',
    issue: 'WinRM worker pool returned transient SQL lock while executing New-Account.ps1.',
    failedStep: 'Step 6 · Target Account Provisioning',
    occurredAt: '2026-11-29 14:22',
    retryCount: 1,
    status: 'Requires Attention',
  },
  {
    id: 'exc-5',
    eventCode: 'JML-EVT-9021',
    category: 'Mover',
    identityName: 'Lucas Meyer',
    employeeNumber: 'EMP-10204',
    engine: 'Provisioning Engine',
    targetSystem: 'Active Directory',
    severity: 'Medium',
    issue: 'Dynamic AD OU move deferred while active manual override APR-OU-402 is still in effect.',
    failedStep: 'Policy Engine · OU Assignment Policy OUP-102',
    occurredAt: '2026-11-29 11:05',
    retryCount: 0,
    status: 'Requires Attention',
  },
];

export const INITIAL_POLICY_VERSIONS: PolicyVersionRecord[] = [
  {
    id: 'pv-1',
    policyCode: 'JML-JOIN-01',
    policyName: 'Standard Permanent Employee',
    version: 'v2.4',
    updatedBy: 'Priya Nair',
    updatedAt: '2026-11-28 16:20',
    changeSummary: 'Added automatic AD OU Policy evaluation & M365 SKU capacity check before provisioning.',
    isCurrent: true,
  },
  {
    id: 'pv-2',
    policyCode: 'JML-JOIN-01',
    policyName: 'Standard Permanent Employee',
    version: 'v2.3',
    updatedBy: 'Marcus Bell',
    updatedAt: '2026-11-12 09:45',
    changeSummary: 'Configured missing manager fallback to Department Head → IAM Operations Queue.',
    isCurrent: false,
  },
  {
    id: 'pv-3',
    policyCode: 'MOV-01',
    policyName: 'Department Change Recalculation',
    version: 'v1.9',
    updatedBy: 'Priya Nair',
    updatedAt: '2026-11-25 11:10',
    changeSummary: 'Changed recalculation mode from Partial to Full Recalculation with 7-day grace window.',
    isCurrent: true,
  },
  {
    id: 'pv-4',
    policyCode: 'JML-LEAV-01',
    policyName: 'Standard Termination / Resignation',
    version: 'v3.1',
    updatedBy: 'Hannah Lindqvist',
    updatedAt: '2026-11-20 14:30',
    changeSummary: 'Added mandatory Step 5 Ownership Reassignment for Non-Human IDs and AD OUs.',
    isCurrent: true,
  },
];

export const INITIAL_POLICY_CONFLICTS: PolicyConflictItem[] = [
  {
    id: 'conf-1',
    code: 'CONF-01',
    severity: 'High',
    policyA: 'Finance Department Access Policy (BR-FIN-01)',
    policyB: 'Treasury Payment Approver Policy (BR-FIN-04)',
    affectedIdentities: 4,
    conflictDetail: 'Both policies match Department=Finance & Seniority=Senior, triggering SAP AP-Clerk + Payment Approver SoD breach.',
    suggestedResolution: 'Add exclusion condition (Title != Payment Approver) to BR-FIN-01.',
    resolved: false,
  },
  {
    id: 'conf-2',
    code: 'CONF-02',
    severity: 'Medium',
    policyA: 'Contractor Expiry Policy (JML-LEAV-04)',
    policyB: 'Engineering Global Birthright (BR-ENG-02)',
    affectedIdentities: 2,
    conflictDetail: 'Birthright rule re-assigns GitHub Enterprise seat while Contractor is within 24h pre-offboarding freeze.',
    suggestedResolution: 'Enforce JML Leaver Freeze precedence in Policy Engine.',
    resolved: false,
  },
];

export const INITIAL_REHIRE_DETECTIONS: RehireDetectionCase[] = [
  {
    id: 'reh-1',
    identityName: 'Kagiso Mthembu',
    priorEmployeeNumber: 'EMP-08914',
    newEmployeeNumber: 'EMP-10428',
    priorExitDate: '2025-06-30',
    rehireStartDate: '2026-12-08',
    matchSignal: '99% Match (National ID Token + Historical Email)',
    priorCleanRoles: ['Core Workforce M365 E3', 'Engineering GitHub Contributor', 'Jira Delivery User'],
    blockedLegacyPrivileges: ['AWS Prod Breakglass Admin (Requires Fresh JIT Approval)'],
    status: 'Detected — Review',
  },
];

export const INITIAL_LIFECYCLE_EVENT_RULES: LifecycleEventRule[] = [
  {
    id: 'ler-1',
    code: 'EVT-JML-01',
    name: 'Pre-Hire Start Date Rescheduled',
    eventCategory: 'JML',
    triggerKind: 'Update',
    triggerEvent: 'HRIS.Identity.StartDateUpdated',
    targetObject: 'Identity',
    jmlTieIn: 'Joiner',
    propertyFilters: [
      { id: 'pf-1a', property: 'jmlStatus', operator: 'equals', value: 'Joiner' },
      { id: 'pf-1b', property: 'provisioningDate', operator: 'changed_to', value: 'Future Date' },
    ],
    contextFilter: { operator: 'ANY_OF', contexts: ['ZA-JHB HQ', 'Remote Workforce'] },
    conditionExpression: 'identity.jmlStatus == "Joiner" && delta.provisioningDate != null',
    assignedEngine: 'JML Engine',
    attributeMutations: [
      {
        id: 'mut-1a',
        targetObject: 'Triggering Object',
        property: 'provisioningDate',
        operation: 'Set Value',
        value: '${hris.newStartDate}',
      },
      {
        id: 'mut-1b',
        targetObject: 'Target Account',
        property: 'accountStatus',
        operation: 'Set Value',
        value: 'Staged (Disabled Until Start)',
      },
    ],
    actions: [
      'Reschedule AD & Entra ID account enablement date',
      'Hold birthright M365 license assignment until updated start date',
      'Notify hiring manager and IT Service Desk',
    ],
    orchestratedActions: [
      {
        id: 'oa-1a',
        actionType: 'enable-account',
        engine: 'Provisioning Engine',
        targetRef: 'Active Directory (corp.identra.net)',
        parameters: 'scheduleAt=${hris.newStartDate}, holdLicense=true',
        onFailure: 'Halt & Raise Exception',
      },
      {
        id: 'oa-1b',
        actionType: 'send-email-notification',
        engine: 'Workflow Engine',
        targetRef: 'Hiring Manager + IT Service Desk',
        parameters: 'template=JoinerRescheduled, includeNewDate=true',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 100,
  },
  {
    id: 'ler-2',
    code: 'EVT-JML-02',
    name: 'Contractor Expiry T-7 Days Pre-Offboarding',
    eventCategory: 'JML',
    triggerKind: 'Timer',
    triggerEvent: 'Timer.ContractorEndDate.TMinus7d',
    timerSchedule: 'Daily 06:00 SAST (T-7d before exit)',
    targetObject: 'Identity',
    jmlTieIn: 'Leaver',
    propertyFilters: [
      { id: 'pf-2a', property: 'type', operator: 'equals', value: 'Contractor' },
      { id: 'pf-2b', property: 'daysUntilExit', operator: 'less_than', value: '8' },
    ],
    contextFilter: { operator: 'ANY_OF', contexts: ['External Contractor'] },
    conditionExpression: 'identity.type == "Contractor" && identity.daysUntilExit <= 7',
    assignedEngine: 'Workflow Engine',
    attributeMutations: [
      {
        id: 'mut-2a',
        targetObject: 'Triggering Object',
        property: 'jmlStatus',
        operation: 'Set Value',
        value: 'Offboarding Pre-Staged',
      },
      {
        id: 'mut-2b',
        targetObject: 'Target Account',
        property: 'accountStatus',
        operation: 'Set Value',
        value: 'Scheduled Disable (23:59 Exit Date)',
      },
    ],
    actions: [
      'Dispatch branded sponsor renewal / termination confirmation email',
      'Pre-stage 6-step Leaver execution packet in Provisioning Engine',
      'Escalate to Vendor Governance if unanswered within 48h',
    ],
    orchestratedActions: [
      {
        id: 'oa-2a',
        actionType: 'send-email-notification',
        engine: 'Workflow Engine',
        targetRef: 'Contractor Sponsor',
        parameters: 'template=ContractorExpiry7d, escalateAfterHours=48',
        onFailure: 'Continue & Log',
      },
      {
        id: 'oa-2b',
        actionType: 'trigger-workflow',
        engine: 'Workflow Engine',
        targetRef: 'WF-JML-04 · Standard & Future-Dated Leaver 6-Step Deprovisioning',
        parameters: 'mode=PreStageSimulation, executeAt=ExitDate_2359',
        onFailure: 'Halt & Raise Exception',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 120,
  },
  {
    id: 'ler-3',
    code: 'EVT-JML-03',
    name: 'Manager Terminated — Transfer Direct Reports & AD OU Ownership',
    eventCategory: 'JML',
    triggerKind: 'Update',
    triggerEvent: 'JML.Identity.Terminated',
    targetObject: 'Identity',
    jmlTieIn: 'Leaver',
    propertyFilters: [
      { id: 'pf-3a', property: 'jmlStatus', operator: 'changed_to', value: 'Deactivated' },
    ],
    conditionExpression: 'identity.jmlStatus == "Deactivated" && identity.ownedAssetsCount > 0',
    assignedEngine: 'Workflow Engine',
    attributeMutations: [
      {
        id: 'mut-3a',
        targetObject: 'Target AD OU',
        property: 'businessOwner',
        operation: 'Set Value',
        value: '${identity.skipLevelManager}',
      },
      {
        id: 'mut-3b',
        targetObject: 'Triggering Object',
        property: 'reviewRequired',
        operation: 'Set Value',
        value: 'false',
      },
    ],
    actions: [
      'Re-route pending Access Reviews & Marketplace approvals to Skip-Level Manager',
      'Transfer owned AD OUs & Non-Human IDs to Department Head',
      'Flag orphaned direct reports for HRIS manager reassignment',
    ],
    orchestratedActions: [
      {
        id: 'oa-3a',
        actionType: 'reassign-ownership',
        engine: 'Policy Engine',
        targetRef: 'Skip-Level Manager / Department Head',
        parameters: 'includeAdOus=true, includeNonHumanIds=true, rerouteApprovals=true',
        onFailure: 'Halt & Raise Exception',
      },
      {
        id: 'oa-3b',
        actionType: 'send-email-notification',
        engine: 'Workflow Engine',
        targetRef: 'Skip-Level Manager + HR Ops',
        parameters: 'template=OwnershipTransferSummary, includeDirectReports=true',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 150,
  },
  {
    id: 'ler-4',
    code: 'EVT-JML-04',
    name: 'Cross-Department Mover — Finance / PCI Context Risk & Grace Window',
    eventCategory: 'JML',
    triggerKind: 'Update',
    triggerEvent: 'HRIS.Identity.DepartmentChanged',
    targetObject: 'Identity',
    jmlTieIn: 'Mover',
    propertyFilters: [
      { id: 'pf-4a', property: 'department', operator: 'changed_to', value: 'Any New Dept' },
    ],
    contextFilter: { operator: 'ANY_OF', contexts: ['EMEA Finance', 'PCI-DSS Scope'] },
    conditionExpression: 'delta.department != null && context ANY_OF [EMEA Finance, PCI-DSS Scope]',
    assignedEngine: 'Policy Engine',
    attributeMutations: [
      {
        id: 'mut-4a',
        targetObject: 'Triggering Object',
        property: 'reviewRequired',
        operation: 'Set Value',
        value: 'true',
      },
      {
        id: 'mut-4b',
        targetObject: 'Triggering Object',
        property: 'riskScore',
        operation: 'Increment',
        value: '+10 (Pending Mover SoD Check)',
      },
    ],
    actions: [
      'Trigger Mover SoD pre-check across retained + incoming roles',
      'Apply 7-day transition grace window before stripping legacy Finance entitlements',
    ],
    orchestratedActions: [
      {
        id: 'oa-4a',
        actionType: 'trigger-workflow',
        engine: 'Workflow Engine',
        targetRef: 'WF-JML-03 · Department & Company Mover Recalculation + SoD Gate',
        parameters: 'graceDays=7, enforceSodCheck=true',
        onFailure: 'Halt & Raise Exception',
      },
      {
        id: 'oa-4b',
        actionType: 'launch-access-review',
        engine: 'Workflow Engine',
        targetRef: 'Receiving Manager → Finance App Owner',
        parameters: 'slaDays=7, scope=LegacyFinanceRoles',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 110,
  },
  {
    id: 'ler-5',
    code: 'EVT-ENT-01',
    name: 'Unreconciled Direct Privileged Grant — Auto-Contain Drift',
    eventCategory: 'Entitlement',
    triggerKind: 'Create',
    triggerEvent: 'Import.Entitlement.DirectGrantDetected',
    targetObject: 'Entitlement',
    jmlTieIn: 'All JML',
    propertyFilters: [
      { id: 'pf-5a', property: 'sensitivity', operator: 'equals', value: 'Critical' },
    ],
    entitlementScope: {
      enabled: true,
      entitlementName: 'SAP:FI_PAYMENT_APPROVER',
      reconciliationMode: 'Unreconciled (Direct Drift) Only',
    },
    conditionExpression: 'entitlement.reconciled == false && entitlement.sensitivity == "Critical"',
    assignedEngine: 'Policy Engine',
    attributeMutations: [
      {
        id: 'mut-5a',
        targetObject: 'Target Entitlement',
        property: 'status',
        operation: 'Set Value',
        value: 'Drift (Quarantine Pending)',
      },
      {
        id: 'mut-5b',
        targetObject: 'Related Identity',
        property: 'riskScore',
        operation: 'Increment',
        value: '+25',
      },
    ],
    actions: [
      'Open urgent Governance Assurance & SoD exception ticket',
      'Trigger immediate Entitlement Owner attestation or auto-revoke after 24h',
    ],
    orchestratedActions: [
      {
        id: 'oa-5a',
        actionType: 'launch-access-review',
        engine: 'Workflow Engine',
        targetRef: 'Entitlement Owner → SecOps Escalation',
        parameters: 'slaHours=24, autoRevokeOnNoResponse=true',
        onFailure: 'Halt & Raise Exception',
      },
      {
        id: 'oa-5b',
        actionType: 'revoke-entitlement',
        engine: 'Provisioning Engine',
        targetRef: 'SAP:FI_PAYMENT_APPROVER',
        parameters: 'onlyIfUnreconciled=true, afterHours=24',
        onFailure: 'Halt & Raise Exception',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 190,
  },
  {
    id: 'ler-6',
    code: 'EVT-ENT-02',
    name: 'Zero-Member Unreconciled Entitlement Hygiene Cleanup',
    eventCategory: 'Entitlement',
    triggerKind: 'Timer',
    triggerEvent: 'Timer.EmptyEntitlement.60Days',
    timerSchedule: 'Weekly Sunday 02:00 SAST',
    targetObject: 'Entitlement',
    jmlTieIn: 'None',
    propertyFilters: [
      { id: 'pf-6a', property: 'memberCount', operator: 'equals', value: '0' },
      { id: 'pf-6b', property: 'daysEmpty', operator: 'greater_than', value: '60' },
    ],
    entitlementScope: {
      enabled: true,
      entitlementName: 'Any Entitlement',
      reconciliationMode: 'Unreconciled (Direct Drift) Only',
    },
    conditionExpression: 'entitlement.memberCount == 0 && entitlement.daysEmpty > 60 && !reconciled',
    assignedEngine: 'Provisioning Engine',
    attributeMutations: [
      {
        id: 'mut-6a',
        targetObject: 'Triggering Object',
        property: 'status',
        operation: 'Set Value',
        value: 'Deletion Queued (GA-CTRL-07)',
      },
    ],
    actions: [
      'Queue target system deletion task via GA-CTRL-07 connector workflow',
      'Notify Entitlement Owner 7 days before permanent removal',
    ],
    orchestratedActions: [
      {
        id: 'oa-6a',
        actionType: 'send-email-notification',
        engine: 'Workflow Engine',
        targetRef: 'Entitlement Owner',
        parameters: 'template=EmptyEntitlementNotice, graceDays=7',
        onFailure: 'Continue & Log',
      },
      {
        id: 'oa-6b',
        actionType: 'create-itsm-ticket',
        engine: 'Workflow Engine',
        targetRef: 'Governance Assurance GA-CTRL-07 Deletion Queue',
        parameters: 'targetDelete=true, skipProtected=true',
        onFailure: 'Halt & Raise Exception',
      },
    ],
    enabled: true,
    dryRunOnly: true,
    priority: 90,
  },
  {
    id: 'ler-7',
    code: 'EVT-ADOU-01',
    name: 'Mover Transfer — Dynamic Policy-Driven AD OU Move',
    eventCategory: 'AD OU',
    triggerKind: 'Update',
    triggerEvent: 'JML.Identity.OrgAttributesChanged',
    targetObject: 'Active Directory OU',
    jmlTieIn: 'Mover',
    propertyFilters: [
      { id: 'pf-7a', property: 'governanceState', operator: 'equals', value: 'Managed' },
    ],
    conditionExpression: 'identity.company OR identity.department changed -> resolve OU Assignment Policy',
    assignedEngine: 'Provisioning Engine',
    attributeMutations: [
      {
        id: 'mut-7a',
        targetObject: 'Target Account',
        property: 'distinguishedName',
        operation: 'Compute Expression',
        value: 'resolveOuPolicyDn(identity.company, identity.department, identity.type)',
      },
      {
        id: 'mut-7b',
        targetObject: 'Related Identity',
        property: 'adOuDn',
        operation: 'Set Value',
        value: '${resolvedPolicyOuDn}',
      },
    ],
    actions: [
      'Execute Move-ADObject over LDAPS (636) to newly matched target OU',
      'Verify GPO inheritance & record OU reassignment in Identity Lifecycle Timeline',
    ],
    orchestratedActions: [
      {
        id: 'oa-7a',
        actionType: 'move-ad-ou',
        engine: 'Provisioning Engine',
        targetRef: 'Resolve via OU Assignment Policy',
        parameters: 'respectManualOverride=true, protocol=LDAPS_636',
        onFailure: 'Halt & Raise Exception',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 140,
  },
  {
    id: 'ler-8',
    code: 'EVT-ADOU-02',
    name: 'Unmanaged AD OU Created Without Business Owner',
    eventCategory: 'AD OU',
    triggerKind: 'Create',
    triggerEvent: 'AD.Discovery.NewOuCreated',
    targetObject: 'Active Directory OU',
    jmlTieIn: 'None',
    propertyFilters: [
      { id: 'pf-8a', property: 'businessOwner', operator: 'is_empty', value: 'true' },
    ],
    conditionExpression: 'ou.businessOwner == null && ou.governanceState == "Discovered"',
    assignedEngine: 'Policy Engine',
    attributeMutations: [
      {
        id: 'mut-8a',
        targetObject: 'Triggering Object',
        property: 'governanceState',
        operation: 'Set Value',
        value: 'Non-Compliant',
      },
      {
        id: 'mut-8b',
        targetObject: 'Triggering Object',
        property: 'riskScore',
        operation: 'Set Value',
        value: '78',
      },
    ],
    actions: [
      'Flag OU in AD Structural Governance & escalate to AD Technical Custodian',
      'Create mandatory OU ownership attestation task',
    ],
    orchestratedActions: [
      {
        id: 'oa-8a',
        actionType: 'launch-access-review',
        engine: 'Workflow Engine',
        targetRef: 'AD Technical Custodian (David Kalu)',
        parameters: 'reviewType=OuOwnershipAttestation, slaDays=5',
        onFailure: 'Continue & Log',
      },
      {
        id: 'oa-8b',
        actionType: 'create-itsm-ticket',
        engine: 'Workflow Engine',
        targetRef: 'ServiceNow Directory Security Queue',
        parameters: 'priority=P2, attachObjectGuid=true',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 130,
  },
  {
    id: 'ler-9',
    code: 'EVT-LIC-01',
    name: 'Inactive M365 E5 License Reclamation (45d Unused)',
    eventCategory: 'License',
    triggerKind: 'Timer',
    triggerEvent: 'Timer.LicenseUsage.45DaysInactive',
    timerSchedule: 'Monthly 1st at 03:00 SAST',
    targetObject: 'License SKU',
    jmlTieIn: 'All JML',
    propertyFilters: [
      { id: 'pf-9a', property: 'skuCode', operator: 'equals', value: 'SPE_E5' },
      { id: 'pf-9b', property: 'reclaimableInactive', operator: 'greater_than', value: '0' },
    ],
    entitlementScope: {
      enabled: true,
      entitlementName: 'Microsoft 365 E5 (SPE_E5)',
      reconciliationMode: 'Reconciled Only',
    },
    conditionExpression: 'account.daysInactive >= 45 && entitlement == SPE_E5 && reconciled == true',
    assignedEngine: 'Provisioning Engine',
    attributeMutations: [
      {
        id: 'mut-9a',
        targetObject: 'Related Identity',
        property: 'licenseSku',
        operation: 'Set Value',
        value: 'Microsoft 365 E3 (SPE_E3)',
      },
    ],
    actions: [
      'Downgrade reconciled SPE_E5 assignment to SPE_E3 via Entra Graph API',
      'Return seat to license pool (saves R370/mo per reclaimed user)',
    ],
    orchestratedActions: [
      {
        id: 'oa-9a',
        actionType: 'reclaim-license',
        engine: 'Provisioning Engine',
        targetRef: 'Microsoft 365 E5 (SPE_E5)',
        parameters: 'downgradeTo=SPE_E3, onlyIfReconciled=true, savingsZar=370',
        onFailure: 'Continue & Log',
      },
      {
        id: 'oa-9b',
        actionType: 'send-email-notification',
        engine: 'Workflow Engine',
        targetRef: 'Affected Identity + License Admin',
        parameters: 'template=LicenseReclaimedNotice',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 95,
  },
  {
    id: 'ler-10',
    code: 'EVT-NHI-01',
    name: 'Human Owner Deleted / Offboarded — Contain Non-Human & AI IDs',
    eventCategory: 'Non-Human / AI',
    triggerKind: 'Delete',
    triggerEvent: 'JML.Owner.DeletedOrOffboarded',
    targetObject: 'Non-Human ID',
    jmlTieIn: 'Leaver',
    propertyFilters: [
      { id: 'pf-10a', property: 'status', operator: 'not_equals', value: 'Decommissioned' },
    ],
    conditionExpression: 'nonHuman.owner.jmlStatus == "Deactivated" || nonHuman.owner == null',
    assignedEngine: 'Policy Engine',
    attributeMutations: [
      {
        id: 'mut-10a',
        targetObject: 'Triggering Object',
        property: 'status',
        operation: 'Set Value',
        value: 'Ownership Escalated',
      },
      {
        id: 'mut-10b',
        targetObject: 'Triggering Object',
        property: 'secretTtlHours',
        operation: 'Set Value',
        value: '24',
      },
    ],
    actions: [
      'Reduce API key / token TTL to 24h and notify SecOps',
      'Route mandatory custodian reassignment approval to Department Head',
    ],
    orchestratedActions: [
      {
        id: 'oa-10a',
        actionType: 'reassign-ownership',
        engine: 'Policy Engine',
        targetRef: 'Department Head → SecOps Backup',
        parameters: 'shortenSecretTtlHours=24, blockPrivilegeExpansion=true',
        onFailure: 'Halt & Raise Exception',
      },
      {
        id: 'oa-10b',
        actionType: 'run-powershell-script',
        engine: 'Provisioning Engine',
        targetRef: 'Legacy Payroll SQL Engine · Disable-Account.ps1',
        parameters: 'onlyIfServiceAccount=true, vaultMasked=true',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 180,
  },
  {
    id: 'ler-11',
    code: 'EVT-CMP-01',
    name: 'Standing Local Admin Drift Detected on Production Server',
    eventCategory: 'Computer / Endpoint',
    triggerKind: 'Create',
    triggerEvent: 'Import.Computer.StandingLocalAdminDetected',
    targetObject: 'Computer Identity',
    jmlTieIn: 'All JML',
    propertyFilters: [
      { id: 'pf-11a', property: 'localAdminDriftCount', operator: 'greater_than', value: '0' },
    ],
    entitlementScope: {
      enabled: true,
      entitlementName: 'Any Entitlement',
      reconciliationMode: 'Unreconciled (Direct Drift) Only',
    },
    conditionExpression: 'computer.localAdmins.any(la => la.grantMethod == "Standing Direct (Drift)")',
    assignedEngine: 'Provisioning Engine',
    attributeMutations: [
      {
        id: 'mut-11a',
        targetObject: 'Triggering Object',
        property: 'riskScore',
        operation: 'Increment',
        value: '+30',
      },
    ],
    actions: [
      'Raise GA-CTRL-09 / SOD-CMP-001 violation & revoke standing Local Admin',
      'Trigger immediate Windows LAPS password rotation',
    ],
    orchestratedActions: [
      {
        id: 'oa-11a',
        actionType: 'revoke-entitlement',
        engine: 'Provisioning Engine',
        targetRef: 'Local Administrators (Standing Drift)',
        parameters: 'enforceLapsJit=true, rotateLapsImmediate=true',
        onFailure: 'Halt & Raise Exception',
      },
      {
        id: 'oa-11b',
        actionType: 'send-email-notification',
        engine: 'Workflow Engine',
        targetRef: 'Computer Owner + SecOps',
        parameters: 'template=LocalAdminDriftAlert, priority=Critical',
        onFailure: 'Continue & Log',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 195,
  },
  {
    id: 'ler-12',
    code: 'EVT-CMP-02',
    name: 'Computer Business Owner Offboarded — Reassign Endpoint Ownership',
    eventCategory: 'Computer / Endpoint',
    triggerKind: 'Update',
    triggerEvent: 'JML.Leaver.ComputerOwnerTerminated',
    targetObject: 'Computer Identity',
    jmlTieIn: 'Leaver',
    propertyFilters: [
      { id: 'pf-12a', property: 'status', operator: 'equals', value: 'Active' },
    ],
    conditionExpression: 'computer.businessOwner.jmlStatus == "Deactivated"',
    assignedEngine: 'Workflow Engine',
    attributeMutations: [
      {
        id: 'mut-12a',
        targetObject: 'Triggering Object',
        property: 'businessOwner',
        operation: 'Set Value',
        value: '${leaver.manager}',
      },
    ],
    actions: [
      'Transfer Computer Identity ownership to departing owner’s manager',
      'Schedule 14-day endpoint retention / reclaim review',
    ],
    orchestratedActions: [
      {
        id: 'oa-12a',
        actionType: 'reassign-ownership',
        engine: 'Policy Engine',
        targetRef: 'Skip-Level Manager / Department Head',
        parameters: 'includeComputers=true, includeWorkstations=true',
        onFailure: 'Halt & Raise Exception',
      },
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 145,
  },
];

export interface DynamicRuleCalculatedChange {
  id: string;
  ruleCode: string;
  ruleName: string;
  category: EventActionCategory;
  triggerKind: EventTriggerKind;
  targetObject: string;
  mutationSummary: string;
  actionSummary: string;
  dryRunOnly: boolean;
}

/**
 * Evaluates active Event & Action rules that tie into Leaver / All JML lifecycles
 * so Predicted Leavers automatically incorporate newly created or modified JML rules.
 */
export function computeDynamicLeaverRuleChanges(
  rules: LifecycleEventRule[],
  leaver: {
    identityType: 'Employee' | 'Contractor';
    daysUntilExit: number;
    department: string;
  }
): DynamicRuleCalculatedChange[] {
  return rules
    .filter((r) => {
      if (!r.enabled) return false;
      if (r.jmlTieIn !== 'Leaver' && r.jmlTieIn !== 'All JML') return false;
      // Check simple contractor filter match so contractor-only rules only attach to contractors
      const typeFilter = r.propertyFilters.find((f) => f.property === 'type');
      if (
        typeFilter &&
        typeFilter.operator === 'equals' &&
        typeFilter.value.toLowerCase() !== leaver.identityType.toLowerCase()
      ) {
        return false;
      }
      return true;
    })
    .map((r) => ({
      id: `dyn-${r.id}`,
      ruleCode: r.code,
      ruleName: r.name,
      category: r.eventCategory,
      triggerKind: r.triggerKind,
      targetObject: r.targetObject,
      mutationSummary:
        r.attributeMutations.length > 0
          ? r.attributeMutations
              .map((m) => `${m.targetObject}.${m.property} → ${m.value}`)
              .join(' · ')
          : r.actions[0] ?? 'Lifecycle rule action',
      actionSummary:
        r.orchestratedActions.length > 0
          ? r.orchestratedActions
              .map(
                (oa) =>
                  `${getOrchestratedActionMeta(oa.actionType).label} → ${oa.targetRef}`
              )
              .join(' · ')
          : r.actions[0] ?? 'Execute configured event rule',
      dryRunOnly: r.dryRunOnly,
    }));
}
