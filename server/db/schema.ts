import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

/* ========================================================================== */
/* Enums                                                                      */
/* ========================================================================== */

export const appRoleEnum = pgEnum('app_role', [
  'admin',
  'reviewer',
  'auditor',
  'demo_readonly',
]);

export const connectorTypeEnum = pgEnum('connector_type', [
  'ldap-ad',
  'entra-id',
  'powershell',
  'scim',
  'rest-api',
  'exchange',
]);

export const systemStatusEnum = pgEnum('system_status', [
  'Connected',
  'Warning',
  'Draft',
  'Error',
]);

export const provisioningModeEnum = pgEnum('provisioning_mode', [
  'Live Target Write',
  'Simulation Mode (Dry-Run)',
  'Read-Only Import',
]);

export const targetEntityEnum = pgEnum('target_entity', [
  'account',
  'resource',
  'org_unit',
  'ignore',
]);

export const mappingScopeEnum = pgEnum('mapping_scope', [
  'account',
  'resource',
  'assignment',
  'org_unit',
  'correlation',
]);

export const mappingDirectionEnum = pgEnum('mapping_direction', [
  'inbound',
  'outbound',
  'bidirectional',
]);

export const identityKindEnum = pgEnum('identity_kind', [
  'employee',
  'contractor',
  'non_human',
  'computer',
]);

export const accountStatusEnum = pgEnum('account_status', [
  'active',
  'disabled',
  'locked',
  'quarantined',
  'deleted',
]);

export const correlationStateEnum = pgEnum('correlation_state', [
  'correlated',
  'orphaned',
  'disabled_leaver',
]);

export const assignmentStateEnum = pgEnum('assignment_state', [
  'reconciled',
  'drift',
  'revoked',
  'pending_delete',
]);

export const importStatusEnum = pgEnum('import_status', [
  'Running',
  'Completed',
  'Completed with Warnings',
  'Failed',
]);

export const reviewDecisionEnum = pgEnum('review_decision', [
  'Pending',
  'Approved',
  'Revoked',
]);

export const findingKindEnum = pgEnum('finding_kind', ['assurance', 'sod']);

export const findingStatusEnum = pgEnum('finding_status', [
  'Open',
  'Resolved',
  'Mitigated',
  'Compensating Control',
  'Risk Accepted',
  'Exception Approved',
]);

export const provisioningOperationEnum = pgEnum('provisioning_operation', [
  'Create Account',
  'Update Account',
  'Disable Account',
  'Enable Account',
  'Delete Account',
  'Grant Entitlement',
  'Revoke Entitlement',
]);

export const provisioningStatusEnum = pgEnum('provisioning_status', [
  'Simulation Mode',
  'Queued',
  'In Progress',
  'Completed',
  'Failed',
  'Discarded',
]);

/* ========================================================================== */
/* 1. Tenants, Users & Sessions (Multi-Tenant Auth & RBAC)                    */
/* ========================================================================== */

export const tenants = pgTable('tenants', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  isDemo: boolean('is_demo').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}).enableRLS();

export const appUsers = pgTable(
  'app_users',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    displayName: text('display_name').notNull(),
    passwordHash: text('password_hash').notNull(),
    role: appRoleEnum('role').notNull().default('admin'),
    active: boolean('active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('app_users_tenant_email_uq').on(t.tenantId, t.email)]
).enableRLS();

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => appUsers.id, { onDelete: 'cascade' }),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('sessions_expires_idx').on(t.expiresAt)]
).enableRLS();

/* ========================================================================== */
/* 2. Systems, Encrypted Vault Secrets, AD Categorization & Mappings          */
/* ========================================================================== */

