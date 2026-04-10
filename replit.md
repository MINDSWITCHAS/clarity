# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **AI**: OpenAI via Replit AI Integrations (gpt-5.2)

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── content-engine/     # React + Vite frontend (Content Engine app)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   ├── db/                 # Drizzle ORM schema + DB connection
│   └── integrations-openai-ai-server/  # OpenAI integration (server)
├── scripts/                # Utility scripts (single workspace package)
├── pnpm-workspace.yaml     # pnpm workspace (artifacts/*, lib/*, scripts)
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package
```

## Content Engine App

A brand content generation tool. Lives at `/` (root preview path).

**Features:**
- Manage multiple brand projects (name, purpose, tone of voice, audience, brand guidelines, CTA style)
- Paste text/transcripts as input; voice-to-text support
- Choose language: Danish, English, or Both
- Channel-first generation: choose target channel (LinkedIn, Facebook, X, Newsletter) — channel-specific constraints + output types are auto-mapped
- Output types: LinkedIn post, X post, Instagram caption, Facebook post, Newsletter post, Presentation outline, Content Pack (Canva-first), LinkedIn Angles (3 angles)
- AI-powered content generation via OpenAI gpt-5.2
- One-click copy for each output card
- File upload support (PDF, image, text) for brand context
- Templates for quick output selection
- EN/DA UI language toggle (persisted in localStorage)
- Content history: auto-saved generations, reuse input, delete entries, hook selection persistence, "mark as published" tracking
- Multi-user: email/password auth, per-user data isolation (projects + history)

**Mobile responsiveness (`md:` breakpoint = 768px):**
- Sidebar hidden on mobile, accessible via hamburger menu (Sheet drawer from left)
- `useIsMobile()` hook at `hooks/use-mobile.tsx` (768px breakpoint)
- All dialogs (Upgrade, Help, Project) scroll vertically on mobile with stacked layouts
- History bottom panels stack vertically on mobile instead of horizontal flex
- Header shows hamburger on mobile, hides email text (avatar-only dropdown trigger)
- Generator form and results padding tightens on mobile (`px-3 sm:px-4`)

**i18n system (`src/i18n/`):**
- `translations.ts` — all UI strings in `en` and `da`
- `context.tsx` — `I18nProvider` React context (wraps the app in App.tsx)
- `use-i18n.ts` — `useI18n()` hook for consuming translations
- Locale key: `ce-ui-lang` in localStorage; default: `en`
- Add new locales by extending `translations` and adding to `Locale` type

**Output types:**
- `content_pack` — Canva-ready: Carousel (5 slides) + Post text + Short text + Visual style
- `linkedin_angles` — 3 angles: Insight-driven / Contrarian / Practical + Short Version + Presentation + Visual Brief
- All others: standard single-section results

**Authentication:**
- JWT stored in httpOnly cookie (`token`), 30-day expiry
- Auth middleware: `artifacts/api-server/src/middleware/auth.ts` (requireAuth, requireAdmin, makeToken)
- Auth routes: `POST /api/auth/signup`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- Frontend: `AuthProvider` in `src/hooks/use-auth.tsx`; login/signup page at `src/pages/auth-page.tsx`
- All data routes (projects, files, generations, content/generate) require auth and are user-scoped
- `JWT_SECRET` is stored as an env var

**Roles & Admin Dashboard:**
- User roles: `admin`, `user` (default). Columns: `users.role` (text, default `user`), `users.active` (boolean, default `true`)
- Seeded admin: `noreply@contact.mindswitch.dk` / `Pass@123` (created on server startup via `seed-admin.ts`)
- Admin API: `GET /api/admin/users` (list all users with active/lastActiveAt fields), `GET /api/admin/stats` (aggregated metrics), `PATCH /api/admin/users/:id/toggle-active` (enable/disable), `DELETE /api/admin/users/:id` (delete user + cascade data)
- Admin settings API: `GET /api/admin/settings`, `PATCH /api/admin/settings` (key/value, allowlist), public `GET /api/settings/generation-limits`
- `app_settings` table: key-value store for global settings (e.g. `generation_limits_enabled`)
- Admin routes protected by `requireAdmin` middleware (checks role in DB, returns 403 for non-admins)
- Admin users always get tier `"pro"` via `computeTier` (bypasses all trial/subscription limits); content generation also bypasses limits for admin role
- Frontend: `/admin-dashboard` — 5 clean analytics cards (icon + bold metric + short label), modern pill-style toggle switches (green ON / gray OFF with smooth animation), sortable table (email, role, tier, generations, last active, created), 50/page pagination, delete with confirmation
- `lastActiveAt` column on users table — updated on each login
- Post-login redirect: admin users go to `/admin-dashboard`, regular users go to `/app`
- Disabled users (`active=false`) cannot log in (403 with ACCOUNT_DISABLED code)
- Admin link visible in header dropdown only for users with `role === 'admin'`

**Trial / Billing tiers:**
- `trial` — 0-4 full generations (full access, copy, export)
- `limited` — 5-9 generations (generate only; content blurred, copy/export disabled)
- `locked` — 10+ generations (completely blocked; upgrade required)
- `promo` — promo code applied with `promoUnlocked=true` (full access forever)
- `pro` — `subscriptionStatus=pro_active` (full access, Stripe-ready)

**Promo codes** (seeded): `TEST100` (100%), `TEST50` (50%), `BETA` (100%), `EARLY50` (50%), `TEST95` (95%)

**Brand Rules (STRICT):**
- Colors: `#059669` (green), `#0f0f0f` (near-black), `#ffffff` (white) ONLY
- Typography: Helvetica Neue, light weight, ALL CAPS
- Style: minimal, structured, premium
- No gradients, shadows, glow, or effects
- No reinterpretation of logo or identity
- Clean, geometric layouts
- Prefer less over more — if unsure, choose simplest solution

