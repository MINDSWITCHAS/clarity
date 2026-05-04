# Clarity — Platform Migration Audit

**Last updated:** May 2026
**Verdict:** Migration-ready with ~half a day of focused work. No blockers, but ~6 specific changes required.

---

## 1. What Clarity is

Clarity is a Danish-first brand-content SaaS. Users describe their brand, audience and tone — then generate polished social-media content (LinkedIn, X, Facebook, slides) in Danish or English using AI. The product includes voice dictation, file-based drafting, content adjustment ("danishify", length tuning), generation history, promo codes, Stripe billing (monthly/annual), admin dashboards, and a PWA mobile install flow.

---

## 2. Architecture snapshot

| Component | What | Where |
|---|---|---|
| **API server** | Express 5, ES modules, listens on `process.env.PORT` | `artifacts/api-server` |
| **Web SPA** | Vite + React + Tailwind, builds to `dist/public/` | `artifacts/content-engine` |
| **Mockup sandbox** | Vite dev-only design playground | `artifacts/mockup-sandbox` (not deployed) |
| **Database** | PostgreSQL 16 (`pg` driver + Drizzle ORM, single `Pool` on `DATABASE_URL`) | `lib/db/src/index.ts` |
| **Package manager** | pnpm workspace with catalog | `pnpm-workspace.yaml` |
| **API build** | esbuild bundle → single `dist/index.cjs` (CJS, minified) | `artifacts/api-server/build.ts` |
| **Frontend build** | `vite build` (requires `PORT` + `BASE_PATH` env vars at build time) | `artifacts/content-engine/vite.config.ts` |
| **Health endpoint** | `GET /api/healthz` → `{ status: "ok" }` | `artifacts/api-server/src/routes/health.ts` |
| **Auth** | JWT in httpOnly cookie, `sameSite: "lax"`, 30 days, no `secure` flag yet | `artifacts/api-server/src/routes/auth.ts` |
| **CORS** | `origin: true` (reflects request origin) + `credentials: true` | `artifacts/api-server/src/app.ts` |
| **Uploads** | `multer.memoryStorage()` (no disk writes) — files stay in RAM | `routes/transcribe.ts`, `routes/files.ts` |
| **Email** | Resend SDK, sends from `EMAIL_FROM` env | `artifacts/api-server/src/lib/email.ts` |
| **Payments** | Stripe — webhook at `/api/stripe/webhook` (raw body) | `routes/stripe-webhook.ts` |
| **AI** | OpenAI (GPT-4o for content, Whisper for transcription) via Replit AI proxy | `lib/integrations-openai-ai-server` |
| **Today's hosting** | Single Replit autoscale deployment at `content-clarity.replit.app` | `.replit` |

---

## 3. Complete feature set

### 3.1 Public pages

| Route | Page | What it does |
|---|---|---|
| `/` , `/home` | Dashboard (landing) | Marketing page with CTA to sign up or go to `/app` |
| `/auth` | Auth page | Login, signup, forgot password, reset password, email verification, promo-code activation after verification |

### 3.2 Main app (`/app` — authenticated)

| Feature | Description | Key backend endpoints |
|---|---|---|
| **Project / brand setup** | Create and manage brand profiles (name, purpose, tone, audience, brand guidelines, CTA style, markets, competitors, inspirations, posting cadence, industry). AI-guided setup: describe your brand in plain text and get all fields pre-filled via AI suggestion. | `GET/POST/PATCH/DELETE /api/projects`, `POST /api/projects/suggest` |
| **Content generation** | Enter text/idea, select language (DA/EN), choose platform (LinkedIn, X, Facebook, slides, content pack), pick template (single post, 3 angles, content pack, quick post), set closing style, adjust length — then generate polished content with AI. | `POST /api/content/generate` |
| **Voice dictation** | Record voice on any text field. Desktop/iOS use Web Speech API; Android uses MediaRecorder + Whisper backend transcription. Auto-detects language, supports cross-language translation. | `POST /api/transcribe` |
| **File upload & drafting** | Upload PDF, image, or text file → extract text → use as-is or rewrite with AI. Supports redrafting on language switch. | `POST /api/extract-text`, `POST /api/projects/:id/files`, `POST /api/projects/:id/files/redraft` |
| **Topic suggestions** | AI suggests content topics based on brand profile. | `POST /api/content/suggest-topics` |
| **Content adjustment** | After generation: adjust length (shorter/longer), "danishify" text to improve Danish tone, undo changes. | `POST /api/content/adjust`, `POST /api/content/danishify` |
| **Generation history** | View, reuse, rate, and delete past generations. Grouped by date. Performance tagging (post type, performance signal). | `GET/POST/PATCH/DELETE /api/generations` |
| **Export** | Copy or export generated content. Gated in limited/trial mode. | Client-side (`export-content.ts`) |
| **Brand identity generation** | AI generates brand identity fields from description or industry prefill. | `POST /api/brand-identity/generate`, `POST /api/brand-identity/industry-prefill` |
| **Translation** | Translate input text between DA/EN when language mismatch detected. | `POST /api/translate` |
| **Onboarding** | First-use modal guiding new users through the editor. | Client-side (`onboarding-modal.tsx`) |
| **Mobile install (PWA)** | Add-to-home-screen guidance for iPhone, Android, Desktop. Per-device titles, bilingual DA+EN phone menu labels. No service worker — manifest-only PWA. | Client-side (`mobile-install-card.tsx`, `use-pwa-install.ts`) |

