CREATE TYPE "public"."account_status" AS ENUM('active', 'disabled', 'locked', 'quarantined', 'deleted');--> statement-breakpoint
CREATE TYPE "public"."app_role" AS ENUM('admin', 'reviewer', 'auditor', 'demo_readonly');--> statement-breakpoint
CREATE TYPE "public"."assignment_state" AS ENUM('reconciled', 'drift', 'revoked', 'pending_delete');--> statement-breakpoint
CREATE TYPE "public"."connector_type" AS ENUM('ldap-ad', 'entra-id', 'powershell', 'scim', 'rest-api', 'exchange');--> statement-breakpoint
CREATE TYPE "public"."correlation_state" AS ENUM('correlated', 'orphaned', 'disabled_leaver');--> statement-breakpoint
CREATE TYPE "public"."finding_kind" AS ENUM('assurance', 'sod');--> statement-breakpoint
CREATE TYPE "public"."finding_status" AS ENUM('Open', 'Resolved', 'Mitigated', 'Compensating Control', 'Risk Accepted', 'Exception Approved');--> statement-breakpoint
CREATE TYPE "public"."identity_kind" AS ENUM('employee', 'contractor', 'non_human', 'computer');--> statement-breakpoint
CREATE TYPE "public"."import_status" AS ENUM('Running', 'Completed', 'Completed with Warnings', 'Failed');--> statement-breakpoint
CREATE TYPE "public"."mapping_direction" AS ENUM('inbound', 'outbound', 'bidirectional');--> statement-breakpoint
CREATE TYPE "public"."mapping_scope" AS ENUM('account', 'resource', 'assignment', 'org_unit', 'correlation');--> statement-breakpoint
CREATE TYPE "public"."provisioning_mode" AS ENUM('Live Target Write', 'Simulation Mode (Dry-Run)', 'Read-Only Import');--> statement-breakpoint
CREATE TYPE "public"."review_decision" AS ENUM('Pending', 'Approved', 'Revoked');--> statement-breakpoint
CREATE TYPE "public"."system_status" AS ENUM('Connected', 'Warning', 'Draft', 'Error');--> statement-breakpoint
CREATE TYPE "public"."target_entity" AS ENUM('account', 'resource', 'org_unit', 'ignore');--> statement-breakpoint
CREATE TABLE "access_reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"external_code" text NOT NULL,
	"identity_id" uuid,
	"identity_name" text NOT NULL,
	"identity_title" text DEFAULT '' NOT NULL,
	"department" text DEFAULT '' NOT NULL,
	"access_type" text DEFAULT 'AD Security Group' NOT NULL,
	"role_or_entitlement" text NOT NULL,
	"technical_id" text DEFAULT '' NOT NULL,
	"application" text NOT NULL,
	"reviewer" text NOT NULL,
	"workflow_type" text DEFAULT 'Manager Approval' NOT NULL,
	"workflow_code" text DEFAULT 'WF-REV-MGR-01' NOT NULL,
	"risk" text DEFAULT 'Low' NOT NULL,
	"usage_signal" text DEFAULT '' NOT NULL,
	"ai_recommendation" text DEFAULT 'Approve' NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"decision" "review_decision" DEFAULT 'Pending' NOT NULL,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"decision_reason" text,
	"provisioning_outcome" text,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"triggered_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"identity_id" uuid,
	"org_unit_id" uuid,
	"external_id" text NOT NULL,
	"account_name" text NOT NULL,
	"upn" text,
	"distinguished_name" text,
	"account_category" text DEFAULT 'human_user' NOT NULL,
	"status" "account_status" DEFAULT 'active' NOT NULL,
	"correlation_state" "correlation_state" DEFAULT 'orphaned' NOT NULL,
	"privileged" boolean DEFAULT false NOT NULL,
	"last_login_at" timestamp with time zone,
	"risk_score" integer DEFAULT 15 NOT NULL,
	"orphan_reason" text,
	"raw_attributes_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app_users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"email" text NOT NULL,
	"display_name" text NOT NULL,
	"password_hash" text NOT NULL,
	"role" "app_role" DEFAULT 'admin' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"last_login_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"actor" text NOT NULL,
	"actor_user_id" uuid,
	"process_tag" text NOT NULL,
	"tone" text DEFAULT 'sky' NOT NULL,
	"action" text NOT NULL,
	"target" text NOT NULL,
	"batch_code" text,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "governance_findings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"finding_kind" "finding_kind" NOT NULL,
	"external_code" text NOT NULL,
	"control_or_policy_id" text NOT NULL,
	"control_or_policy_code" text NOT NULL,
	"control_or_policy_name" text NOT NULL,
	"domain" text NOT NULL,
	"severity" text DEFAULT 'High' NOT NULL,
	"object_type" text NOT NULL,
	"object_name" text NOT NULL,
	"target_system" text,
	"department" text,
	"conflicting_access" text,
	"detail" text NOT NULL,
	"suggested_fix" text DEFAULT '' NOT NULL,
	"risk_score" integer DEFAULT 70 NOT NULL,
	"status" "finding_status" DEFAULT 'Open' NOT NULL,
	"assigned_steward" text,
	"compensating_control" text,
	"exception_expiry" text,
	"resolution_note" text,
	"metadata_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"detected_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "identities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"identity_kind" "identity_kind" DEFAULT 'employee' NOT NULL,
	"external_key" text NOT NULL,
	"employee_number" text,
	"display_name" text NOT NULL,
	"first_name" text,
	"last_name" text,
	"email" text,
	"upn" text,
	"department" text DEFAULT 'Unassigned' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"manager_name" text,
	"owner_name" text,
	"jml_status" text DEFAULT 'Active' NOT NULL,
	"risk_score" integer DEFAULT 10 NOT NULL,
	"sod_alert" boolean DEFAULT false NOT NULL,
	"attributes_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"run_code" text NOT NULL,
	"trigger_mode" text DEFAULT 'manual_delta' NOT NULL,
	"status" "import_status" DEFAULT 'Running' NOT NULL,
	"records_read" integer DEFAULT 0 NOT NULL,
	"accounts_upserted" integer DEFAULT 0 NOT NULL,
	"resources_upserted" integer DEFAULT 0 NOT NULL,
	"assignments_upserted" integer DEFAULT 0 NOT NULL,
	"org_units_upserted" integer DEFAULT 0 NOT NULL,
	"orphans_detected" integer DEFAULT 0 NOT NULL,
	"drift_detected" integer DEFAULT 0 NOT NULL,
	"warnings" integer DEFAULT 0 NOT NULL,
	"errors" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer DEFAULT 0 NOT NULL,
	"stages_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error_summary" text,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "org_units" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"external_id" text NOT NULL,
	"distinguished_name" text NOT NULL,
	"parent_dn" text,
	"name" text NOT NULL,
	"ou_short" text NOT NULL,
	"governance_state" text DEFAULT 'Discovered' NOT NULL,
	"business_owner" text,
	"technical_custodian" text,
	"object_count" integer DEFAULT 0 NOT NULL,
	"is_privileged" boolean DEFAULT false NOT NULL,
	"delegations_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resource_assignments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"resource_id" uuid NOT NULL,
	"identity_id" uuid,
	"source" text DEFAULT 'Imported (Direct)' NOT NULL,
	"reconciled_state" "assignment_state" DEFAULT 'reconciled' NOT NULL,
	"is_nested" boolean DEFAULT false NOT NULL,
	"last_seen_import_id" uuid,
	"granted_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"org_unit_id" uuid,
	"external_id" text NOT NULL,
	"name" text NOT NULL,
	"technical_id" text NOT NULL,
	"resource_type" text DEFAULT 'security_group' NOT NULL,
	"sensitivity" text DEFAULT 'Standard' NOT NULL,
	"owner_name" text,
	"member_count" integer DEFAULT 0 NOT NULL,
	"is_privileged" boolean DEFAULT false NOT NULL,
	"deletable_in_target" boolean DEFAULT true NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"raw_attributes_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tenant_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "system_mappings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"mapping_scope" "mapping_scope" NOT NULL,
	"source_attribute" text NOT NULL,
	"target_field" text NOT NULL,
	"direction" "mapping_direction" DEFAULT 'inbound' NOT NULL,
	"transform_expr" text DEFAULT 'direct' NOT NULL,
	"priority" integer DEFAULT 100 NOT NULL,
	"is_anchor" boolean DEFAULT false NOT NULL,
	"is_sensitive" boolean DEFAULT false NOT NULL,
	"required" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_object_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"priority" integer DEFAULT 100 NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"ldap_object_class" text NOT NULL,
	"predicates_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"target_entity" "target_entity" NOT NULL,
	"category_code" text NOT NULL,
	"default_sensitivity" text DEFAULT 'Standard' NOT NULL,
	"auto_create_identity" boolean DEFAULT false NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_secrets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"secret_key" text NOT NULL,
	"vault_ref" text NOT NULL,
	"ciphertext_b64" text NOT NULL,
	"iv_b64" text NOT NULL,
	"auth_tag_b64" text NOT NULL,
	"key_version" integer DEFAULT 1 NOT NULL,
	"masked_preview" text NOT NULL,
	"rotated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "systems" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"connector_type" "connector_type" NOT NULL,
	"category" text DEFAULT 'IdP' NOT NULL,
	"tier" text DEFAULT 'Tier-1' NOT NULL,
	"environment" text DEFAULT 'Production' NOT NULL,
	"status" "system_status" DEFAULT 'Draft' NOT NULL,
	"provisioning_mode" "provisioning_mode" DEFAULT 'Read-Only Import' NOT NULL,
	"authoritative_source" boolean DEFAULT false NOT NULL,
	"owner" text DEFAULT 'IAM Operations' NOT NULL,
	"config_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"sync_schedule_json" jsonb DEFAULT '{"deltaIntervalMins":15,"fullReconSchedule":"02:00 UTC Daily","orphanPolicy":"Flag for Orphan Adoption","deleteThresholdPct":10}'::jsonb NOT NULL,
	"last_test_json" jsonb,
	"last_sync_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"is_demo" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tenants_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "access_reviews" ADD CONSTRAINT "access_reviews_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_reviews" ADD CONSTRAINT "access_reviews_identity_id_identities_id_fk" FOREIGN KEY ("identity_id") REFERENCES "public"."identities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_identity_id_identities_id_fk" FOREIGN KEY ("identity_id") REFERENCES "public"."identities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_org_unit_id_org_units_id_fk" FOREIGN KEY ("org_unit_id") REFERENCES "public"."org_units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_users" ADD CONSTRAINT "app_users_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_app_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."app_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "governance_findings" ADD CONSTRAINT "governance_findings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "identities" ADD CONSTRAINT "identities_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_runs" ADD CONSTRAINT "import_runs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_runs" ADD CONSTRAINT "import_runs_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_resource_id_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."resources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_identity_id_identities_id_fk" FOREIGN KEY ("identity_id") REFERENCES "public"."identities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resource_assignments" ADD CONSTRAINT "resource_assignments_last_seen_import_id_import_runs_id_fk" FOREIGN KEY ("last_seen_import_id") REFERENCES "public"."import_runs"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resources" ADD CONSTRAINT "resources_org_unit_id_org_units_id_fk" FOREIGN KEY ("org_unit_id") REFERENCES "public"."org_units"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_app_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_mappings" ADD CONSTRAINT "system_mappings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_mappings" ADD CONSTRAINT "system_mappings_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_object_categories" ADD CONSTRAINT "system_object_categories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_object_categories" ADD CONSTRAINT "system_object_categories_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_secrets" ADD CONSTRAINT "system_secrets_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_secrets" ADD CONSTRAINT "system_secrets_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "systems" ADD CONSTRAINT "systems_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "reviews_tenant_ext_uq" ON "access_reviews" USING btree ("tenant_id","external_code");--> statement-breakpoint
