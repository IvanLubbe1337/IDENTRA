# AGENTS.md — IDENTRA (IGA Suite)

Guidance for coding agents working in this repository (`identra-landing`).

## Overview

IDENTRA is a single-page React + Vite frontend showcasing an Identity Governance & Administration (IGA) suite built around the **Identity Process++** framework. It has two top-level modes:

1. **Marketing & Interactive Landing Page** — 5 sections with interactive React Three Fiber 3D canvases (`EcosystemCanvas3D`, `ProcessWheelCanvas3D`), an embedded live Operations Console preview, declarative workflow simulator, rollout roadmap, and an Early Access modal.
2. **Interactive Live POC Console (`#demo`)** — A full enterprise IGA console with 27 sidebar modules across 7 navigation groups (Overview, Identities, Lifecycle, Access, Governance, Operations, Configuration), 1-click POC scenario runners, global search, Active Directory Onboarding Studio, and live audit logging.

The console supports two seamlessly switched data modes:
- **PostgreSQL Live Mode** (Supabase on Vercel or local on-prem Postgres via `DATABASE_URL`) — Core Spine entities (systems, encrypted connector secrets, AD object categories & mappings, identities, OUs, accounts, resources, resource assignments, import runs, access reviews, governance/SoD findings, and audit logs) hydrate from `/api/bootstrap` and write back to PostgreSQL via `/api/*`.
- **Local POC Fallback Mode** — When `DATABASE_URL` is not configured, the console falls back cleanly to in-memory seed datasets so the demo remains interactive out of the box.

## Tech Stack