### 3.3 Billing & subscription

| Feature | Description | Key backend endpoints |
|---|---|---|
| **Stripe checkout** | Monthly and annual plans. Checkout session creation with success/cancel URLs. | `POST /api/billing/checkout`, `POST /api/billing/verify-session` |
| **Billing portal** | Stripe customer portal for managing subscription. | `POST /api/billing/portal` |
| **Billing status** | Check current subscription status and tier. | `GET /api/billing/status` |
| **Promo codes** | Apply promo codes for discounts or full unlock. | `POST /api/promo/apply`, `GET /api/promo/status` |
| **Stripe webhooks** | Handle subscription lifecycle events (created, updated, deleted). | `POST /api/stripe/webhook` |
| **Tier system** | `pro` (active subscription or admin), `promo` (promo unlocked), `trial` (< 5 generations), `limited` (5–10 generations), `locked` (10+ generations). | Computed in auth route |

### 3.4 User account

| Feature | Description | Key backend endpoints |
|---|---|---|
| **Change email** | Update account email. | `PUT /api/account/email` |
| **Change password** | Change password (requires current password). | `POST /api/auth/change-password` |
| **Delete data** | Delete all user-generated content. | `DELETE /api/account/data` |
| **Delete account** | Permanently delete the account. | `DELETE /api/account` |

### 3.5 Feature priorities / feedback

| Feature | Description | Key backend endpoints |
|---|---|---|
| **Feature voting** | Users rank feature priorities and submit custom suggestions per channel. | `POST /api/feature-priorities`, `GET /api/feature-priorities/mine`, `GET /api/feature-priorities/summary` |

### 3.6 Admin (`/admin-dashboard`, `/admin/feedback` — admin role only)

| Feature | Description | Key backend endpoints |
|---|---|---|
| **Admin dashboard** | User stats, generation stats, subscription counts. | `GET /api/admin/stats` |
| **User management** | List, filter, sort users. Toggle active. Delete users. | `GET /api/admin/users`, `PATCH /api/admin/users/:id/toggle-active`, `DELETE /api/admin/users/:id` |
| **App settings** | Toggle generation limits, set max recording duration. | `GET/PATCH /api/admin/settings` |
| **Promo code management** | Create and delete promo codes. | `GET/POST/DELETE /api/admin/promo-codes` |
| **Feedback review** | Paginated feedback table with channel/status filters. Update status. | `GET /api/admin/feedback`, `PATCH /api/admin/feedback/:id` |
| **Feedback analytics** | Date-range and channel charts (bar + doughnut via Recharts). | Client-side (`admin-feedback-analytics.tsx`) |
| **Set Pro manually** | Admin can grant Pro status to any user. | `POST /api/billing/admin/set-pro` |

### 3.7 i18n

Full Danish + English translations across all UI. Language toggle in header. Danish is default. All form labels, error messages, onboarding, install guidance, email templates are bilingual.

---

## 4. Database schema (9 tables)

