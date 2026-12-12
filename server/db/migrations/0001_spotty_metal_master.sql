CREATE TYPE "public"."provisioning_operation" AS ENUM('Create Account', 'Update Account', 'Disable Account', 'Enable Account', 'Delete Account', 'Grant Entitlement', 'Revoke Entitlement');--> statement-breakpoint
CREATE TYPE "public"."provisioning_status" AS ENUM('Simulation Mode', 'Queued', 'In Progress', 'Completed', 'Failed', 'Discarded');--> statement-breakpoint
CREATE TABLE "provisioning_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"system_id" uuid NOT NULL,
	"job_code" text NOT NULL,
	"identity_id" uuid,
	"account_id" uuid,
	"resource_id" uuid,
	"identity_name" text NOT NULL,
	"identity_email" text DEFAULT '' NOT NULL,
	"target_object_name" text NOT NULL,
	"operation" "provisioning_operation" NOT NULL,
	"status" "provisioning_status" DEFAULT 'Simulation Mode' NOT NULL,
	"execution_mode" text DEFAULT 'dry_run' NOT NULL,
	"triggered_by" text DEFAULT 'Manual Action' NOT NULL,
	"request_method" text DEFAULT 'POST' NOT NULL,
	"request_url" text DEFAULT '' NOT NULL,
	"request_payload_json" jsonb,
	"response_status" integer,
	"response_body_json" jsonb,
	"mappings_json" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"attempt_count" integer DEFAULT 0 NOT NULL,
	"duration_ms" integer,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"executed_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "provisioning_jobs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "access_reviews" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "accounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "app_users" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "governance_findings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "identities" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "import_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "org_units" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "resource_assignments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "resources" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "sessions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "system_mappings" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "system_object_categories" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "system_secrets" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "systems" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "tenants" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "provisioning_jobs" ADD CONSTRAINT "provisioning_jobs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_jobs" ADD CONSTRAINT "provisioning_jobs_system_id_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."systems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_jobs" ADD CONSTRAINT "provisioning_jobs_identity_id_identities_id_fk" FOREIGN KEY ("identity_id") REFERENCES "public"."identities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_jobs" ADD CONSTRAINT "provisioning_jobs_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "provisioning_jobs" ADD CONSTRAINT "provisioning_jobs_resource_id_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."resources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "prov_jobs_tenant_code_uq" ON "provisioning_jobs" USING btree ("tenant_id","job_code");--> statement-breakpoint
CREATE INDEX "prov_jobs_tenant_status_created_idx" ON "provisioning_jobs" USING btree ("tenant_id","status","created_at");--> statement-breakpoint
CREATE INDEX "prov_jobs_system_status_idx" ON "provisioning_jobs" USING btree ("system_id","status");