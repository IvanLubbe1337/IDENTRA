import {
  INITIAL_DEMO_POLICIES,
  INITIAL_DEMO_REVIEWS,
  INITIAL_GOVERNANCE_CONTROLS,
  type DemoGovernanceControl,
  type DemoPolicy,
  type DemoReviewItem,
  type GovernanceControlViolation,
  type ReviewAccessType,
  type ReviewWorkflowType,
} from '@/data/demoSampleData';

export type DatasetScaleMode = 'standard' | 'enterprise' | 'stress';

export type PolicyViolationStatus =
  | 'Open'
  | 'Mitigated'
  | 'Compensating Control'
  | 'Risk Accepted';

export interface DemoPolicyViolation {
  id: string;
  violationCode: string;
  policyId: string;
  policyCode: string;
  policyName: string;
  domain: string;
  severity: 'Critical' | 'High' | 'Medium';
  identityName: string;
  identityType: 'Employee' | 'Contractor' | 'Non-Human / AI' | 'Computer Identity';
  personId?: string;
  nonHumanId?: string;
  department: string;
  application: string;
  conflictingAccess: string;
  detail: string;
  detectedAt: string;
  riskScore: number;
  owner: string;
  status: PolicyViolationStatus;
  resolutionNote?: string;
  compensatingControl?: string;
  exceptionExpiry?: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface ScaleDatasetCounts {
  label: string;
  shortLabel: string;
  description: string;
  targetReviews: number;
  targetGaViolations: number;
  targetPolicyViolations: number;
}

export const DATASET_SCALE_PRESETS: Record<DatasetScaleMode, ScaleDatasetCounts> = {
  standard: {
    label: 'Standard POC (~30 items)',
    shortLabel: 'POC',
    description: 'Compact curated scenario dataset for focused walkthroughs',
    targetReviews: INITIAL_DEMO_REVIEWS.length,
    targetGaViolations: 12,
    targetPolicyViolations: 7,
  },
  enterprise: {
    label: 'Enterprise Scale (3,100+ items)',
    shortLabel: '3K+ Scale',
    description: '1,250 attestations · 1,480 governance violations · 420 SoD violations',
    targetReviews: 1250,
    targetGaViolations: 1480,
    targetPolicyViolations: 420,
  },
  stress: {
    label: 'Mega Scale (10,500+ items)',
    shortLabel: '10K+ Stress',
    description: '5,000 attestations · 4,000 governance violations · 1,500 SoD violations',
    targetReviews: 5000,
    targetGaViolations: 4000,
    targetPolicyViolations: 1500,
  },
};

/* -------------------------------------------------------------------------- */
/* Deterministic PRNG (Mulberry32) so generated enterprise datasets are       */
/* fast (<15ms), reproducible, and realistic across sessions                  */
/* -------------------------------------------------------------------------- */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

const FIRST_NAMES = [
  'Liam', 'Nadia', 'Tomasz', 'Rachel', 'Kwame', 'Sofia', 'Henrik', 'Mei',
  'Carlos', 'Aisha', 'Owen', 'Freya', 'Vikram', 'Chloé', 'Darius', 'Yuki',
  'Marek', 'Zara', 'Connor', 'Ines', 'Rohan', 'Tessa', 'Mateo', 'Ananya',
  'Soren', 'Amara', 'Lucas', 'Hannah', 'Daniel', 'Priya', 'Kieran', 'Noor',
  'Gabriel', 'Leila', 'Ethan', 'Sienna', 'Arjun', 'Maja', 'Noah', 'Camille',
] as const;

const LAST_NAMES = [
  "O'Connor", 'Patel', 'Nowak', 'Cho', 'Mensah', 'Alvarez', 'Lindstrom', 'Chen',
  'Silva', 'Bello', 'Davies', 'Bergstrom', 'Rao', 'Laurent', 'Kowalski', 'Tanaka',
  'Novak', 'Hassan', 'Gallagher', 'Moreau', 'Kapoor', 'Vermeer', 'Rojas', 'Iyer',
  'Holm', 'Okafor', 'Meyer', 'Cole', 'Kim', 'Nair', 'Walsh', 'Al-Mansoor',
  'Costa', 'Farah', 'Brooks', 'Rossi', 'Mehta', 'Svensson', 'Park', 'Dupont',
] as const;

const DEPARTMENTS = [
  'Corporate Finance & Treasury',
  'Platform & Cloud Engineering',
  'Global Revenue & Enterprise Sales',
  'Data Governance & Analytics',
  'Security Operations & IAM',
  'Supply Chain & Procurement',
  'Legal, Risk & Compliance',
  'People Operations & HRIS',
] as const;

const TITLES_BY_DEPT: Record<string, readonly string[]> = {
  'Corporate Finance & Treasury': ['Senior Financial Analyst', 'AP Specialist', 'Treasury Controller', 'GL Accountant', 'FP&A Manager'],
  'Platform & Cloud Engineering': ['Staff SRE', 'Cloud Platform Engineer', 'DevOps Specialist', 'Kubernetes Lead', 'Release Engineer'],
  'Global Revenue & Enterprise Sales': ['Enterprise Account Executive', 'Deal Desk Analyst', 'Regional Sales Ops', 'Revenue Manager'],
  'Data Governance & Analytics': ['Analytics Engineer', 'BI Steward', 'Data Scientist', 'Warehouse Architect'],
  'Security Operations & IAM': ['IAM Engineer', 'SOC Analyst', 'Cloud Security Architect', 'GRC Specialist'],
  'Supply Chain & Procurement': ['Procurement Lead', 'Vendor Onboarding Analyst', 'ERP Buyer', 'Logistics Coordinator'],
  'Legal, Risk & Compliance': ['SOX Auditor', 'Privacy Counsel', 'Internal Controls Lead', 'Compliance Analyst'],
  'People Operations & HRIS': ['Workday Analyst', 'HRIS Specialist', 'Payroll Operations Lead', 'Talent Coordinator'],
};

const REVIEWERS = [
  'Claire Vance',
  'David Chen',
  'Alex Carter',
  'Priya Nair',
  'Marcus Bell',
  'Hannah Lindqvist',
  'Ivan Lubbe',
  'Sarah Jenkins',
] as const;

const LOCATIONS = [
  'London, UK (EMEA HQ)',
  'New York, US',
  'Frankfurt, DE',
  'Johannesburg, ZA',
  'Amsterdam, NL',
  'Singapore, SG',
  'Dublin, IE',
  'Austin, US',
] as const;

interface ReviewCatalogTemplate {
  accessType: ReviewAccessType;
  roleOrEntitlement: string;
  technicalId: string;
  parentBusinessRole: string;
  application: string;
  workflowType: ReviewWorkflowType;
  workflowCode: string;
  sensitivity: 'Critical' | 'High' | 'Standard';
  owner: string;
  ownerRole: string;
  monthlyCost?: string;
  description: string;
  nestedPermissions: string[];
  sodImpact?: string;
}

const REVIEW_TEMPLATES: ReviewCatalogTemplate[] = [
  {
    accessType: 'AD Security Group',
    roleOrEntitlement: 'SG-Finance-SAP-AP-Post',
    technicalId: 'CN=SG-Finance-SAP-AP-Post,OU=Finance,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    parentBusinessRole: 'Finance: AP-Clerk',
    application: 'Active Directory',
    workflowType: 'SOX Control Owner Approval',
    workflowCode: 'WF-REV-SOX-04',
    sensitivity: 'Critical',
    owner: 'David Chen',
    ownerRole: 'Treasury Director',
    description: 'Authorizes Accounts Payable invoice posting and vendor ledger reconciliation in SAP S/4HANA.',
    nestedPermissions: ['SAP_FI_AP_POST', 'SAP_VENDOR_READ', 'AD_DFS_FIN_LEDGER_RW'],
    sodImpact: 'Conflicts with Treasury: Payment Approver (SOX-SOD-402).',
  },
  {
    accessType: 'AD Security Group',
    roleOrEntitlement: 'SG-Corp-VPN-SplitTunnel',
    technicalId: 'CN=SG-Corp-VPN-SplitTunnel,OU=Network,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    parentBusinessRole: 'Workforce: Standard Remote Access',
    application: 'Active Directory',
    workflowType: 'Manager Approval',
    workflowCode: 'WF-REV-MGR-01',
    sensitivity: 'Standard',
    owner: 'Alex Carter',
    ownerRole: 'VP Engineering',
    description: 'Standard corporate VPN tunnel and internal intranet gateway entitlement.',
    nestedPermissions: ['VPN_GW_CONNECT', 'DNS_CORP_RESOLVE'],
  },
  {
    accessType: 'AD Security Group',
    roleOrEntitlement: 'SG-Tier1-Server-Operators',
    technicalId: 'CN=SG-Tier1-Server-Operators,OU=Tier1,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    parentBusinessRole: 'Infra: Server Operations',
    application: 'Active Directory',
    workflowType: 'Dual-Stage (Manager → App Owner)',
    workflowCode: 'WF-REV-DUAL-02',
    sensitivity: 'High',
    owner: 'Priya Nair',
    ownerRole: 'Principal Platform Engineer',
    description: 'Grants remote management and service restart permissions on Tier-1 Windows application servers.',
    nestedPermissions: ['WINRM_EXEC_TIER1', 'SVC_RESTART_APP', 'EVENTLOG_READ_ALL'],
  },
  {
    accessType: 'Entra ID License',
    roleOrEntitlement: 'Microsoft 365 E5 + Copilot Enterprise',
    technicalId: 'SKU:06ebc4ee-1bb5-47dd-8120-11324bc54e06+COPILOT',
    parentBusinessRole: 'Workforce: Productivity Premium',
    application: 'Microsoft Entra ID',
    workflowType: 'Manager Approval',
    workflowCode: 'WF-REV-MGR-01',
    sensitivity: 'Standard',
    owner: 'Claire Vance',
    ownerRole: 'IT FinOps Steward',
    monthlyCost: '$87/mo',
    description: 'Enterprise productivity suite with Defender Plan 2, Purview compliance, and M365 Copilot seat.',
    nestedPermissions: ['EXO_ENTERPRISE', 'TEAMS_PREMIUM', 'COPILOT_M365_SEAT', 'DEFENDER_P2'],
  },
  {
    accessType: 'Entra ID License',
    roleOrEntitlement: 'Power BI Pro & Fabric Capacity Seat',
    technicalId: 'SKU:a403ebcc-fae0-4ca2-8c8c-7a907fd6c235',
    parentBusinessRole: 'Analytics: BI Publisher',
    application: 'Microsoft Entra ID',
    workflowType: 'Entitlement Owner Approval',
    workflowCode: 'WF-REV-ENT-03',
    sensitivity: 'Standard',
    owner: 'Hannah Lindqvist',
    ownerRole: 'Chief Data Officer',
    monthlyCost: '$24/mo',
    description: 'Allows publishing and sharing Power BI dashboards across enterprise workspaces.',
    nestedPermissions: ['PBI_WORKSPACE_PUBLISH', 'FABRIC_SQL_QUERY'],
  },
  {
    accessType: 'Business Role',
    roleOrEntitlement: 'SAP S/4HANA Treasury Wire Approver',
    technicalId: 'ROLE:SAP_TR_WIRE_APPROVER_L2',
    parentBusinessRole: 'Treasury: Payment Approver',
    application: 'SAP S/4HANA Finance',
    workflowType: 'SOX Control Owner Approval',
    workflowCode: 'WF-REV-SOX-04',
    sensitivity: 'Critical',
    owner: 'David Chen',
    ownerRole: 'Treasury Director',
    description: 'Releases outbound SWIFT and ACH treasury wire batches up to $250k.',
    nestedPermissions: ['F110_PAYMENT_RELEASE', 'BCM_BATCH_SIGN', 'BANK_MASTER_READ'],
    sodImpact: 'Conflicts with Vendor Master Maintenance & AP Invoice Posting (SOX-SOD-402).',
  },
  {
    accessType: 'Business Role',
    roleOrEntitlement: 'Salesforce Enterprise Deal Desk',
    technicalId: 'ROLE:SFDC_DEAL_DESK_APPROVER',
    parentBusinessRole: 'Sales: Regional CRM Lead',
    application: 'Salesforce Enterprise CRM',
    workflowType: 'Application Owner Approval',
    workflowCode: 'WF-REV-APP-05',
    sensitivity: 'Standard',
    owner: 'Marcus Bell',
    ownerRole: 'VP Enterprise Sales',
    monthlyCost: '$150/mo',
    description: 'Approves enterprise quote discounts >15% and multi-year contract schedules.',
    nestedPermissions: ['CPQ_QUOTE_APPROVE', 'OPPORTUNITY_EDIT_ALL', 'CONTRACT_EXPORT'],
  },
  {
    accessType: 'Business Role',
    roleOrEntitlement: 'AWS Prod Vault Read-Write Operator',
    technicalId: 'arn:aws:iam::904128301:role/AWSReservedSSO_ProdVaultOperator',
    parentBusinessRole: 'Prod K8s Operator (JIT)',
    application: 'AWS Prod Vault',
    workflowType: 'Dual-Stage (Manager → App Owner)',
    workflowCode: 'WF-REV-DUAL-02',
    sensitivity: 'Critical',
    owner: 'Alex Carter',
    ownerRole: 'VP Engineering',
    description: 'Production AWS IAM Identity Center permission set for EKS clusters and KMS key ops.',
    nestedPermissions: ['eks:DescribeCluster', 'secretsmanager:GetSecretValue', 'ec2:ModifyInstance'],
    sodImpact: 'Violates ACC-JIT-118 if held as standing access rather than 4h ephemeral JIT.',
  },
  {
    accessType: 'Business Role',
    roleOrEntitlement: 'Snowflake PII Lake Analyst',
    technicalId: 'SF_ROLE_PII_ANALYTICS_READ',
    parentBusinessRole: 'Data: Regulated Analytics',
    application: 'Snowflake PII Lake',
    workflowType: 'Data Owner & SecOps Approval',
    workflowCode: 'WF-REV-DATA-06',
    sensitivity: 'High',
    owner: 'Hannah Lindqvist',
    ownerRole: 'Chief Data Officer',
    description: 'Read access to masked customer PII schemas in Snowflake production data warehouse.',
    nestedPermissions: ['USAGE_WH_ANALYTICS', 'SELECT_CUST_PII_MASKED', 'EXPORT_AGG_VIEWS'],
  },
  {
    accessType: 'AI Agent Grant',
    roleOrEntitlement: 'MCP Tool Scope: Prod Knowledge & Ticket Read',
    technicalId: 'mcp://identra-prod/scopes/tickets.read+kb.search',
    parentBusinessRole: 'AI Agent: Support Automation',
    application: 'Snowflake PII Lake',
    workflowType: 'Data Owner & SecOps Approval',
    workflowCode: 'WF-REV-DATA-06',
    sensitivity: 'High',
    owner: 'Priya Nair',
    ownerRole: 'Principal Platform Engineer',
    description: 'Scoped OAuth / MCP grant authorizing autonomous agent read queries against sanitized telemetry.',
    nestedPermissions: ['mcp.kb.query', 'mcp.tickets.read', 'telemetry.read_masked'],
  },
  {
    accessType: 'Business Role',
    roleOrEntitlement: 'GitHub Enterprise Repo Maintainer',
    technicalId: 'GH_TEAM:identra-core-maintainers',
    parentBusinessRole: 'Engineering: Core Contributor',
    application: 'GitHub Enterprise',
    workflowType: 'Application Owner Approval',
    workflowCode: 'WF-REV-APP-05',
    sensitivity: 'High',
    owner: 'Alex Carter',
    ownerRole: 'VP Engineering',
    description: 'Merge approval and branch protection management across production repositories.',
    nestedPermissions: ['repo:write', 'pr:merge_protected', 'actions:dispatch'],
  },
  {
    accessType: 'AD Security Group',
    roleOrEntitlement: 'SG-Workday-HR-Reporting-Read',
    technicalId: 'CN=SG-Workday-HR-Reporting-Read,OU=HR,OU=SecurityGroups,DC=corp,DC=identra,DC=net',
    parentBusinessRole: 'HRIS: Workforce Reporting',
    application: 'Workday HRIS',
    workflowType: 'Entitlement Owner Approval',
    workflowCode: 'WF-REV-ENT-03',
    sensitivity: 'High',
    owner: 'Sarah Jenkins',
    ownerRole: 'Head of IAM Operations',
    description: 'Read-only reporting access to headcount, org hierarchy, and cost center allocations.',
    nestedPermissions: ['WD_REPORT_HEADCOUNT', 'WD_ORG_TREE_READ'],
  },
];

const USAGE_HIGH_RISK = [
  'Unused for 114 days · Out-of-band direct grant',
  'Unused for 96 days · Department mismatch after transfer',
  'Unused for 142 days · Dormant license seat',
  'SoD conflict detected · Conflicting role held concurrently',
  'Zero sign-ins in 88 days · Standing privileged assignment',
] as const;

const USAGE_MED_RISK = [
  'Used 2 times in last 60 days · Verify continued business need',
  'Last used 41 days ago · Cross-department secondary access',
  'Last used 34 days ago · Direct assignment (not via birthright)',
] as const;

const USAGE_LOW_RISK = [
  'Active daily usage (26/30 days) · Matches birthright policy',
  'Active weekly usage · Peer group adoption 94%',
  'Used yesterday · Aligned with Workday department & job title',
  'Consistent usage (19 logins/mo) · Zero SoD conflicts',
] as const;

export function generateScaledReviews(mode: DatasetScaleMode): DemoReviewItem[] {
  const base = INITIAL_DEMO_REVIEWS.map((r) => ({
    ...r,
    workflowStages: r.workflowStages.map((s) => ({ ...s })),
    identitySnapshot: { ...r.identitySnapshot },
    entitlementDetails: {
      ...r.entitlementDetails,
      nestedPermissions: [...r.entitlementDetails.nestedPermissions],
    },
  }));

  const target = DATASET_SCALE_PRESETS[mode].targetReviews;
  if (target <= base.length) return base;

  const rng = createRng(mode === 'stress' ? 992026 : 422026);
  const out: DemoReviewItem[] = [...base];
  const extraCount = target - base.length;

  for (let i = 0; i < extraCount; i++) {
    const idx = i + 1;
    const tpl = REVIEW_TEMPLATES[i % REVIEW_TEMPLATES.length];
    const dept = pick(rng, DEPARTMENTS);
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const isAgent = tpl.accessType === 'AI Agent Grant';
    const fullName = isAgent
      ? `agent.${first.toLowerCase()}-${['triage', 'sync', 'audit', 'finops', 'copilot'][i % 5]}-${String(idx).padStart(3, '0')}`
      : `${first} ${last}`;
    const empCode = isAgent ? `NHI-${2000 + idx}` : `EMP-${11000 + idx}`;
    const emailSlug = `${first.toLowerCase().replace(/[^a-z]/g, '')}.${last.toLowerCase().replace(/[^a-z]/g, '')}`;
    const reviewer = pick(rng, REVIEWERS);
    const location = pick(rng, LOCATIONS);
    const title = isAgent
      ? 'Autonomous AI Agent / Bot'
      : pick(rng, TITLES_BY_DEPT[dept] ?? ['Enterprise Specialist']);

    // Realistic enterprise distribution: ~20% High, ~30% Medium, ~50% Low
    const riskRoll = rng();
    const risk: DemoReviewItem['risk'] =
      riskRoll < 0.2 ? 'High' : riskRoll < 0.5 ? 'Medium' : 'Low';

    const aiRecommendation: DemoReviewItem['aiRecommendation'] =
      risk === 'High'
        ? rng() < 0.85
          ? 'Revoke'
          : 'Approve'
        : risk === 'Medium'
          ? rng() < 0.35
            ? 'Revoke'
            : 'Approve'
          : rng() < 0.08
            ? 'Revoke'
            : 'Approve';

    // ~24% already certified in the active Q4 campaign so progress bar feels live
    const statusRoll = rng();
    let decision: DemoReviewItem['decision'] = 'Pending';
    if (statusRoll < 0.18) decision = 'Approved';
    else if (statusRoll < 0.24) decision = 'Revoked';

    const usageSignal =
      risk === 'High'
        ? pick(rng, USAGE_HIGH_RISK)
        : risk === 'Medium'
          ? pick(rng, USAGE_MED_RISK)
          : pick(rng, USAGE_LOW_RISK);

    const reason =
      aiRecommendation === 'Revoke'
        ? `${usageSignal}. Recommend revoking to maintain least-privilege compliance.`
        : `${usageSignal}. Peer similarity ${84 + Math.floor(rng() * 15)}% within ${dept}.`;

    const dayOffset = 1 + (i % 19);
    const dayStr = String(dayOffset).padStart(2, '0');
    const hourStr = String(7 + (i % 11)).padStart(2, '0');
    const minStr = String((i * 7) % 60).padStart(2, '0');
    const triggeredAt = `2026-11-${dayStr} ${hourStr}:${minStr}`;

    const isDecided = decision !== 'Pending';
    const stages =
      tpl.workflowType === 'Dual-Stage (Manager → App Owner)'
        ? [
            {
              step: 'Stage 1',
              approverRole: 'Line Manager',
              assignee: reviewer,
              status: isDecided ? ('Completed' as const) : ('Active' as const),
            },
            {
              step: 'Stage 2',
              approverRole: 'Application Owner',
              assignee: tpl.owner,
              status: isDecided ? ('Completed' as const) : ('Queued' as const),
            },
          ]
        : [
            {
              step: 'Stage 1',
              approverRole: tpl.workflowType.replace(' Approval', ''),
              assignee: reviewer,
              status: isDecided ? ('Completed' as const) : ('Active' as const),
            },
          ];

    out.push({
      id: `rev-ent-${idx}`,
      identity: fullName,
      identityTitle: title,
      department: dept,
      accessType: tpl.accessType,
      roleOrEntitlement: tpl.roleOrEntitlement,
      technicalId: tpl.technicalId,
      parentBusinessRole: tpl.parentBusinessRole,
      application: tpl.application,
      reviewer,
      workflowType: tpl.workflowType,
      workflowCode: tpl.workflowCode,
      triggeredBy:
        i % 3 === 0
          ? 'Q4 Quarterly Certification Campaign'
          : i % 3 === 1
            ? 'Mover Department Transfer Rule'
            : 'Continuous Privilege & License Hygiene',
      triggeredAt,
      escalationPolicy: 'Escalate to Line Manager +1 after 5 business days',
      workflowStages: stages,
      identitySnapshot: {
        email: isAgent ? `owner: ${reviewer}` : `${emailSlug}.${idx}@identra-corp.io`,
        employeeNumber: empCode,
        manager: reviewer,
        location,
        contractType: isAgent ? 'Non-Human / AI Agent' : i % 7 === 0 ? 'External Contractor' : 'Full-Time Employee',
        riskScore:
          risk === 'High'
            ? 72 + Math.floor(rng() * 25)
            : risk === 'Medium'
              ? 35 + Math.floor(rng() * 30)
              : 8 + Math.floor(rng() * 20),
        lastLogin: `2026-11-${String(Math.min(28, dayOffset + 4)).padStart(2, '0')} 09:${minStr}`,
        activeGrantsCount: 4 + (i % 14),
      },
      entitlementDetails: {
        description: tpl.description,
        owner: tpl.owner,
        ownerRole: tpl.ownerRole,
        sensitivity: tpl.sensitivity,
        grantedOn: `2025-${String(1 + (i % 12)).padStart(2, '0')}-${String(10 + (i % 18)).padStart(2, '0')}`,
        lastUsed: risk === 'High' ? '104 days ago' : risk === 'Medium' ? '36 days ago' : 'Today',
        totalHolders: 18 + ((i * 13) % 420),
        sodImpact: risk === 'High' ? tpl.sodImpact : undefined,
        nestedPermissions: tpl.nestedPermissions,
      },
      risk,
      usageSignal,
      monthlyCost: tpl.monthlyCost,
      aiRecommendation,
      reason,
      decision,
      decidedBy: isDecided ? reviewer : undefined,
      decidedAt: isDecided ? `2026-11-${String(Math.min(29, dayOffset + 2)).padStart(2, '0')} 14:${minStr}` : undefined,
      decisionReason: isDecided
        ? decision === 'Approved'
          ? `Certified active business need by ${reviewer}.`
          : `Revoked stale / non-compliant grant by ${reviewer}.`
        : undefined,
      provisioningOutcome: isDecided
        ? decision === 'Approved'
          ? 'Access Kept (Certified through next cycle)'
          : `Access Removed (Revocation dispatched to ${tpl.application})`
        : undefined,
    });
  }

  return out;
}

/* -------------------------------------------------------------------------- */
/* Scaled Governance Assurance Controls & Violations Generator                */
/* -------------------------------------------------------------------------- */

const TARGET_SYSTEMS_LIST = [
  'Active Directory',
  'Microsoft Entra ID',
  'SAP S/4HANA Finance',
  'AWS Prod Vault',
  'Snowflake PII Lake',
  'Okta Workforce',
] as const;

export function generateScaledGovernanceControls(
  mode: DatasetScaleMode
): DemoGovernanceControl[] {
  const baseControls: DemoGovernanceControl[] = INITIAL_GOVERNANCE_CONTROLS.map((c) => ({
    ...c,
    preventativeTestExample: { ...c.preventativeTestExample },
    violations: c.violations.map((v) => ({ ...v })),
  }));

  const targetTotal = DATASET_SCALE_PRESETS[mode].targetGaViolations;
  const currentCount = baseControls.reduce((sum, c) => sum + c.violations.length, 0);
  if (targetTotal <= currentCount) return baseControls;

  const rng = createRng(mode === 'stress' ? 771001 : 551001);
  const extraNeeded = targetTotal - currentCount;

  // Weight violations realistically across the 7 controls
  const controlWeights: { id: string; weight: number }[] = [
    { id: 'ga-ent-owner', weight: 0.24 },
    { id: 'ga-app-owner', weight: 0.04 },
    { id: 'ga-id-mgr', weight: 0.22 },
    { id: 'ga-orphans', weight: 0.14 },
    { id: 'ga-nhi-steward', weight: 0.1 },
    { id: 'ga-priv-recert', weight: 0.08 },
    { id: 'ga-empty-entitlements', weight: 0.18 },
  ];

  // Expand totalEvaluated realistically at enterprise/stress scale so compliance % stays meaningful
  const evalMultiplier = mode === 'stress' ? 3 : 1.5;
  baseControls.forEach((ctrl) => {
    ctrl.totalEvaluated = Math.round(ctrl.totalEvaluated * evalMultiplier);
  });

  const byId = new Map(baseControls.map((c) => [c.id, c]));

  let seq = 1;
  for (const cw of controlWeights) {
    const ctrl = byId.get(cw.id);
    if (!ctrl) continue;
    const count = Math.max(1, Math.round(extraNeeded * cw.weight));

    for (let i = 0; i < count; i++) {
      const idNum = seq++;
      const first = pick(rng, FIRST_NAMES);
      const last = pick(rng, LAST_NAMES);
      const dept = pick(rng, DEPARTMENTS);
      const steward = pick(rng, REVIEWERS);
      const targetSys = pick(rng, TARGET_SYSTEMS_LIST);
      const dayStr = String(10 + (idNum % 18)).padStart(2, '0');
      const hrStr = String(6 + (idNum % 14)).padStart(2, '0');
      const minStr = String((idNum * 11) % 60).padStart(2, '0');
      const detectedAt = `2026-11-${dayStr} ${hrStr}:${minStr}`;
      // ~14% pre-resolved so users can see Resolved filter & compliance delta
      const preResolved = rng() < 0.14;

      let v: GovernanceControlViolation;
      switch (cw.id) {
        case 'ga-ent-owner': {
          const prefix = ['SG', 'SAP', 'AWS', 'SF', 'AZ'][idNum % 5];
          const groupCode = `${prefix}-${dept.split(' ')[0].toUpperCase()}-${String(100 + idNum)}`;
          v = {
            id: `gv-scale-ent-${idNum}`,
            objectName: groupCode,
            objectType: 'Entitlement',
            targetSystem: targetSys,
            technicalId: `ENT://${targetSys.toLowerCase().replace(/\s+/g, '-')}/${groupCode}`,
            detail: `Imported entitlement from ${targetSys} has null Entitlement Owner; ${8 + (idNum % 64)} active holders unattested.`,
            detectedAt,
            suggestedFix: `Assign ${steward} as accountable Entitlement Owner`,
            resolved: preResolved,
            remediationOutcome: preResolved
              ? `Assigned ${steward} as Entitlement Owner via bulk hygiene.`
              : undefined,
          };
          break;
        }
        case 'ga-app-owner': {
          const appName = `${['Regional', 'EMEA', 'NA', 'APAC', 'Legacy', 'Cloud'][idNum % 6]} ${['ERP', 'CRM', 'Billing', 'Analytics', 'SFTP', 'Portal'][idNum % 6]} #${idNum}`;
          v = {
            id: `gv-scale-app-${idNum}`,
            objectName: appName,
            objectType: 'Application',
            targetSystem: targetSys,
            detail: `Application steward inactive or unassigned for ${15 + (idNum % 75)} days.`,
            detectedAt,
            suggestedFix: `Assign ${steward} as Application Owner`,
            resolved: preResolved,
            remediationOutcome: preResolved ? `Assigned ${steward} as Application Owner.` : undefined,
          };
          break;
        }
        case 'ga-id-mgr': {
          const empId = `EMP-${21000 + idNum}`;
          v = {
            id: `gv-scale-mgr-${idNum}`,
            objectName: `${first} ${last} (${empId})`,
            objectType: 'Identity',
            targetSystem: 'Active Directory',
            detail:
              idNum % 2 === 0
                ? `Line manager terminated in Workday; ${dept} reporting line requires re-parenting.`
                : `Missing managerRefId after ${dept} org restructure.`,
            detectedAt,
            suggestedFix: `Bind ${steward} as authoritative Line Manager`,
            resolved: preResolved,
            remediationOutcome: preResolved ? `Updated reporting line to ${steward}.` : undefined,
          };
          break;
        }
        case 'ga-orphans': {
          const acctName = `${['svc', 'ext', 'tmp', 'adm', 'ops'][idNum % 5]}_${first.toLowerCase().replace(/[^a-z]/g, '')}${idNum}`;
          v = {
            id: `gv-scale-orp-${idNum}`,
            objectName: acctName,
            objectType: 'Account',
            targetSystem: targetSys,
            technicalId: `${targetSys}:${acctName}`,
            detail: `Uncorrelated account detected on ${targetSys}; no matching HRIS personId or approved exception.`,
            detectedAt,
            suggestedFix: `Quarantine account or adopt via Orphan Adoption workflow`,
            resolved: preResolved,
            remediationOutcome: preResolved ? `Account quarantined & queued for adoption.` : undefined,
          };
          break;
        }
        case 'ga-nhi-steward': {
          const nhiName = `${['api', 'bot', 'svc', 'mcp'][idNum % 4]}.${dept.split(' ')[0].toLowerCase()}-worker-${idNum}`;
          v = {
            id: `gv-scale-nhi-${idNum}`,
            objectName: nhiName,
            objectType: 'Non-Human ID',
            targetSystem: targetSys,
            detail: `Non-human credential missing accountable human steward; key unrotated for ${92 + (idNum % 140)} days.`,
            detectedAt,
            suggestedFix: `Bind ${steward} as steward & enforce 60d secret rotation TTL`,
            resolved: preResolved,
            remediationOutcome: preResolved ? `Bound ${steward} as steward and rotated secret.` : undefined,
          };
          break;
        }
        case 'ga-priv-recert': {
          const roleName = `Tier0-${dept.split(' ')[0]}-Admin-${String(idNum).padStart(3, '0')}`;
          v = {
            id: `gv-scale-rec-${idNum}`,
            objectName: roleName,
            objectType: 'Role',
            targetSystem: targetSys,
            detail: `${91 + (idNum % 45)} days since last Tier-0 recertification; exceeds 90-day governance SLA.`,
            detectedAt,
            suggestedFix: `Trigger immediate Access Review & enforce 4h JIT elevation`,
            resolved: preResolved,
            remediationOutcome: preResolved ? `Recertification workflow triggered & JIT enforced.` : undefined,
          };
          break;
        }
        default: {
          // ga-empty-entitlements
          const daysEmpty = 35 + (idNum % 260);
          const isProtected = idNum % 7 === 0;
          const groupName = isProtected
            ? `SG-BreakGlass-DR-${String(idNum).padStart(3, '0')}`
            : `SG-Temp-Project-${String(2023 + (idNum % 3))}-${String(idNum).padStart(3, '0')}`;
          v = {
            id: `gv-scale-emp-${idNum}`,
            objectName: groupName,
            objectType: 'Entitlement',
            targetSystem: targetSys,
            technicalId: `CN=${groupName},OU=LegacyGroups,DC=corp,DC=identra,DC=net`,
            detail: isProtected
              ? `Zero members for ${daysEmpty} days — reserved Disaster Recovery / break-glass group.`
              : `Imported from ${targetSys} with 0 active members for ${daysEmpty} days; no birthright or role reference.`,
            detectedAt,
            daysEmpty,
            deletableInTarget: !isProtected,
            nonDeletableReason: isProtected
              ? 'Protected break-glass / DR container — approve retention exception instead of deleting.'
              : undefined,
            suggestedFix: isProtected
              ? 'Approve 180-day break-glass governance exception'
              : `Trigger ${targetSys} target-system deletion task`,
            resolved: preResolved,
            remediationOutcome: preResolved
              ? isProtected
                ? 'Approved 180-day break-glass retention exception.'
                : `Dispatched ${targetSys} deletion task.`
              : undefined,
          };
          break;
        }
      }

      ctrl.violations.push(v);
    }
  }

  return baseControls;
}

/* -------------------------------------------------------------------------- */
/* Seed & Scaled SoD / Policy Violation Instances                             */
/* -------------------------------------------------------------------------- */

export const INITIAL_POLICY_VIOLATIONS: DemoPolicyViolation[] = [
  {
    id: 'pv-elena-sod',
    violationCode: 'SOD-402-0001',
    policyId: 'pol-sod-402',
    policyCode: 'SOX-SOD-402',
    policyName: 'Forbid Vendor Creation + Wire Approval',
    domain: '03 · Business Alignment',
    severity: 'Critical',
    identityName: 'Elena Vance',
    identityType: 'Employee',
    personId: 'p-elena',
    department: 'Corporate Finance & Treasury',
    application: 'SAP S/4HANA Finance',
    conflictingAccess: 'Finance: AP-Clerk ↔ Treasury: Payment Approver',
    detail: 'Retained legacy Finance: AP-Clerk after lateral move to Treasury Payment Approver.',
    detectedAt: '2026-11-24 08:12',
    riskScore: 94,
    owner: 'David Chen',
    status: 'Open',
  },
  {
    id: 'pv-mark-jml',
    violationCode: 'JML-001-0001',
    policyId: 'pol-jml-001',
    policyCode: 'JML-OFF-001',
    policyName: 'Zero-Orphan Leaver Deprovisioning',
    domain: '01 · Identity Lifecycle',
    severity: 'Critical',
    identityName: 'Mark Wilson (Contractor)',
    identityType: 'Contractor',
    personId: 'p-mark',
    department: 'Platform & Cloud Engineering',
    application: 'AWS Prod Vault',
    conflictingAccess: 'Expired Contract + Active Direct AWS Prod Vault Key',
    detail: 'Contractor end date elapsed; direct cloud access key remained active outside role model.',
    detectedAt: '2026-11-24 07:45',
    riskScore: 92,
    owner: 'Alex Carter',
    status: 'Open',
  },
  {
    id: 'pv-agent-pii',
    violationCode: 'NHI-209-0001',
    policyId: 'pol-ai-209',
    policyCode: 'NHI-AI-209',
    policyName: 'AI Agent Raw PII Isolation',
    domain: '06 · Non-Human Governance',
    severity: 'High',
    identityName: 'agent.release-copilot',
    identityType: 'Non-Human / AI',
    nonHumanId: 'nh-deploy',
    department: 'Platform & Cloud Engineering',
    application: 'Snowflake PII Lake',
    conflictingAccess: 'Autonomous Agent + Unmasked Tier-0 PII Read',
    detail: 'Out-of-band Snowflake PII read scope attached to CI/CD AI copilot without masking policy.',
    detectedAt: '2026-11-24 09:05',
    riskScore: 89,
    owner: 'Priya Nair',
    status: 'Open',
  },
  {
    id: 'pv-cmp-sql',
    violationCode: 'CMP-001-0001',
    policyId: 'pol-sod-cmp-001',
    policyCode: 'SOD-CMP-001',
    policyName: 'Forbid Business / Contractor Standing Local Admin on Prod Servers',
    domain: '03 · Business Alignment',
    severity: 'Critical',
    identityName: 'SRV-SQL-FIN01$',
    identityType: 'Computer Identity',
    department: 'Corporate Finance & Treasury',
    application: 'Active Directory',
    conflictingAccess: 'Finance Business User + Standing Local Administrator',
    detail: 'Direct standing Local Admin membership found on Tier-1 Finance SQL server.',
    detectedAt: '2026-11-24 06:30',
    riskScore: 88,
    owner: 'David Chen',
    status: 'Open',
  },
  {
    id: 'pv-cmp-k8s',
    violationCode: 'CMP-001-0002',
    policyId: 'pol-sod-cmp-001',
    policyCode: 'SOD-CMP-001',
    policyName: 'Forbid Business / Contractor Standing Local Admin on Prod Servers',
    domain: '03 · Business Alignment',
    severity: 'Critical',
    identityName: 'SRV-K8S-BUILD04$',
    identityType: 'Computer Identity',
    department: 'Platform & Cloud Engineering',
    application: 'Active Directory',
    conflictingAccess: 'External Contractor + Standing Local Admin on Build Host',
    detail: 'Contractor account granted permanent Local Admin bypassing LAPS / 4h JIT.',
    detectedAt: '2026-11-24 06:30',
    riskScore: 86,
    owner: 'Alex Carter',
    status: 'Open',
  },
  {
    id: 'pv-cmp-pay02',
    violationCode: 'CMP-002-0001',
    policyId: 'pol-cmp-002',
    policyCode: 'POL-CMP-002',
    policyName: 'Mandatory Computer Ownership & 90-Day Stale Machine Quarantine',
    domain: '06 · Non-Human Governance',
    severity: 'High',
    identityName: 'SRV-APP-PAY02$',
    identityType: 'Computer Identity',
    department: 'Corporate Finance & Treasury',
    application: 'Active Directory',
    conflictingAccess: 'Active Production Server + Missing Business Owner',
    detail: 'No Business Owner bound to payment application server object.',
    detectedAt: '2026-11-23 22:00',
    riskScore: 78,
    owner: 'Claire Vance',
    status: 'Open',
  },
  {
    id: 'pv-cmp-wks09',
    violationCode: 'CMP-002-0002',
    policyId: 'pol-cmp-002',
    policyCode: 'POL-CMP-002',
    policyName: 'Mandatory Computer Ownership & 90-Day Stale Machine Quarantine',
    domain: '06 · Non-Human Governance',
    severity: 'High',
    identityName: 'WKS-LEGACY-09$',
    identityType: 'Computer Identity',
    department: 'Global Revenue & Enterprise Sales',
    application: 'Active Directory',
    conflictingAccess: 'Stale Endpoint (118d inactive) + Unquarantined Domain Trust',
    detail: 'Workstation inactive for 118 days without quarantine OU move.',
    detectedAt: '2026-11-23 22:00',
    riskScore: 76,
    owner: 'Marcus Bell',
    status: 'Open',
  },
];

const POLICY_CONFLICT_TEMPLATES: Record<
  string,
  {
    identityType: DemoPolicyViolation['identityType'];
    application: string;
    conflicts: readonly string[];
    detail: string;
  }
> = {
  'pol-sod-402': {
    identityType: 'Employee',
    application: 'SAP S/4HANA Finance',
    conflicts: [
      'Finance: AP-Clerk ↔ Treasury: Payment Approver',
      'Vendor Master Create (XK01) ↔ Wire Release (F110)',
      'GL Journal Post ↔ Period Close Sign-off',
    ],
    detail: 'Simultaneous toxic combination across financial posting and payment release duties.',
  },
  'pol-jml-001': {
    identityType: 'Contractor',
    application: 'AWS Prod Vault',
    conflicts: [
      'Expired Contract + Active AWS IAM Key',
      'Terminated Workday Record + Active VPN Certificate',
      'Leaver Status + Unrevoked GitHub PAT',
    ],
    detail: 'Post-termination residual credential detected outside automated off-boarding sweep.',
  },
  'pol-ai-209': {
    identityType: 'Non-Human / AI',
    application: 'Snowflake PII Lake',
    conflicts: [
      'MCP Agent + Raw Customer PII Table Read',
      'Service Bot + Unmasked HR Compensation Schema',
      'LLM Pipeline + Wildcard S3 Regulated Bucket',
    ],
    detail: 'Non-human identity holds unmasked access to Tier-0 regulated data store.',
  },
  'pol-jit-118': {
    identityType: 'Employee',
    application: 'AWS Prod Vault',
    conflicts: [
      'Standing Prod EKS Cluster-Admin (>4h TTL)',
      'Permanent AWS AdministratorAccess Policy',
      'Standing Entra Global Admin without PIM',
    ],
    detail: 'Standing privileged assignment detected where ephemeral 4h JIT elevation is mandatory.',
  },
  'pol-sod-cmp-001': {
    identityType: 'Computer Identity',
    application: 'Active Directory',
    conflicts: [
      'Contractor + Standing Local Admin on Build Host',
      'Business User + Direct Local Admin on ERP Node',
      'Service Account + Unscoped Local Admin on DB Host',
    ],
    detail: 'Standing local administrator privilege bypasses Windows LAPS / JIT controls.',
  },
  'pol-cmp-002': {
    identityType: 'Computer Identity',
    application: 'Active Directory',
    conflicts: [
      'Stale Endpoint (>90d) + Active AD Computer Trust',
      'Production Server + Missing Business Owner',
      'VDI Host + Expired Technical Custodian',
    ],
    detail: 'Machine identity lacks valid accountability or exceeded 90-day inactivity threshold.',
  },
};

export function generateScaledPolicyViolations(
  mode: DatasetScaleMode
): DemoPolicyViolation[] {
  const base = INITIAL_POLICY_VIOLATIONS.map((v) => ({ ...v }));
  const target = DATASET_SCALE_PRESETS[mode].targetPolicyViolations;
  if (target <= base.length) return base;

  const rng = createRng(mode === 'stress' ? 884422 : 334422);
  const out: DemoPolicyViolation[] = [...base];
  const extra = target - base.length;

  for (let i = 0; i < extra; i++) {
    const idx = i + 1;
    const pol = INITIAL_DEMO_POLICIES[i % INITIAL_DEMO_POLICIES.length];
    const tpl = POLICY_CONFLICT_TEMPLATES[pol.id] ?? POLICY_CONFLICT_TEMPLATES['pol-sod-402'];
    const first = pick(rng, FIRST_NAMES);
    const last = pick(rng, LAST_NAMES);
    const dept = pick(rng, DEPARTMENTS);
    const owner = pick(rng, REVIEWERS);

    let identityName: string;
    if (tpl.identityType === 'Non-Human / AI') {
      identityName = `agent.${first.toLowerCase().replace(/[^a-z]/g, '')}-bot-${String(idx).padStart(3, '0')}`;
    } else if (tpl.identityType === 'Computer Identity') {
      identityName = `${['SRV-APP', 'SRV-SQL', 'WKS-FIN', 'SRV-K8S'][i % 4]}-${String(100 + idx)}$`;
    } else if (tpl.identityType === 'Contractor') {
      identityName = `${first} ${last} (Contractor)`;
    } else {
      identityName = `${first} ${last}`;
    }

    const roll = rng();
    let status: PolicyViolationStatus = 'Open';
    if (roll < 0.1) status = 'Mitigated';
    else if (roll < 0.16) status = 'Compensating Control';
    else if (roll < 0.2) status = 'Risk Accepted';

    const dayStr = String(10 + (idx % 18)).padStart(2, '0');
    const hrStr = String(7 + (idx % 12)).padStart(2, '0');
    const minStr = String((idx * 13) % 60).padStart(2, '0');

    out.push({
      id: `pv-scale-${idx}`,
      violationCode: `${pol.code.slice(0, 7)}-${String(1000 + idx)}`,
      policyId: pol.id,
      policyCode: pol.code,
      policyName: pol.name,
      domain: pol.domain,
      severity: pol.severity,
      identityName,
      identityType: tpl.identityType,
      department: dept,
      application: tpl.application,
      conflictingAccess: pick(rng, tpl.conflicts),
      detail: tpl.detail,
      detectedAt: `2026-11-${dayStr} ${hrStr}:${minStr}`,
      riskScore:
        pol.severity === 'Critical'
          ? 84 + Math.floor(rng() * 15)
          : 66 + Math.floor(rng() * 18),
      owner,
      status,
      compensatingControl:
        status === 'Compensating Control'
          ? 'Dual-Signature Audit Log Review (Monthly SOX Control)'
          : undefined,
      exceptionExpiry: status === 'Risk Accepted' ? '2027-02-28' : undefined,
      resolutionNote:
        status === 'Mitigated'
          ? `Conflicting privilege stripped by ${owner}.`
          : status === 'Compensating Control'
            ? 'Mitigating detective review bound for Q4 close.'
            : status === 'Risk Accepted'
              ? 'Time-bound business exception approved by Risk Committee.'
              : undefined,
      resolvedAt: status !== 'Open' ? `2026-11-24 ${hrStr}:${minStr}` : undefined,
      resolvedBy: status !== 'Open' ? owner : undefined,
    });
  }

  return out;
}

export function syncPoliciesWithViolations(
  policies: DemoPolicy[],
  violations: DemoPolicyViolation[]
): DemoPolicy[] {
  const openByPolicy = new Map<string, { count: number; sampleNames: string[] }>();
  for (const v of violations) {
    if (v.status !== 'Open') continue;
    const entry = openByPolicy.get(v.policyId) ?? { count: 0, sampleNames: [] };
    entry.count += 1;
    if (entry.sampleNames.length < 2) {
      entry.sampleNames.push(v.identityName);
    }
    openByPolicy.set(v.policyId, entry);
  }

  return policies.map((pol) => {
    const info = openByPolicy.get(pol.id);
    return {
      ...pol,
      violations: info?.count ?? 0,
      affectedIdentity: info
        ? info.count > 2
          ? `${info.sampleNames.join(', ')} + ${(info.count - 2).toLocaleString()} more`
          : info.sampleNames.join(' · ')
        : undefined,
    };
  });
}

export function computeGovernanceCompliancePct(
  controls: DemoGovernanceControl[]
): number {
  const openViolations = controls.reduce(
    (sum, c) =>
      sum + (c.detectiveEnabled ? c.violations.filter((v) => !v.resolved).length : 0),
    0
  );
  if (openViolations === 0) return 100;
  const totalEvaluated = Math.max(
    1,
    controls.reduce((sum, c) => sum + c.totalEvaluated, 0)
  );
  // Smooth, realistic enterprise posture score across both small (12) and large (4,000) violation counts
  const rawPct = 100 - (openViolations / totalEvaluated) * 100 * 1.4;
  return Math.max(68, Math.min(99, Math.round(rawPct * 10) / 10));
}

export function formatCompactBadge(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(0)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}