| Table | Purpose | Key columns |
|---|---|---|
| `users` | User accounts | `id`, `email`, `password_hash`, `role`, `active`, `email_verified`, `subscription_status`, `stripe_customer_id`, `promo_unlocked`, `bonus_generations`, `last_active_at` |
| `projects` | Brand profiles | `id`, `user_id`, `name`, `purpose`, `tone_of_voice`, `audience`, `brand_guidelines`, `cta_style`, `markets`, `industry`, `tone_override` (jsonb), `calendar_override` (jsonb) |
| `project_files` | Uploaded reference files | `id`, `project_id` (FK cascade), `filename`, `mime_type`, `text_content` |
| `generations` | Content generation history | `id`, `user_id`, `project_id` (FK cascade), `input_text`, `language`, `outputs` (jsonb), `channel`, `role_slug`, `selected_hook` |
| `promo_codes` | Discount/unlock codes | `id`, `code` (unique), `type`, `discount_percent`, `is_active`, `max_uses`, `uses_count`, `expires_at` |
| `promo_redemptions` | Code redemption log | `id`, `user_id` (FK cascade), `code`, `redeemed_at` |
| `password_reset_tokens` | Password reset flow | `id`, `user_id` (FK cascade), `token` (unique), `expires_at`, `used_at` |
| `feature_priorities` | User feature voting | `id`, `user_id` (FK cascade), `rankings` (jsonb), `priority_1/2/3_feature`, `custom_feature_text`, `triggered_from`, unique index on (`user_id`, `triggered_from`) |
| `app_settings` | Admin-configurable settings | `key` (PK), `value` — stores `generation_limits_enabled`, `max_recording_duration_seconds` |

---

## 5. Complete API endpoint reference

### Health
- `GET /api/healthz` → `{ status: "ok" }`

### Auth
- `POST /api/auth/signup` — create account
- `POST /api/auth/login` — authenticate, set JWT cookie
- `POST /api/auth/logout` — clear cookie
- `GET /api/auth/verify-email?token=` — verify email
- `POST /api/auth/resend-verification` — resend verification email
- `POST /api/auth/forgot-password` — send reset email
- `POST /api/auth/reset-password` — reset password with token
- `POST /api/auth/change-password` — change password (authenticated)
- `GET /api/auth/me` — current user + tier info

### Projects
- `GET /api/projects` — list user's projects
- `POST /api/projects` — create project
- `GET /api/projects/:id` — get project
- `PATCH /api/projects/:id` — update project
- `DELETE /api/projects/:id` — delete project
- `POST /api/projects/suggest` — AI-guided project setup (describe brand → get all fields)

### Project files
- `POST /api/extract-text` — extract text from uploaded file
- `GET /api/projects/:id/files` — list project files
- `POST /api/projects/:id/files` — upload file to project
- `POST /api/projects/:id/files/redraft` — redraft file content with AI
- `DELETE /api/projects/:id/files/:fileId` — delete file

### Content generation
- `POST /api/content/generate` — generate content
- `POST /api/content/adjust` — adjust content length
- `POST /api/content/danishify` — improve Danish tone
- `POST /api/content/suggest-topics` — AI topic suggestions

### Generations history
- `GET /api/generations` — list generations
- `POST /api/generations` — save generation
- `PATCH /api/generations/:id` — update (hook selection, performance)
- `DELETE /api/generations/:id` — delete generation

### Transcription
- `POST /api/transcribe` — Whisper transcription (audio upload)

### Translation
- `POST /api/translate` — translate text DA↔EN

### Brand identity
- `POST /api/brand-identity/generate` — AI brand identity from description
- `POST /api/brand-identity/industry-prefill` — prefill brand fields by industry

### Billing
- `GET /api/billing/status` — subscription status
- `POST /api/billing/checkout` — create Stripe checkout session
- `POST /api/billing/portal` — create Stripe portal session
- `POST /api/billing/verify-session` — verify checkout completion
- `POST /api/billing/admin/set-pro` — admin: grant Pro (admin only)

### Promo codes
- `POST /api/promo/apply` — apply promo code
- `GET /api/promo/status` — promo status

### Stripe webhook
- `POST /api/stripe/webhook` — Stripe event handler

### Account
- `PUT /api/account/email` — update email
- `DELETE /api/account/data` — delete user data
- `DELETE /api/account` — delete account

### Feature priorities
- `POST /api/feature-priorities` — submit feature rankings
- `GET /api/feature-priorities/mine` — get user's rankings
- `GET /api/feature-priorities/summary` — aggregate summary