export const systems = pgTable(
  'systems',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    connectorType: connectorTypeEnum('connector_type').notNull(),
    category: text('category').notNull().default('IdP'),
    tier: text('tier').notNull().default('Tier-1'),
    environment: text('environment').notNull().default('Production'),
    status: systemStatusEnum('status').notNull().default('Draft'),
    provisioningMode: provisioningModeEnum('provisioning_mode')
      .notNull()
      .default('Read-Only Import'),
    authoritativeSource: boolean('authoritative_source').notNull().default(false),
    owner: text('owner').notNull().default('IAM Operations'),
    /** Non-secret protocol config: domainFqdn, port, baseDNs, filters, ingestionMode, etc. */
    configJson: jsonb('config_json').$type<Record<string, unknown>>().notNull().default({}),
    syncScheduleJson: jsonb('sync_schedule_json')
      .$type<{
        deltaIntervalMins: number;
        fullReconSchedule: string;
        orphanPolicy: string;
        deleteThresholdPct: number;
      }>()
      .notNull()
      .default({
        deltaIntervalMins: 15,
        fullReconSchedule: '02:00 UTC Daily',
        orphanPolicy: 'Flag for Orphan Adoption',
        deleteThresholdPct: 10,
      }),
    lastTestJson: jsonb('last_test_json').$type<Record<string, unknown> | null>(),
    lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('systems_tenant_code_uq').on(t.tenantId, t.code),
    index('systems_tenant_type_idx').on(t.tenantId, t.connectorType),
  ]
).enableRLS();

/**
 * Isolated AES-256-GCM encrypted secrets vault.
 * Never joined into public GET responses — only `maskedPreview` & `vaultRef` are exposed.
 */
export const systemSecrets = pgTable(
  'system_secrets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    secretKey: text('secret_key').notNull(), // e.g. 'connection_string', 'bind_password', 'ingest_hmac_secret'
    vaultRef: text('vault_ref').notNull(),
    ciphertextB64: text('ciphertext_b64').notNull(),
    ivB64: text('iv_b64').notNull(),
    authTagB64: text('auth_tag_b64').notNull(),
    keyVersion: integer('key_version').notNull().default(1),
    maskedPreview: text('masked_preview').notNull(),
    rotatedAt: timestamp('rotated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('system_secrets_sys_key_uq').on(t.systemId, t.secretKey)]
).enableRLS();

export interface CategoryPredicate {
  attribute: string;
  operator:
    | 'equals'
    | 'not_equals'
    | 'contains'
    | 'starts_with'
    | 'ends_with'
    | 'exists'
    | 'not_exists'
    | 'bitmask_set'
    | 'bitmask_clear'
    | 'dn_under_ou'
    | 'regex';
  value?: string;
}

/**
 * Priority-ordered object categorization rules (first match wins).
 * Maps raw AD/directory objects into Human Accounts, Privileged Admins, Service Accounts,
 * Computers, Security Groups, Distribution Groups, OUs, Shared Mailboxes, or Ignored.
 */
export const systemObjectCategories = pgTable(
  'system_object_categories',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    priority: integer('priority').notNull().default(100),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    ldapObjectClass: text('ldap_object_class').notNull(), // e.g. 'user', 'computer', 'group', 'organizationalUnit', '*'
    predicatesJson: jsonb('predicates_json')
      .$type<CategoryPredicate[]>()
      .notNull()
      .default([]),
    targetEntity: targetEntityEnum('target_entity').notNull(),
    categoryCode: text('category_code').notNull(), // e.g. 'human_user', 'privileged_admin', 'service_account', 'computer', 'security_group', 'distribution_group', 'ou', 'gmsa', 'break_glass'
    defaultSensitivity: text('default_sensitivity').notNull().default('Standard'),
    autoCreateIdentity: boolean('auto_create_identity').notNull().default(false),
    enabled: boolean('enabled').notNull().default(true),
  },
  (t) => [index('sys_obj_cat_sys_prio_idx').on(t.systemId, t.priority)]
).enableRLS();

/**
 * Unified mapping rules for Accounts, Resources, Resource Assignments (member/memberOf),
 * Organizational Units, and Identity Correlation keys.
 */
export const systemMappings = pgTable(
  'system_mappings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    mappingScope: mappingScopeEnum('mapping_scope').notNull(),
    sourceAttribute: text('source_attribute').notNull(),
    targetField: text('target_field').notNull(),
    direction: mappingDirectionEnum('direction').notNull().default('inbound'),
    transformExpr: text('transform_expr').notNull().default('direct'),
    priority: integer('priority').notNull().default(100),
    isAnchor: boolean('is_anchor').notNull().default(false),
    isSensitive: boolean('is_sensitive').notNull().default(false),
    required: boolean('required').notNull().default(false),
  },
  (t) => [index('sys_mappings_sys_scope_idx').on(t.systemId, t.mappingScope, t.priority)]
).enableRLS();

