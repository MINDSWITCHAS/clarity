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
- Paste text/transcripts as input
- Choose language: Danish, English, or Both
- Select output types: LinkedIn post, X post, Instagram caption, Facebook post, Presentation outline
- Choose how many variations per output type (1-10)
- AI-powered content generation via OpenAI gpt-5.2
- One-click copy for each output card

**Key files:**
- Frontend: `artifacts/content-engine/src/` — App.tsx, pages/home.tsx, components/{sidebar, generator-form, result-card, project-dialog}.tsx, hooks/use-project-mutations.ts
- API routes: `artifacts/api-server/src/routes/projects.ts`, `artifacts/api-server/src/routes/content.ts`
- DB schema: `lib/db/src/schema/projects.ts`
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

Express 5 API server. Routes in `src/routes/`.

- `/api/projects` — CRUD for brand projects
- `/api/content/generate` — Generate content using OpenAI

### `artifacts/content-engine` (`@workspace/content-engine`)

React + Vite frontend served at `/`.

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL.

- Tables: `projects`
- Push: `pnpm --filter @workspace/db run push`

### `lib/api-spec` (`@workspace/api-spec`)

OpenAPI 3.1 spec. Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/integrations-openai-ai-server` (`@workspace/integrations-openai-ai-server`)

OpenAI integration via Replit AI Integrations proxy. Uses env vars `AI_INTEGRATIONS_OPENAI_BASE_URL` and `AI_INTEGRATIONS_OPENAI_API_KEY`.