### Admin
- `GET /api/admin/users` — list users
- `GET /api/admin/stats` — dashboard stats
- `PATCH /api/admin/users/:id/toggle-active` — toggle user active
- `DELETE /api/admin/users/:id` — delete user
- `GET /api/admin/settings` — get app settings
- `PATCH /api/admin/settings` — update app settings
- `GET /api/admin/feedback` — list feedback
- `PATCH /api/admin/feedback/:id` — update feedback status
- `GET /api/admin/promo-codes` — list promo codes
- `POST /api/admin/promo-codes` — create promo code
- `DELETE /api/admin/promo-codes/:id` — delete promo code

### Public settings
- `GET /api/settings/generation-limits` — check if limits enabled
- `GET /api/settings/recording-duration` — get max recording duration

---

## 6. Replit-specific assumptions (what blocks clean migration)

| # | Assumption | Files | Impact |
|---|---|---|---|
| **R1** | `AI_INTEGRATIONS_OPENAI_API_KEY` + `AI_INTEGRATIONS_OPENAI_BASE_URL` injected by Replit AI Integrations proxy — gives free OpenAI access | `lib/integrations-openai-ai-server/src/client.ts`, `audio/client.ts`, `image/client.ts` | 🔴 **Hard blocker** on Railway. Need real `OPENAI_API_KEY`. Affects: content generation, project suggest, brand identity, Whisper transcription, topic suggestions, danishify, adjust, translate, file redraft. **Will start costing real money.** |
| **R2** | `REPLIT_DEV_DOMAIN` fallback for `APP_URL` (used in verification emails + Stripe checkout return_url) | `lib/email.ts:63-64`, `routes/billing.ts:25-26` | 🟡 Harmless if `APP_URL` is set on Railway. Already gracefully falls through. |
| **R3** | `.replit` `userenv` block holds `JWT_SECRET`, `EMAIL_FROM`, `ADMIN_NOTIFICATION_EMAIL`, `APP_URL` | `.replit` | 🟡 Must re-enter as Railway variables. |
| **R4** | Vite plugins `@replit/vite-plugin-cartographer`, `dev-banner`, `runtime-error-modal` | `vite.config.ts` | 🟢 Already gated on `REPL_ID !== undefined` and `NODE_ENV !== "production"`. No-op on Railway. |
| **R5** | Replit's path-based router serves `/api/*` → api-server and `/*` → content-engine as one URL | `.replit` artifact registration | 🟡 Railway has no router. Either run two services or have Express serve the built SPA. |
| **R6** | `seedAdmin()` runs on every boot and resets `noreply@contact.mindswitch.dk` to seed password | `seed-admin.ts` | 🟡 Will fight with manual edits. Consider gating behind `SEED_ADMIN=1` or removing post-migration. |

**No hardcoded `replit.app` URLs anywhere in source code** — the codebase is portable.

---

## 7. Railway service topology — recommended

**Option A (simplest, one service):** Express serves the built SPA as static files.
- Add `app.use(express.static("public"))` + SPA fallback to `app.ts`
- Build pipeline: `pnpm install` → `vite build` (BASE_PATH=`/`, PORT=any) → copy `dist/public` next to API dist → `tsx build.ts` → `node dist/index.cjs`
- One URL: `clarity.mindswitch.dk`. Same-origin → CORS becomes optional, cookies trivially work.
- **Recommended.**

**Option B (two services):** `api.clarity.mindswitch.dk` + `clarity.mindswitch.dk`. More moving parts; cookies need `domain=.mindswitch.dk` + `sameSite:"none"` + `secure:true`. Skip unless you have a reason.

---

## 8. Required Railway services

| Service | Provider | Purpose |
|---|---|---|
| **app** | Railway "Service" from GitHub repo | Express + SPA |
| **postgres** | Railway PostgreSQL plugin | Replaces Replit DB; injects `DATABASE_URL` automatically |

That's it. No Redis, no S3, no queue — `multer.memoryStorage()` and Resend mean no persistent disk needed.

---

## 9. Required environment variables on Railway