/* ========================================================================== */
/* 3. Core Identity & Access Spine                                            */
/* ========================================================================== */

export const identities = pgTable(
  'identities',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    identityKind: identityKindEnum('identity_kind').notNull().default('employee'),
    externalKey: text('external_key').notNull(),
    employeeNumber: text('employee_number'),
    displayName: text('display_name').notNull(),
    firstName: text('first_name'),
    lastName: text('last_name'),
    email: text('email'),
    upn: text('upn'),
    department: text('department').notNull().default('Unassigned'),
    title: text('title').notNull().default(''),
    location: text('location').notNull().default(''),
    managerName: text('manager_name'),
    ownerName: text('owner_name'),
    jmlStatus: text('jml_status').notNull().default('Active'),
    riskScore: integer('risk_score').notNull().default(10),
    sodAlert: boolean('sod_alert').notNull().default(false),
    attributesJson: jsonb('attributes_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('identities_tenant_extkey_uq').on(t.tenantId, t.externalKey),
    index('identities_tenant_kind_status_idx').on(t.tenantId, t.identityKind, t.jmlStatus),
    index('identities_tenant_email_idx').on(t.tenantId, t.email),
    index('identities_tenant_empnum_idx').on(t.tenantId, t.employeeNumber),
  ]
).enableRLS();

export const orgUnits = pgTable(
  'org_units',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    externalId: text('external_id').notNull(),
    distinguishedName: text('distinguished_name').notNull(),
    parentDn: text('parent_dn'),
    name: text('name').notNull(),
    ouShort: text('ou_short').notNull(),
    governanceState: text('governance_state').notNull().default('Discovered'),
    businessOwner: text('business_owner'),
    technicalCustodian: text('technical_custodian'),
    objectCount: integer('object_count').notNull().default(0),
    isPrivileged: boolean('is_privileged').notNull().default(false),
    delegationsJson: jsonb('delegations_json').$type<unknown[]>().notNull().default([]),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('org_units_tenant_sys_ext_uq').on(t.tenantId, t.systemId, t.externalId),
    index('org_units_tenant_dn_idx').on(t.tenantId, t.distinguishedName),
  ]
).enableRLS();

export const accounts = pgTable(
  'accounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    identityId: uuid('identity_id').references(() => identities.id, {
      onDelete: 'set null',
    }),
    orgUnitId: uuid('org_unit_id').references(() => orgUnits.id, {
      onDelete: 'set null',
    }),
    externalId: text('external_id').notNull(), // AD objectGUID / Entra id / native PK
    accountName: text('account_name').notNull(), // sAMAccountName
    upn: text('upn'),
    distinguishedName: text('distinguished_name'),
    accountCategory: text('account_category').notNull().default('human_user'),
    status: accountStatusEnum('status').notNull().default('active'),
    correlationState: correlationStateEnum('correlation_state')
      .notNull()
      .default('orphaned'),
    privileged: boolean('privileged').notNull().default(false),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    riskScore: integer('risk_score').notNull().default(15),
    orphanReason: text('orphan_reason'),
    rawAttributesJson: jsonb('raw_attributes_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('accounts_tenant_sys_ext_uq').on(t.tenantId, t.systemId, t.externalId),
    index('accounts_tenant_corr_idx').on(t.tenantId, t.correlationState),
    index('accounts_tenant_cat_idx').on(t.tenantId, t.accountCategory),
    index('accounts_identity_idx').on(t.identityId),
  ]
).enableRLS();

export const resources = pgTable(
  'resources',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    orgUnitId: uuid('org_unit_id').references(() => orgUnits.id, {
      onDelete: 'set null',
    }),
    externalId: text('external_id').notNull(), // AD group objectGUID / SKU ID / ARN
    name: text('name').notNull(),
    technicalId: text('technical_id').notNull(), // DN / SKU / ARN
    resourceType: text('resource_type').notNull().default('security_group'),
    sensitivity: text('sensitivity').notNull().default('Standard'),
    ownerName: text('owner_name'),
    memberCount: integer('member_count').notNull().default(0),
    isPrivileged: boolean('is_privileged').notNull().default(false),
    deletableInTarget: boolean('deletable_in_target').notNull().default(true),
    description: text('description').notNull().default(''),
    rawAttributesJson: jsonb('raw_attributes_json')
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('resources_tenant_sys_ext_uq').on(t.tenantId, t.systemId, t.externalId),
    index('resources_tenant_type_idx').on(t.tenantId, t.resourceType),
    index('resources_tenant_members_idx').on(t.tenantId, t.memberCount),
  ]
).enableRLS();

