# IDENTRA Database Schema Documentation

IDENTRA uses **standard PostgreSQL** via **Drizzle ORM** (`server/db/schema.ts`). It runs identically on **Supabase PostgreSQL** (via Vercel Serverless Functions) today and can be migrated to **local on-premises PostgreSQL** later by updating `DATABASE_URL` and running `pnpm db:migrate`.

---

## Design Principles

1. **Simple, Normalized Core (17 tables)** — Zero polymorphic join hacks; every foreign key is enforced by PostgreSQL, and all tables enable Row Level Security (`ENABLE ROW LEVEL SECURITY`) with `anon`/`authenticated` PostgREST access revoked on Supabase.
2. **Strict Multi-Tenant Isolation** — Every domain table carries a `tenant_id` foreign key and composite indexes starting with `tenant_id`.
3. **Vault Isolation** — Connector credentials live exclusively in `system_secrets` encrypted with **AES-256-GCM** + per-row IV + AAD (`tenantId:systemId:secretKey`). Standard `GET /api/systems` queries never read ciphertexts.
4. **Enterprise Scale Ready** — Composite indexes support fast paginated filtering across 10,000–100,000+ accounts, resources, assignments, reviews, and governance findings, and AD imports use batched `INSERT ... ON CONFLICT DO UPDATE` upserts.

---

## Entity-Relationship Overview

```mermaid
erDiagram
  tenants ||--o{ app_users : owns
  tenants ||--o{ systems : owns
  tenants ||--o{ identities : owns
  tenants ||--o{ audit_logs : records
  app_users ||--o{ sessions : creates

  systems ||--o{ system_secrets : encrypts
  systems ||--o{ system_object_categories : categorizes
  systems ||--o{ system_mappings : maps
  systems ||--o{ org_units : contains
  systems ||--o{ accounts : discovers
  systems ||--o{ resources : discovers
  systems ||--o{ resource_assignments : tracks
  systems ||--o{ import_runs : runs
  systems ||--o{ provisioning_jobs : executes

  identities ||--o{ accounts : correlates
  identities ||--o{ resource_assignments : effective_access
  accounts ||--o{ resource_assignments : holds
  resources ||--o{ resource_assignments : granted_by
```

---

## Table Reference

### 1. Auth & Tenancy
- **`tenants`** (`id`, `slug`, `name`, `is_demo`, `created_at`): Separates the interactive `demo-sandbox` tenant from live production customer workspaces.
- **`app_users`** (`id`, `tenant_id`, `email`, `display_name`, `password_hash`, `role`, `active`, `last_login_at`): RBAC roles (`admin`, `reviewer`, `auditor`, `demo_readonly`) with `scrypt` salted password hashes.
- **`sessions`** (`id`, `user_id`, `tenant_id`, `token_hash`, `expires_at`): Stores SHA-256 HMAC hashes of HttpOnly session cookies.

### 2. Integrations, Encrypted Vault & AD Onboarding Rules
- **`systems`** (`id`, `tenant_id`, `code`, `name`, `connector_type`, `category`, `tier`, `environment`, `status`, `provisioning_mode`, `authoritative_source`, `owner`, `config_json`, `sync_schedule_json`, `last_test_json`, `last_sync_at`): Stores all onboarded target systems (Active Directory, Entra ID, PowerShell, SCIM, REST, Exchange). Non-secret settings only.
- **`system_secrets`** (`id`, `tenant_id`, `system_id`, `secret_key`, `vault_ref`, `ciphertext_b64`, `iv_b64`, `auth_tag_b64`, `key_version`, `masked_preview`, `rotated_at`): AES-256-GCM encrypted connection strings, bind passwords, client secrets, and HMAC collector keys.
- **`system_object_categories`** (`id`, `tenant_id`, `system_id`, `priority`, `name`, `ldap_object_class`, `predicates_json`, `target_entity`, `category_code`, `default_sensitivity`, `auto_create_identity`, `enabled`): Priority-ordered categorization rules that classify raw AD objects into `human_user`, `privileged_admin`, `service_account`, `gmsa`, `break_glass`, `computer`, `security_group`, `distribution_group`, `ou`, or `ignore`.
- **`system_mappings`** (`id`, `tenant_id`, `system_id`, `mapping_scope`, `source_attribute`, `target_field`, `direction`, `transform_expr`, `priority`, `is_anchor`, `is_sensitive`, `required`): Attribute mapping & correlation rules across 5 scopes (`account`, `resource`, `assignment`, `org_unit`, `correlation`).