### Already exist on Replit (copy verbatim)
- `DATABASE_URL` — auto-injected by Railway PG plugin
- `JWT_SECRET`
- `RESEND_API_KEY`
- `EMAIL_FROM` = `Clarity <clarity@mindswitch.dk>`
- `ADMIN_NOTIFICATION_EMAIL` = `clarity@mindswitch.dk`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET` — must regenerate (see §13)
- `STRIPE_PRICE_MONTHLY_ID`
- `STRIPE_PRICE_ANNUAL_ID`

### New / changed for Railway
- `APP_URL` = `https://clarity.mindswitch.dk`
- `NODE_ENV` = `production`
- `OPENAI_API_KEY` = real OpenAI key (replaces Replit AI proxy)
- `PORT` — Railway injects automatically, do not set manually
- `BASE_PATH` = `/` (only needed during `vite build`)

### Optional
- `SEED_ADMIN` = `0` (after first boot, to stop seed loop)

---

## 10. Build & start commands

### Build command (Nixpacks or Dockerfile)
```bash
corepack enable && pnpm install --frozen-lockfile && \
PORT=3000 BASE_PATH=/ pnpm --filter @workspace/content-engine run build && \
pnpm --filter @workspace/api-server run build && \
mkdir -p artifacts/api-server/dist/public && \
cp -r artifacts/content-engine/dist/public/* artifacts/api-server/dist/public/
```

### Start command
```bash
node artifacts/api-server/dist/index.cjs
```

### Healthcheck
`GET /api/healthz` — returns 200 instantly.

---

## 11. Custom domain plan — `clarity.mindswitch.dk`

1. In Railway service → Settings → Domains → add `clarity.mindswitch.dk`. Railway shows a target like `xyz.up.railway.app`.
2. In your DNS provider for `mindswitch.dk` add **CNAME** record: `clarity` → `xyz.up.railway.app` (Proxied OFF if Cloudflare, or "DNS only").
3. Railway provisions Let's Encrypt cert automatically (~1 minute). HTTPS on.
4. Verify: `https://clarity.mindswitch.dk/api/healthz` returns `{"status":"ok"}`.

---

## 12. OpenAI integration change

The Replit AI Integrations proxy currently provides free OpenAI access via `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL`. On Railway, you need a real OpenAI API key.

**Option 1 (cleanest):** Update `lib/integrations-openai-ai-server/src/client.ts` (and `audio/client.ts`, `image/client.ts`) to read `OPENAI_API_KEY` and remove the `BASE_URL` override. ~10 lines total.

**Option 2 (zero code change):** Set `AI_INTEGRATIONS_OPENAI_API_KEY` to your real OpenAI key and `AI_INTEGRATIONS_OPENAI_BASE_URL` to `https://api.openai.com/v1` on Railway. The existing code will work unchanged.

**Cost implications:** All AI features (content generation, transcription, brand identity, topic suggestions, translation, project suggest, adjust, danishify, file redraft) will now cost real OpenAI money. Set a usage hard cap in the OpenAI dashboard before cutover.

---

## 13. HTTPS / cookie / session implications

| Issue | Fix needed before production |
|---|---|
| Auth cookie missing `secure: true` | Add `secure: process.env.NODE_ENV === "production"` to `COOKIE_OPTS` in `routes/auth.ts`. |
| `sameSite: "lax"` | Stays for Option A (same-origin). |
| CORS `origin: true` | Stays for Option A (no cross-origin requests). |
| Stripe webhook secret | New URL `https://clarity.mindswitch.dk/api/stripe/webhook` → register new endpoint in Stripe dashboard, get new `STRIPE_WEBHOOK_SECRET`. Old Replit endpoint stays live during cutover. |
| Email verify/reset links | Will use `APP_URL` automatically once set. No code change. |

---

## 14. Database migration plan

- Provision Railway PostgreSQL 16 (matches current).
- **Option A — full dump/restore:**
  ```bash
  pg_dump "$REPLIT_DATABASE_URL" --no-owner --no-acl --clean --if-exists -Fc > clarity.dump
  pg_restore -d "$RAILWAY_DATABASE_URL" --no-owner --no-acl clarity.dump
  ```
- **Option B — schema-only + data:**
  ```bash
  pnpm --filter @workspace/db run push   # creates empty schema on Railway
  pg_dump "$REPLIT_DATABASE_URL" --data-only | psql "$RAILWAY_DATABASE_URL"
  ```
- Verify row counts on `users`, `projects`, `generations` match.

---

## 15. Estimated cost — Railway

| Plan | Includes | Fits Clarity? |
|---|---|---|
| **Hobby — $5/mo** | $5 credit + $5/mo sub, shared workloads pause | ❌ Not for production |
| **Pro — $20/mo seat + usage** | No sleep, dedicated, priority support | ✅ Recommended |