export const importRuns = pgTable(
  'import_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    runCode: text('run_code').notNull(),
    triggerMode: text('trigger_mode').notNull().default('manual_delta'), // ldaps_direct | agent_push | ldif_upload | manual_delta
    status: importStatusEnum('status').notNull().default('Running'),
    recordsRead: integer('records_read').notNull().default(0),
    accountsUpserted: integer('accounts_upserted').notNull().default(0),
    resourcesUpserted: integer('resources_upserted').notNull().default(0),
    assignmentsUpserted: integer('assignments_upserted').notNull().default(0),
    orgUnitsUpserted: integer('org_units_upserted').notNull().default(0),
    orphansDetected: integer('orphans_detected').notNull().default(0),
    driftDetected: integer('drift_detected').notNull().default(0),
    warnings: integer('warnings').notNull().default(0),
    errors: integer('errors').notNull().default(0),
    durationMs: integer('duration_ms').notNull().default(0),
    stagesJson: jsonb('stages_json').$type<unknown[]>().notNull().default([]),
    errorSummary: text('error_summary'),
    startedAt: timestamp('started_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index('import_runs_tenant_started_idx').on(t.tenantId, t.startedAt)]
).enableRLS();

export const resourceAssignments = pgTable(
  'resource_assignments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    accountId: uuid('account_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    resourceId: uuid('resource_id')
      .notNull()
      .references(() => resources.id, { onDelete: 'cascade' }),
    identityId: uuid('identity_id').references(() => identities.id, {
      onDelete: 'set null',
    }),
    source: text('source').notNull().default('Imported (Direct)'),
    reconciledState: assignmentStateEnum('reconciled_state')
      .notNull()
      .default('reconciled'),
    isNested: boolean('is_nested').notNull().default(false),
    lastSeenImportId: uuid('last_seen_import_id').references(() => importRuns.id, {
      onDelete: 'set null',
    }),
    grantedAt: timestamp('granted_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('res_assign_tenant_sys_acc_res_uq').on(
      t.tenantId,
      t.systemId,
      t.accountId,
      t.resourceId
    ),
    index('res_assign_tenant_state_idx').on(t.tenantId, t.reconciledState),
    index('res_assign_identity_idx').on(t.identityId),
  ]
).enableRLS();

/* ========================================================================== */
/* 4. Governance: Access Reviews, Unified Findings (GA + SoD) & Audit Logs    */
/* ========================================================================== */