- **Framework & Build:** React 19.3, TypeScript 5.8 (`ES2022`), Vite 6.2 (`@vitejs/plugin-react`), pnpm (`pnpm-lock.yaml`)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`, configured via `@theme` in `src/index.css`), `clsx` + `tailwind-merge` via `cn()`
- **State:** Zustand 5 (`src/store/useSceneStore.ts`, `src/store/useDemoStore.ts`)
- **3D & Motion:** Three.js 0.175, `@react-three/fiber` 9, `@react-three/drei` 10, `framer-motion` 12, `lenis` 1.2 (smooth scrolling on landing page only)
- **UI & Icons:** Radix UI (`dialog`, `tabs`, `switch`, `tooltip`) re-exported from `src/components/ui/Primitives.tsx`, `lucide-react`
- **Backend & Database:** PostgreSQL (Supabase or local on-prem) via `pg` + Drizzle ORM (`server/db/schema.ts`), Vercel Serverless catch-all API (`api/[...route].ts`), `zod` request validation, `ldapts` (LDAPS), AES-256-GCM secrets vault + `scrypt` HttpOnly cookie sessions (`server/security/`), `vitest` for server unit tests.
- **External Assets:** Google Fonts (`Inter`, `Plus Jakarta Sans`, `JetBrains Mono`) loaded in `index.html`. Frontend communicates only with same-origin `/api/*` endpoints (`src/lib/apiClient.ts`).

## Commands

This repository uses `pnpm` (`pnpm-lock.yaml`). Run commands from the project root:

```bash
pnpm install        # Install dependencies
pnpm dev            # Start Vite dev server (proxies /api -> 127.0.0.1:3001)
pnpm dev:api        # Start local API server (tsx server/localApiServer.ts)
pnpm test           # Run Vitest unit tests (vault, AD parser/categorizer/mapper)
pnpm typecheck      # Run TypeScript type-checking across src/, server/, api/
pnpm build          # Type-check and build production bundle (tsc --noEmit && vite build)
pnpm preview        # Preview production build locally
pnpm db:generate    # Generate Drizzle SQL migrations into server/db/migrations/
pnpm db:push        # Push schema directly to PostgreSQL (DATABASE_URL)
pnpm db:migrate     # Apply SQL migrations to PostgreSQL
pnpm db:seed        # Seed demo-sandbox + production-corp tenants and AD sample import
```

- Always run `pnpm typecheck` (or `pnpm build`) after edits. `tsconfig.json` enforces `strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`, and `noFallthroughCasesInSwitch: true`.
- `vite.config.ts` splits vendor bundles via `manualChunks` (`three-core`, `r3f-stack`, `motion-ui`).

## Folder Structure

```text
.
├── index.html                        # Entry HTML, metadata, Google Fonts
├── package.json                      # Dependencies & scripts
├── pnpm-lock.yaml                    # Package lockfile
├── tsconfig.json                     # Strict TS config & @/* path alias (covers src, server, api)
├── vite.config.ts                    # Vite plugins, @ alias, manualChunks, /api dev proxy
├── vercel.json                       # Vercel rewrite (/api/* -> api/[...route].ts)
├── drizzle.config.ts                 # Drizzle Kit PostgreSQL migration config
├── docker-compose.yml                # Optional local on-prem PostgreSQL 16 container
├── .env.example                      # DATABASE_URL, IDENTRA_MASTER_KEY, ADMIN bootstrap env vars
├── docs/
│   └── DATABASE_SCHEMA.md            # Documented 17-table RLS-enabled PostgreSQL schema & security/perf notes
├── api/
│   └── [...route].ts                 # Single Vercel serverless catch-all entrypoint
├── server/
│   ├── http.ts                       # Node/Vercel request/response & security header helpers
│   ├── loadEnv.ts                    # Shared .env.local/.env loader for local API, seed & Drizzle CLI
│   ├── localApiServer.ts             # Local dev HTTP server on :3001
│   ├── db/                           # Drizzle schema (17 RLS tables), pg.Pool client, seed, migrations/
│   ├── security/                     # AES-256-GCM vault, HMAC signing, scrypt auth, RBAC, rate limiter
│   ├── ad/                           # RFC 4515 escape, LDIF/JSON parser, categorizer, mapper, LDAPS, import pipeline, PS1 generator
│   ├── connectors/                   # SSRF-safe HTTP client, OAuth2/Bearer/API-Key/Basic auth, paginator, JSONPath, Entra/SCIM/REST presets, import & provisioning engines
│   ├── routes/                       # Router, auth/systems/AD routes, API connector & provisioning routes, governance/reviews routes
│   └── __tests__/                    # Vitest tests for vault, AD engine & REST/SCIM/Entra connectors
└── src/
    ├── main.tsx                      # React root mount (StrictMode)
    ├── App.tsx                       # Top-level landing vs #demo switcher + Lenis scroll
    ├── index.css                     # Tailwind v4 @import, @theme tokens, utility classes/animations
    ├── lib/
    │   ├── cn.ts                     # clsx + tailwind-merge helper
    │   ├── apiClient.ts              # Typed same-origin /api/* client
    │   └── dbHydrator.ts             # Maps /api/bootstrap PostgreSQL payload into useDemoStore
    ├── components/
    │   ├── ui/Primitives.tsx         # Radix re-exports (Dialog, Tabs, Switch, Tooltip), IdentraMark, SectionEyebrow
    │   ├── ui/BulkTablePrimitives.tsx# Reusable bulk selection, paging, and enterprise triage toolbar
    │   ├── AuthTenantBar.tsx         # Live DB status indicator & Admin Sign-In dialog
    │   ├── Navbar.tsx                # Sticky top nav with section smooth-scroll, Live Demo & Early Access triggers
    │   ├── HeroSection.tsx           # Hero editorial + synced 3D ecosystem clarity card
    │   ├── OperationsShowcaseSection.tsx  # Interactive white-mode Operations Console preview
    │   ├── ProcessPillarsSection.tsx # 6 Identity Process++ domains (3D wheel + Radix Tabs)
    │   ├── PolicySimulatorSection.tsx# Declarative rule viewer & animated execution trace
    │   ├── MaturityAndFooterSection.tsx   # 5-phase rollout roadmap, CTA banner, footer
    │   └── EarlyAccessModal.tsx      # Radix Dialog early-access preview form (client-side only)
    ├── scene/
    │   ├── EcosystemCanvas3D.tsx     # R3F 3D dotted-ring ecosystem hub + clickable satellites
    │   └── ProcessWheelCanvas3D.tsx  # R3F 3D 6-station Process++ wheel synced with activePillarId
    ├── store/
    │   ├── useSceneStore.ts          # Landing page state, active page ('landing'|'demo'), 3D selections & pulses
    │   └── useDemoStore.ts           # Full POC console state (~7.5k lines): entities, workflows, actions, audit log
    ├── data/
    │   ├── identityProcessData.ts    # Landing ecosystem nodes, 6 pillars, attention items, workflow sims, phases
    │   ├── demoSampleData.ts         # Core demo types, seed datasets, birthright/license/email HTML helpers (~9.5k lines)
    │   ├── lifecycleCenterData.ts    # JML policies, mover/leaver scenarios, event rules, dynamic rule evaluator
    │   ├── connectorCatalogData.ts   # Connector catalog, secret masking/redaction helpers, PowerShell POC scripts
    │   ├── computerManagementData.ts # Computer/endpoint identities, local admins, NHI/computer marketplace items
    │   └── referenceObjectsData.ts   # Drill-down reference objects (Company, Department, OU, Cost Center, etc.)
    └── demo/
        ├── DemoLayout.tsx            # App shell: 27-item sidebar, breadcrumbs, global search, scenario strip, toasts
        └── views/                    # 34 view/tab/drawer modules rendered by DemoLayout and its sub-tabs
```

## Routing & State Architecture

- **No router library:** Navigation is state- and hash-driven:
  - **Top-level page:** `useSceneStore.currentPage` (`'landing' | 'demo'`), synced with `window.location.hash === '#demo'` via `popstate`/`hashchange` listeners in `src/App.tsx` and `window.history.pushState` in `useSceneStore.setCurrentPage`.
  - **Demo sections:** `useDemoStore.activeSection` (`DemoSectionId`, 27 values) switches the rendered view inside `src/demo/DemoLayout.tsx`.
  - **Deep tabs:** Cross-view tab jumps use store helpers like `openOnboardingTab(...)`, `openReportingTab(...)`, and `openOrphanAdoptionForAccount(...)`. Local sub-tabs inside views use component `useState` + Radix `Tabs`.
- **Cross-store sync:** Mutations in `useDemoStore` (e.g., joiner/mover/leaver actions, review decisions, `resetAllDemoData`) call `useSceneStore.getState()` so landing-page counters and attention items stay consistent with demo actions.
- **Toast & audit pattern:** Most `useDemoStore` actions update domain collections, prepend a timestamped `DemoAuditEntry` to `auditLog`, and set `toastMessage` (auto-dismissed after 4.5s in `DemoLayout.tsx`).

## Coding Conventions

- **Imports:** Always use the `@/` path alias for internal imports (mapped to `./src/*`). Use `import type` / inline `type` imports for TypeScript types.
- **Exports:** Use named function exports for components, views, stores, and helpers (`export function FooView()`). Only `src/App.tsx` uses a default export.
- **Zustand usage:** Select individual state slices/actions per hook call (`useDemoStore((s) => s.people)`) to minimize unnecessary re-renders.
- **Styling & Theme:**
  - Light "white studio" palette anchored in `src/index.css` (`#FFFFFF` canvas, `#F8FAFC` surfaces, `#0F172A` ink, `#0EA5E9` / `#0284C7` sky-blue accents, `#10B981` emerald, `#F59E0B` amber, `#EF4444` coral/rose).
  - Font utilities: `font-display` / `font-heading` (`Plus Jakarta Sans`), default sans (`Inter`), `font-mono` (`JetBrains Mono`) for codes, badges, timestamps, and technical identifiers.
  - Reuse `.studio-card`, `.studio-card-elevated`, `.dot-grid-bg`, and `cn(...)` from `@/lib/cn`.
  - Use Radix UI wrappers from `@/components/ui/Primitives` (`Dialog`, `Tabs`, `Switch`, `Tooltip`) rather than importing `@radix-ui/*` directly in views.
- **3D Canvases:** Keep R3F scenes wrapped in a React error boundary and `<Suspense fallback={null}>`; reuse `THREE.Object3D` / `THREE.Color` instances outside `useFrame` to avoid per-frame allocations.
- **Large files:** `src/store/useDemoStore.ts` and `src/data/demoSampleData.ts` are very large monolithic files—prefer targeted searches/line-range reads before editing, and split new domain datasets or sub-tabs into dedicated files under `src/data/` or `src/demo/views/` (following the pattern of `computerManagementData.ts`, `Configuration*Tab.tsx`, etc.).
- **Legacy note:** `LifecycleView` in `src/demo/views/AutomationViews.tsx` is unused; `DemoLayout` renders `LifecycleManagementCenterView` for the `'lifecycle'` section.