**Monthly cost estimate (Pro):**
- App service (~256 MB RAM, mostly idle): ~$5–10/mo
- Postgres (1 GB storage, low traffic): ~$5–10/mo
- Pro seat: $20/mo
- **Total: ~$30–45/mo** plus OpenAI usage (variable, depends on content generation volume).

---

## 16. Deployment risks

| Risk | Mitigation |
|---|---|
| 🔴 OpenAI cost spike | Set usage hard cap in OpenAI dashboard before cutover. Monitor first 48h. |
| 🟡 Stripe webhook downtime during DNS cutover | Register Railway webhook URL before flipping DNS; both endpoints can coexist. |
| 🟡 Email deliverability | Resend handles this — domain auth (SPF/DKIM/DMARC for `mindswitch.dk`) is already set. |
| 🟡 Cold starts on Hobby plan | Use Pro from day 1 for production. |
| 🟢 Build size / RAM | Bundle is small, Whisper uploads capped at 25 MB in memory — fits in 512 MB. |
| 🟢 Sessions / sticky routing | Not needed — JWT in cookie is stateless. |

---

## 17. What stays in Replit

- **Development environment** — keep using Replit for editing, hot reload, mockup sandbox.
- The Replit deployment at `content-clarity.replit.app` stays live during/after migration as fallback.
- `.replit` config file stays in repo (harmless on Railway, useful for dev).

---

## 18. Step-by-step migration plan

### Phase 1 — Prep (no production impact)
1. Create Railway project + Postgres plugin + empty service from GitHub repo.
2. Add all env vars (§9) to Railway service.
3. Add `secure: process.env.NODE_ENV === "production"` to `COOKIE_OPTS`.
4. Add static-serve + SPA fallback to `app.ts` (~10 lines).
5. Add the build command to Railway (or commit a `nixpacks.toml`).
6. Update OpenAI integration (§12, Option 1 or 2).

### Phase 2 — Stage on Railway-provided URL
7. Push branch → Railway builds → returns `xyz.up.railway.app`.
8. Verify `/api/healthz`, signup → email, login, generate content, Stripe test checkout.
9. Run `pg_dump`/`pg_restore` to copy production DB into Railway DB.

### Phase 3 — Domain cutover (~5 min downtime risk)
10. In Stripe: register new webhook for `https://clarity.mindswitch.dk/api/stripe/webhook` → copy secret into Railway → redeploy.
11. Set `APP_URL=https://clarity.mindswitch.dk` on Railway → redeploy.
12. Add custom domain in Railway → add CNAME at DNS provider.
13. Wait for cert (~1–5 min).
14. Verify production smoke test on new domain.
15. Leave Replit deployment running for 48h as rollback.

### Phase 4 — Decommission (after 1 week of stability)
16. Disable old Stripe webhook on `content-clarity.replit.app`.
17. Replit deployment can be paused.

---

## 19. Rollback plan

**Before DNS cutover:** rollback = ignore Railway, nothing changed.

**After DNS cutover:**
1. Change CNAME `clarity.mindswitch.dk` back to Replit (or remove and serve from `content-clarity.replit.app` directly).
2. Re-enable old Stripe webhook in dashboard.
3. DNS propagation: 1–60 min depending on TTL — **set TTL to 300 sec before cutover** to make rollback fast.

**DB rollback:** Run `pg_dump` from Replit immediately before cutover; restore if needed.

---

## 20. PWA / caching notes

- **No service worker** exists in the codebase. The PWA is manifest-only (home-screen icon + standalone display mode).
- Vite uses content-hashed asset filenames (`index-Abc123.js`). Once redeployed, new HTML references new hashes — browser cache cannot serve old JS.
- The "installed PWA" on Android/iPhone is just a home-screen shortcut sharing the browser's normal HTTP cache. No app shell to clear.
- Android voice transcription uses MediaRecorder + `/api/transcribe` (Whisper) instead of the unreliable Web Speech API on Android Chrome. Desktop and iOS Safari use the faster Web Speech path.

---

## 21. What NOT to change until migration starts

- Do not touch `.replit`
- Do not delete the Replit deployment
- Do not change DNS
- Do not generate a real OpenAI API key until Phase 1 is in motion
- Do not add Railway-specific files yet
- Do not change cookie `secure` flag yet (works fine on Replit)