export const accessReviews = pgTable(
  'access_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    externalCode: text('external_code').notNull(),
    identityId: uuid('identity_id').references(() => identities.id, {
      onDelete: 'set null',
    }),
    identityName: text('identity_name').notNull(),
    identityTitle: text('identity_title').notNull().default(''),
    department: text('department').notNull().default(''),
    accessType: text('access_type').notNull().default('AD Security Group'),
    roleOrEntitlement: text('role_or_entitlement').notNull(),
    technicalId: text('technical_id').notNull().default(''),
    application: text('application').notNull(),
    reviewer: text('reviewer').notNull(),
    workflowType: text('workflow_type').notNull().default('Manager Approval'),
    workflowCode: text('workflow_code').notNull().default('WF-REV-MGR-01'),
    risk: text('risk').notNull().default('Low'),
    usageSignal: text('usage_signal').notNull().default(''),
    aiRecommendation: text('ai_recommendation').notNull().default('Approve'),
    reason: text('reason').notNull().default(''),
    decision: reviewDecisionEnum('decision').notNull().default('Pending'),
    decidedBy: text('decided_by'),
    decidedAt: timestamp('decided_at', { withTimezone: true }),
    decisionReason: text('decision_reason'),
    provisioningOutcome: text('provisioning_outcome'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    triggeredAt: timestamp('triggered_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('reviews_tenant_ext_uq').on(t.tenantId, t.externalCode),
    index('reviews_tenant_decision_risk_idx').on(t.tenantId, t.decision, t.risk),
    index('reviews_tenant_app_reviewer_idx').on(t.tenantId, t.application, t.reviewer),
  ]
).enableRLS();

export const governanceFindings = pgTable(
  'governance_findings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    findingKind: findingKindEnum('finding_kind').notNull(), // 'assurance' | 'sod'
    externalCode: text('external_code').notNull(),
    controlOrPolicyId: text('control_or_policy_id').notNull(),
    controlOrPolicyCode: text('control_or_policy_code').notNull(),
    controlOrPolicyName: text('control_or_policy_name').notNull(),
    domain: text('domain').notNull(),
    severity: text('severity').notNull().default('High'),
    objectType: text('object_type').notNull(),
    objectName: text('object_name').notNull(),
    targetSystem: text('target_system'),
    department: text('department'),
    conflictingAccess: text('conflicting_access'),
    detail: text('detail').notNull(),
    suggestedFix: text('suggested_fix').notNull().default(''),
    riskScore: integer('risk_score').notNull().default(70),
    status: findingStatusEnum('status').notNull().default('Open'),
    assignedSteward: text('assigned_steward'),
    compensatingControl: text('compensating_control'),
    exceptionExpiry: text('exception_expiry'),
    resolutionNote: text('resolution_note'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    detectedAt: timestamp('detected_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('findings_tenant_ext_uq').on(t.tenantId, t.externalCode),
    index('findings_tenant_kind_status_idx').on(
      t.tenantId,
      t.findingKind,
      t.status,
      t.severity
    ),
    index('findings_tenant_ctrl_idx').on(t.tenantId, t.controlOrPolicyId),
  ]
).enableRLS();

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    actor: text('actor').notNull(),
    actorUserId: uuid('actor_user_id').references(() => appUsers.id, {
      onDelete: 'set null',
    }),
    processTag: text('process_tag').notNull(),
    tone: text('tone').notNull().default('sky'),
    action: text('action').notNull(),
    target: text('target').notNull(),
    batchCode: text('batch_code'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('audit_logs_tenant_created_idx').on(t.tenantId, t.createdAt)]
).enableRLS();

/* ========================================================================== */
/* 5. Outbound Provisioning Queue (Simulation Mode <-> Live Target Write)     */
/* ========================================================================== */

export interface ProvisioningJobMappingDiff {
  attribute: string;
  before: string | null;
  after: string | null;
  sourceRule: string;
}

export const provisioningJobs = pgTable(
  'provisioning_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .notNull()
      .references(() => tenants.id, { onDelete: 'cascade' }),
    systemId: uuid('system_id')
      .notNull()
      .references(() => systems.id, { onDelete: 'cascade' }),
    jobCode: text('job_code').notNull(),
    identityId: uuid('identity_id').references(() => identities.id, {
      onDelete: 'set null',
    }),
    accountId: uuid('account_id').references(() => accounts.id, {
      onDelete: 'set null',
    }),
    resourceId: uuid('resource_id').references(() => resources.id, {
      onDelete: 'set null',
    }),
    identityName: text('identity_name').notNull(),
    identityEmail: text('identity_email').notNull().default(''),
    targetObjectName: text('target_object_name').notNull(),
    operation: provisioningOperationEnum('operation').notNull(),
    status: provisioningStatusEnum('status').notNull().default('Simulation Mode'),
    executionMode: text('execution_mode').notNull().default('dry_run'), // 'dry_run' | 'live'
    triggeredBy: text('triggered_by').notNull().default('Manual Action'),
    requestMethod: text('request_method').notNull().default('POST'),
    requestUrl: text('request_url').notNull().default(''),
    requestPayloadJson: jsonb('request_payload_json').$type<Record<string, unknown> | null>(),
    responseStatus: integer('response_status'),
    responseBodyJson: jsonb('response_body_json').$type<Record<string, unknown> | null>(),
    mappingsJson: jsonb('mappings_json')
      .$type<ProvisioningJobMappingDiff[]>()
      .notNull()
      .default([]),
    attemptCount: integer('attempt_count').notNull().default(0),
    durationMs: integer('duration_ms'),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    executedAt: timestamp('executed_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('prov_jobs_tenant_code_uq').on(t.tenantId, t.jobCode),
    index('prov_jobs_tenant_status_created_idx').on(t.tenantId, t.status, t.createdAt),
    index('prov_jobs_system_status_idx').on(t.systemId, t.status),
  ]
).enableRLS();