**Design Token System** (`src/index.css`):
| Token | Value | Usage |
|-------|-------|-------|
| `--primary` / `--brand` | `#2563EB` (blue) | CTAs, active states, links, focus rings |
| `--upgrade` | `#F59E0B` (amber) | Paywall/conversion moments ONLY (upgrade buttons, plan selection, trial banners) |
| `--highlight` | `#6366F1` (indigo) | Badges, secondary chips |
| `--success` | `#10B981` (green) | Pro/promo tier badges, success states |
| `--destructive` | `#EF4444` (red) | Locked tier, errors |
| `--background` | `#FAFAFA` | Page background |
| `--card` | `#FFFFFF` | Card/surface background |
| `--border` | `#E5E7EB` | All borders |
| `--muted-foreground` | `#6B7280` | Secondary text |

CSS classes: `bg-brand`, `bg-primary`, `bg-upgrade`, `bg-upgrade-muted`, `bg-highlight`, `bg-success`, `text-upgrade`, `text-brand`, `border-upgrade-border`, `border-brand-border`, etc.

**Key UI components:**
- `src/components/billing-panel.tsx` — slide-in plan panel (promo input + upgrade CTA)
- `src/components/upgrade-dialog.tsx` — modal (monthly/annual toggle, promo input, discount math)
- `src/components/onboarding-modal.tsx` — first-visit tutorial modal (localStorage: `ce-onboarding-done`)
- `src/components/promo-code-input.tsx` — reusable promo code input/apply widget
- `src/components/sidebar.tsx` — colored plan badge + BillingPanel integration
- `src/components/result-card.tsx` — `RestrictedCtx.Provider` wrapper per-card for blur/lock overlays

**Key files:**
- Frontend: `artifacts/content-engine/src/` — App.tsx, pages/{home,auth-page}.tsx, hooks/{use-auth,auth-context}.tsx, components/{sidebar,generator-form,result-card,project-dialog,history-panel,billing-panel,upgrade-dialog,onboarding-modal,promo-code-input}.tsx, i18n/{translations,context,use-i18n}.ts
- API routes: `artifacts/api-server/src/routes/{auth,projects,generations,content,files,promo,billing}.ts`
- Auth middleware: `artifacts/api-server/src/middleware/auth.ts`
- DB schema: `lib/db/src/schema/{users,projects,generations,promo-codes}.ts`
- OpenAPI spec: `lib/api-spec/openapi.yaml`

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references.

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes in `src/routes/`. All data routes are auth-protected (`requireAuth` middleware).

- `/api/auth/*` — signup, login, logout, me (public)
- `/api/projects` — CRUD for brand projects (user-scoped)
- `/api/projects/:id/files` — file upload/delete (user-scoped via project)
- `/api/content/generate` — Generate content using OpenAI (user-scoped)
- `/api/generations` — Save/list/delete/update content history (user-scoped)
- `PATCH /api/generations/:id` — Update evaluation fields: postType, performanceSignal, selectedHook, selectedHookType, publishedAt

### `artifacts/content-engine` (`@workspace/content-engine`)

React + Vite frontend served at `/`.

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL.

- Tables: `users`, `projects`, `project_files`, `generations`, `app_settings`, `promo_codes`, `password_reset_tokens`, `feature_priorities`
- `projects.user_id` and `generations.user_id` are nullable (legacy rows) but always set for new data
- `generations` evaluation columns: `selected_hook` (text), `selected_hook_type` (text), `published_at` (timestamptz) — all nullable
- Push: `pnpm --filter @workspace/db run push`

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI 3.1 spec. Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/integrations-openai-ai-server` (`@workspace/integrations-openai-ai-server`)

OpenAI integration via Replit AI Integrations proxy. Uses env vars `AI_INTEGRATIONS_OPENAI_BASE_URL` and `AI_INTEGRATIONS_OPENAI_API_KEY`.
