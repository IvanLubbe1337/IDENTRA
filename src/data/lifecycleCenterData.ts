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

export interface LifecycleEventRule {
  id: string;
  code: string;
  name: string;
  eventCategory: 'Joiner' | 'Mover' | 'Leaver' | 'Rehire' | 'Exception';
  triggerEvent: string;
  conditionExpression: string;
  assignedEngine: 'JML Engine' | 'Policy Engine' | 'Workflow Engine' | 'Provisioning Engine';
  actions: string[];
  enabled: boolean;
  dryRunOnly: boolean;
  priority: number;
}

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
    eventCategory: 'Joiner',
    triggerEvent: 'HRIS.StartDate.Updated',
    conditionExpression: 'identity.status == "Pre-Hire" && delta.startDate != null',
    assignedEngine: 'JML Engine',
    actions: [
      'Reschedule AD & Entra ID account enablement date',
      'Notify hiring manager and IT Service Desk of updated Day-1 date',
      'Hold birthright license assignment until new start date',
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 100,
  },
  {
    id: 'ler-2',
    code: 'EVT-JML-02',
    name: 'Contractor Expiry 7-Day Renewal Alert',
    eventCategory: 'Leaver',
    triggerEvent: 'Schedule.ContractEndDate.TMinus7Days',
    conditionExpression: 'identity.type == "Contractor" && daysUntilExit <= 7',
    assignedEngine: 'Workflow Engine',
    actions: [
      'Dispatch branded renewal/offboarding confirmation email to sponsor',
      'Pre-stage 6-step Leaver dry-run simulation job',
      'Escalate to Vendor Governance if unanswered after 48h',
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 120,
  },
  {
    id: 'ler-3',
    code: 'EVT-JML-03',
    name: 'Manager Terminated — Reassign Direct Reports & Approvals',
    eventCategory: 'Leaver',
    triggerEvent: 'JML.Leaver.ManagerOffboarded',
    conditionExpression: 'identity.directReportsCount > 0 || identity.pendingApprovalsCount > 0',
    assignedEngine: 'Workflow Engine',
    actions: [
      'Re-route pending Access Reviews & Marketplace approvals to Skip-Level Manager',
      'Transfer OU & Non-Human ID ownership to Department Head',
      'Flag orphaned direct reports for HRIS manager update',
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 150,
  },
  {
    id: 'ler-4',
    code: 'EVT-JML-04',
    name: 'Mover Cross-Entity Transfer OU & SoD Gate',
    eventCategory: 'Mover',
    triggerEvent: 'HRIS.CompanyOrDepartment.Changed',
    conditionExpression: 'delta.company != null || delta.department != null',
    assignedEngine: 'Policy Engine',
    actions: [
      'Re-evaluate OU Assignment Policies & stage AD Move-ADObject',
      'Run SoD pre-check against new + retained roles',
      'Trigger 7-day access transition grace window before legacy removal',
    ],
    enabled: true,
    dryRunOnly: false,
    priority: 110,
  },
  {
    id: 'ler-5',
    code: 'EVT-JML-05',
    name: 'No-Show Hire Auto-Revocation',
    eventCategory: 'Joiner',
    triggerEvent: 'HRIS.HireStatus.NoShow',
    conditionExpression: 'identity.jmlStatus == "Joiner" && hris.hireStatus == "No-Show"',
    assignedEngine: 'Provisioning Engine',
    actions: [
      'Immediately disable pre-created AD & Entra ID accounts',
      'Reclaim allocated M365 & SaaS license SKUs back to pool',
      'Move AD account to OU=Disabled,OU=NoShow and close onboarding ticket',
    ],
    enabled: true,
    dryRunOnly: true,
    priority: 200,
  },
];