CREATE INDEX "reviews_tenant_decision_risk_idx" ON "access_reviews" USING btree ("tenant_id","decision","risk");--> statement-breakpoint
CREATE INDEX "reviews_tenant_app_reviewer_idx" ON "access_reviews" USING btree ("tenant_id","application","reviewer");--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_tenant_sys_ext_uq" ON "accounts" USING btree ("tenant_id","system_id","external_id");--> statement-breakpoint
CREATE INDEX "accounts_tenant_corr_idx" ON "accounts" USING btree ("tenant_id","correlation_state");--> statement-breakpoint
CREATE INDEX "accounts_tenant_cat_idx" ON "accounts" USING btree ("tenant_id","account_category");--> statement-breakpoint
CREATE INDEX "accounts_identity_idx" ON "accounts" USING btree ("identity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "app_users_tenant_email_uq" ON "app_users" USING btree ("tenant_id","email");--> statement-breakpoint
CREATE INDEX "audit_logs_tenant_created_idx" ON "audit_logs" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "findings_tenant_ext_uq" ON "governance_findings" USING btree ("tenant_id","external_code");--> statement-breakpoint
CREATE INDEX "findings_tenant_kind_status_idx" ON "governance_findings" USING btree ("tenant_id","finding_kind","status","severity");--> statement-breakpoint
CREATE INDEX "findings_tenant_ctrl_idx" ON "governance_findings" USING btree ("tenant_id","control_or_policy_id");--> statement-breakpoint
CREATE UNIQUE INDEX "identities_tenant_extkey_uq" ON "identities" USING btree ("tenant_id","external_key");--> statement-breakpoint
CREATE INDEX "identities_tenant_kind_status_idx" ON "identities" USING btree ("tenant_id","identity_kind","jml_status");--> statement-breakpoint
CREATE INDEX "identities_tenant_email_idx" ON "identities" USING btree ("tenant_id","email");--> statement-breakpoint
CREATE INDEX "identities_tenant_empnum_idx" ON "identities" USING btree ("tenant_id","employee_number");--> statement-breakpoint
CREATE INDEX "import_runs_tenant_started_idx" ON "import_runs" USING btree ("tenant_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "org_units_tenant_sys_ext_uq" ON "org_units" USING btree ("tenant_id","system_id","external_id");--> statement-breakpoint
CREATE INDEX "org_units_tenant_dn_idx" ON "org_units" USING btree ("tenant_id","distinguished_name");--> statement-breakpoint
CREATE UNIQUE INDEX "res_assign_tenant_sys_acc_res_uq" ON "resource_assignments" USING btree ("tenant_id","system_id","account_id","resource_id");--> statement-breakpoint
CREATE INDEX "res_assign_tenant_state_idx" ON "resource_assignments" USING btree ("tenant_id","reconciled_state");--> statement-breakpoint
CREATE INDEX "res_assign_identity_idx" ON "resource_assignments" USING btree ("identity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "resources_tenant_sys_ext_uq" ON "resources" USING btree ("tenant_id","system_id","external_id");--> statement-breakpoint
CREATE INDEX "resources_tenant_type_idx" ON "resources" USING btree ("tenant_id","resource_type");--> statement-breakpoint
CREATE INDEX "resources_tenant_members_idx" ON "resources" USING btree ("tenant_id","member_count");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "sys_mappings_sys_scope_idx" ON "system_mappings" USING btree ("system_id","mapping_scope","priority");--> statement-breakpoint
CREATE INDEX "sys_obj_cat_sys_prio_idx" ON "system_object_categories" USING btree ("system_id","priority");--> statement-breakpoint
CREATE UNIQUE INDEX "system_secrets_sys_key_uq" ON "system_secrets" USING btree ("system_id","secret_key");--> statement-breakpoint
CREATE UNIQUE INDEX "systems_tenant_code_uq" ON "systems" USING btree ("tenant_id","code");--> statement-breakpoint
CREATE INDEX "systems_tenant_type_idx" ON "systems" USING btree ("tenant_id","connector_type");