### 3. Core Identity, Directory & Access Graph
- **`identities`** (`id`, `tenant_id`, `identity_kind`, `external_key`, `employee_number`, `display_name`, `first_name`, `last_name`, `email`, `upn`, `department`, `title`, `location`, `manager_name`, `owner_name`, `jml_status`, `risk_score`, `sod_alert`, `attributes_json`): Unified master table for Employees, Contractors, Non-Human IDs, and Computer Identities.
- **`org_units`** (`id`, `tenant_id`, `system_id`, `external_id`, `distinguished_name`, `parent_dn`, `name`, `ou_short`, `governance_state`, `business_owner`, `technical_custodian`, `object_count`, `is_privileged`, `delegations_json`): Active Directory OU hierarchy discovered during AD imports.
- **`accounts`** (`id`, `tenant_id`, `system_id`, `identity_id`, `org_unit_id`, `external_id`, `account_name`, `upn`, `distinguished_name`, `account_category`, `status`, `correlation_state`, `privileged`, `last_login_at`, `risk_score`, `orphan_reason`, `raw_attributes_json`): Target accounts anchored on `objectGUID` (`external_id`). Nullable `identity_id` explicitly tracks uncorrelated/orphaned accounts.
- **`resources`** (`id`, `tenant_id`, `system_id`, `org_unit_id`, `external_id`, `name`, `technical_id`, `resource_type`, `sensitivity`, `owner_name`, `member_count`, `is_privileged`, `deletable_in_target`, `description`, `raw_attributes_json`): Entitlements, AD security/distribution groups, licenses, and roles. `member_count = 0` drives Empty Target Entitlements (`GA-CTRL-07`).
- **`resource_assignments`** (`id`, `tenant_id`, `system_id`, `account_id`, `resource_id`, `identity_id`, `source`, `reconciled_state`, `is_nested`, `last_seen_import_id`, `granted_at`): Desired-vs-Actual assignment graph (`reconciled` vs. `drift` vs. `revoked`). Unique index on `(tenant_id, system_id, account_id, resource_id)` powers fast batch upserts.
- **`import_runs`** (`id`, `tenant_id`, `system_id`, `run_code`, `trigger_mode`, `status`, `records_read`, `accounts_upserted`, `resources_upserted`, `assignments_upserted`, `org_units_upserted`, `orphans_detected`, `drift_detected`, `duration_ms`, `stages_json`, `error_summary`): Persisted run telemetry for every LDAPS, Push-Ingest, or LDIF import.

### 4. Governance & Audit
- **`access_reviews`**: Indexed certification cases supporting server-side paging & single-transaction bulk decisions.
- **`governance_findings`**: Unified table for Governance Assurance (`finding_kind = 'assurance'`) and SoD/Policy (`finding_kind = 'sod'`) findings, supporting bulk remediation, compensating controls, stewards, and expiring exceptions.
- **`audit_logs`**: Append-only immutable audit trail linked to batch codes and actor user IDs.

### 5. Outbound Provisioning Queue
- **`provisioning_jobs`** (`id`, `tenant_id`, `system_id`, `job_code`, `identity_id`, `account_id`, `resource_id`, `identity_name`, `identity_email`, `target_object_name`, `operation`, `status`, `execution_mode`, `triggered_by`, `request_method`, `request_url`, `request_payload_json`, `response_status`, `response_body_json`, `mappings_json`, `attempt_count`, `duration_ms`, `error_message`, `created_at`, `executed_at`): Persists both **Simulation Mode (Dry-Run)** previews and **Live Target Write** executions for Microsoft Entra ID / Graph, SCIM 2.0, and Custom REST API connectors. Raw auth headers/tokens are never persisted.

---

## Commands (Supabase Today & On-Prem PostgreSQL Later)

```bash
# 1. Generate SQL migrations from server/db/schema.ts
pnpm db:generate

# 2. Apply schema directly to Supabase or local PostgreSQL
pnpm db:push        # or: pnpm db:migrate

# 3. Seed the Demo Sandbox tenant, bootstrap Admin user & Core Spine records
pnpm db:seed
```

To migrate later from **Supabase** to **local on-premises PostgreSQL**:
1. Point `DATABASE_URL` to your on-prem PostgreSQL instance (e.g. `postgresql://identra:...@pg-prod.corp.local:5432/identra`).
2. Run `pnpm db:migrate` (or restore a `pg_dump` snapshot from Supabase).
3. Keep the same `IDENTRA_VAULT_MASTER_KEY` so all encrypted connector secrets decrypt seamlessly on-prem.
