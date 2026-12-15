# Schedule Quickview

A read-only, mobile-first web app that shows the weekly job and employee schedule, Sunday to Saturday. It joins the schedules, absences and published days from the Job Management API with the job and employee catalogs from the API gateway, so employees can check on their phones where they work each day and who is on their crew. It is a static single-page app (React, TypeScript, Vite) with no server of its own, and it only ever sends `GET` requests. Only the days the office has published show their jobs and absences; the others show as not published yet.

## Requirements

- Node.js 22.17 or newer
- pnpm 11 (the exact version is pinned in `package.json` under `packageManager`; `corepack enable` picks it up)

## Install

```bash
pnpm install
pnpm exec playwright install chromium   # browser for the E2E tests
```

## Run

The app reads its backend URLs from `VITE_*` variables (see [Environment variables](#environment-variables)). Put local overrides in `.env.local`, which is git-ignored; `.env.example` lists every variable.

### Against the local backend

```bash
pnpm dev
```

Opens on http://localhost:5173. With no variables set, schedules, absences and published days come from the Job Management service at `http://localhost:8083`, and the catalogs come from the public gateway at `https://api-gateway-px44.onrender.com`. The gateway runs on a free tier and can take 30 to 60 seconds to wake up.

### Against production

Set the production base URLs in `.env.local`, then run `pnpm dev` (or build, see below):

```bash
VITE_JOB_MANAGEMENT_URL=https://<production Job Management URL>
VITE_GATEWAY_URL=https://api-gateway-px44.onrender.com
```

Note: the production schedules and absences endpoints are not public yet (they answer 401), so this setup only works once they are exposed and allow the app's origin through CORS. The same applies to `GET /api/v2/job-management/published-days`: it must be public and allow the deployed origin through CORS before a release. Without it the app shows the error state for every week, because it never shows a day it cannot confirm as published.

### Mock mode (no backend)

```bash
pnpm dev:mock
```

Serves deterministic sample data through [MSW](https://mswjs.io) (Mock Service Worker): three weeks of schedules, absences and published days around today, plus fictitious job and employee catalogs. Every day is published except next week's Thursday, Friday and Saturday, which have schedules and absences but show as not published yet. No request reaches any backend. `pnpm dev:mock` runs `vite --mode mock`, which loads the committed `.env.mock`. You can also set `VITE_USE_MOCKS=true` in an env file or in the shell (for example `VITE_USE_MOCKS=true pnpm dev` in bash).

In mock mode the persisted catalogs use their own `localStorage` key (`sq.queryCache.mock`), so sample names never show up in a session against a real backend.

Vite runs one dev server per project at a time, so stop `pnpm dev` before starting `pnpm dev:mock` and vice versa.

## Test

```bash
pnpm test        # unit tests (Vitest + React Testing Library)
pnpm test:e2e    # E2E happy paths (Playwright, mobile and desktop projects)
```

`pnpm test:e2e` starts its own dev server in mock mode on port 5174, so no backend is needed. Outside CI it reuses whatever server already listens on port 5174, so make sure that port is free (or serves this app in mock mode) before running it. Because of Vite's one-server-per-project rule, also stop any running `pnpm dev` / `pnpm dev:mock` first.

## Other scripts

| Script | What it does |
|--------|--------------|
| `pnpm typecheck` | TypeScript check (`tsc -b`) |
| `pnpm lint` | ESLint |
| `pnpm build` | Type-check and build the static site into `dist/` |
| `pnpm preview` | Serve the `dist/` build locally |
| `pnpm test:watch` | Vitest in watch mode |

The build bakes in the `VITE_*` values present at build time. Deploy `dist/` as a static site with an SPA fallback to `index.html`.

## Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `VITE_JOB_MANAGEMENT_URL` | `http://localhost:8083` | Base URL of the Job Management API (schedules, absences and published days) |
| `VITE_GATEWAY_URL` | `https://api-gateway-px44.onrender.com` | Base URL of the API gateway (job and employee catalogs) |
| `VITE_USE_MOCKS` | `false` | `true` serves the mock data through MSW instead of calling any backend |

Trailing slashes in the URLs are ignored. Vite loads `.env`, `.env.local`, `.env.[mode]` and `.env.[mode].local`; variables already set in the shell take precedence.

## Project docs

- `openspec/specs/`: the required behavior, one spec per capability (`my-schedule`, `schedule-browsing`, `schedule-data`, `schedule-search`).
- `openspec/changes/archive/2026-12-10-add-schedule-viewer/`: the archived change, with the proposal, the design decisions and the task breakdown.
- `prototype/index.html`: the approved wireframe and visual reference (dark theme, layouts per breakpoint).
