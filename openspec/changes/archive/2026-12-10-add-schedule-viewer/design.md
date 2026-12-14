# Design

## Context

This is a greenfield repository: there is no application code yet. Motivation and scope are in proposal.md, and behavior is in the four specs under `specs/`.

Facts about the backends that shape this design (checked against the running services):

- **Job Management service** (local `http://localhost:8083` for now; the production instance sits behind the gateway and is being made public in parallel):
  - `GET /api/v2/job-management/schedules?from&to` returns `{ date, jobSchedulesId, jobsId, startTime "HH:mm:ss", scheduleComment, employeesIds[], created_at, updated_at }[]`.
  - `GET /api/v2/job-management/absences?from&to` returns `{ id, employeesId, date, absenceType, absenceComment }[]`. Both parameters are required; without them the endpoint answers 400.
  - Both `from` and `to` are inclusive.
  - Records carry only IDs; no names or addresses are embedded.
- **API gateway** (`https://api-gateway-px44.onrender.com`, public):
  - `GET /api/v1/job` returns about 170 jobs (`jobsId, number, type, name, address, contractor, contact, status, user`), about 37 KB.
  - `GET /api/v1/employee` returns about 96 employees (`employeesId, firstName, lastName, legalName, employeeNumber, status Active|Terminated, title Labor|Supervisor|Driver|Shop|Office|Operator, user`), about 17 KB. `legalName` holds the employing company (for example "HM Brandt LLC"), not the person's legal name.
  - Both respond with `Cache-Control: no-store`, so any caching has to happen in the application.
- CORS already answers for a local development origin. The deployed origin still has to be allowed.
- Creating an absence removes that employee from the schedules for that day (the backend returns `updatedSchedules`), so the viewer never has to resolve "assigned and absent on the same day".

## Goals / Non-Goals

**Goals:**
- Fast first paint on a phone, even when the gateway is slow to wake up.
- One source of data shaping (a pure join and filter step) that all three layouts and both modes reuse, so the views stay simple and the logic is unit-testable.
- Every navigable state is addressable by URL.
- UI work can proceed without a running backend.

**Non-Goals:**
- No backend changes beyond the CORS and public-exposure work already underway.
- No server-side rendering and no application server: the build is static files.
- No offline support or service-worker caching of the app shell (deferred with PWA).
- No internationalization framework: UI strings are English literals.

## Decisions

### 1. Static SPA: React + TypeScript + Vite
The app has no secrets, no auth and no server logic, so a static bundle is the simplest artifact to host anywhere (for example a Render static site next to the gateway). The package manager is pnpm.
*Alternatives:* Next.js would add a server runtime that this app doesn't need. A proxy server would only be justified if the backends ever require a secret token.

### 2. Client-side join over cached catalogs
The app fetches four resources (two catalogs and two ranged lists) and joins them in memory into a per-day view model:

```
schedules(from,to) --+
absences(from,to)  --+--> buildWeek() --> Day[] --> applyFilter(mode | search) --> views
jobs catalog       --+        (pure)                     (pure)
employees catalog  --+
```

`Day = { date, jobs: JobEntry[], absences: AbsenceEntry[] }`, where `JobEntry` carries the resolved number, name, address, type, start time, comment and crew (`{ id, name, title, isSupervisor }`). Entries are sorted by start time and then by job number. Crews are sorted with supervisors first, then alphabetically by `firstName` and then `lastName`, as the API returns them.
*Alternative:* the backend could return pre-joined data. That would be one request instead of four, but it needs backend work, and the catalogs are small and rarely change.

### 3. TanStack Query for fetching, caching and prefetching
- Catalog queries use `staleTime` of 1 h. They are persisted to `localStorage` with the Query persist client and the async storage persister (`@tanstack/query-async-storage-persister`; the sync persister is deprecated) (max age 7 days), so later visits render immediately and revalidate in the background once the stored copies are older than the 1 h `staleTime`. This satisfies "Persist catalogs on the device".
- Range queries are keyed by `['schedules', from, to]` and `['absences', from, to]`, with `staleTime` of 60 s, and are kept in memory only.
- The app always fetches whole Sunday–Saturday weeks. It prefetches the previous and next weeks once the current week has loaded, so week navigation and swiping feel instant.
- A query error renders the error state with a Retry button that calls `refetch`. Empty-day rendering is suppressed while in error.

### 4. Dates as `YYYY-MM-DD` strings with date-fns
Dates stay as ISO date strings in data and URLs. They are parsed into local `Date` objects only for arithmetic and formatting, with `date-fns` (`parseISO` treats date-only strings as local midnight; `startOfWeek` uses `{ weekStartsOn: 0 }`). `new Date("YYYY-MM-DD")` is never used, because it parses as UTC and shifts the day in negative time zones. Times are formatted from `"HH:mm:ss"` to `h:mm a`.

### 5. URL search parameters as the view-state store (React Router)
A single route, `/`, with these search parameters:

| Param      | Example      | Meaning                                       |
|------------|--------------|-----------------------------------------------|
| `week`     | `2026-11-29` | Sunday of the displayed week (normalized)     |
| `day`      | `2026-11-30` | Selected day (phone day view)                 |
| `entry`    | `1`          | Open job detail, by `jobSchedulesId`          |
| `job`      | `157`        | Search filter by `jobsId`                     |
| `employee` | `33`         | Search filter by `employeesId`                |

- `entry` uses `jobSchedulesId` because a job can appear on several days, while a schedule entry is unique.
- Drill-down steps (opening a day or a job) **push** a history entry, so Back undoes them. Week and day stepping **replace** the current entry, so Back does not walk through every week visited.
- Invalid values are dropped silently: a malformed `week` falls back to the current week, and an unknown `entry` is ignored.
- "My week" / "Everyone" mode and the chosen employee are device preferences, **not** URL state. A shared link therefore shows the recipient their own mode, unless it carries an explicit search filter.

### 6. Component architecture: Atomic Design
UI components are organized in five levels. Each level is built only from the levels below it:

```
 atoms  -->  molecules  -->  organisms  -->  layouts  -->  pages
 (HTML +     (atoms only)    (atoms,         (structure    (the only level
  Tailwind,                   molecules,      and slots,    that uses data,
  headless                    other           no domain     URL and storage
  wrappers)                   organisms)      content)      hooks)
```

**Import rules:**

| Level      | May import from components              | May import from `src/`         |
|------------|-----------------------------------------|--------------------------------|
| atoms      | nothing                                 | -                              |
| molecules  | atoms                                   | -                              |
| organisms  | atoms, molecules, organisms (no cycles) | `lib/` (pure), types           |
| layouts    | atoms                                   | -                              |
| pages      | all of the above                        | `hooks/`, `lib/`, `api/` types |

- These rules are enforced by ESLint with `import/no-restricted-paths`, so a wrong import fails `pnpm lint`.
- Atoms, molecules, organisms and layouts are **presentational**: they receive props and emit callbacks. They never fetch, read the router or touch `localStorage`. This keeps every component testable with plain props.
- Layouts own page structure and slots. Organisms reach them as children or slot props, so a layout never imports an organism.
- Each component lives in its own folder with `Component.tsx` and an `index.ts` barrel. The Tester later adds a colocated `Component.test.tsx` (see Decision 13).

**Tree:**

```
src/
+-- components/
|   +-- atoms/       Button, IconButton, Icon, Text, Chip, Badge, Surface, Input,
|   |                Link, Skeleton, Spinner, Avatar, Divider, Sheet, Dialog, Command
|   +-- molecules/   DateLabel, WeekNavigator, SegmentedControl, SearchField,
|   |                FilterChip, CrewMember, CrewSummary, AbsenceItem, MapLink,
|   |                InfoRow, EmptyState, ErrorState
|   +-- organisms/   JobCard (compact | full), JobDetail, AbsenceList, DayRow,
|   |                DayAgenda, DayColumn, WeekList, WeekGrid, ScheduleSearch,
|   |                EmployeePicker, IdentityMenu, AppHeader
|   +-- layouts/     AppShell, DrillDownLayout, SplitPanelLayout
+-- pages/
|   +-- SchedulePage/  SchedulePage.tsx, PhoneSchedule.tsx, GridSchedule.tsx
|   +-- NotFoundPage/  redirects to /
|   +-- PlaygroundPage/  dev-only component gallery at /__playground (Decision 14)
+-- hooks/         useScheduleParams, useWeekData, useIdentity, useMode, useMediaQuery
+-- lib/           dates, buildWeek, filters, searchCatalog (pure functions)
+-- api/           response types, fetchers, queryClient
+-- mocks/         fixture generator, MSW handlers
+-- config.ts, App.tsx (router + providers), main.tsx
e2e/               Playwright happy-path specs (repository root)
prototype/         static HTML wireframe, the visual reference for the dark theme and layout
```

**Classification choices:**
- `Sheet`, `Dialog` and `Command` are **atoms**. They are domain-free wrappers around Vaul, Radix Dialog and cmdk with project styling, so molecules and organisms can be built from them.
- The Atomic Design "templates" level is named **`layouts/`**.
- Organisms that differ only by context take a `variant` prop rather than becoming separate components. For example, `JobCard` is `compact` in the phone day view and `full` in the grid.
- `JobDetail` is one organism. Only its container changes: a `Sheet` in `DrillDownLayout` on phones, a side `Dialog` in `SplitPanelLayout` on wider screens.

*Alternatives:* a feature-folder structure (`features/schedule`, `features/search`) groups by domain but hides reuse between features. A separate `components/primitives/` folder for the headless wrappers was rejected to keep the five-level hierarchy. Storybook pairs well with Atomic Design, but it is left out of this change to limit dependencies; it can be added later without restructuring.

### 7. Layout switch at 768px with distinct page compositions
`SchedulePage` uses `useMediaQuery('(min-width: 768px)')` to render `PhoneSchedule` or `GridSchedule`. `PhoneSchedule` is `WeekList` → `DayAgenda` → `JobDetail` inside `DrillDownLayout` (bottom sheet). `GridSchedule` is `WeekGrid` + `JobDetail` inside `SplitPanelLayout` (side panel). Both consume the same `Day[]` and share the same organisms. The layouts behave too differently to be handled with CSS alone. On the grid, a `day` parameter only scrolls to and highlights that column.

### 8. UI primitives: Tailwind CSS v4 plus accessible headless components
- The `Sheet` atom wraps **Vaul**, which provides drag-to-dismiss and native-feeling motion.
- The `Dialog` atom wraps **Radix Dialog**, with `modal` and `side` variants. It backs the desktop side panel and the "Who are you?" picker.
- The `Command` atom wraps **cmdk**, a combobox with keyboard navigation and grouped results. It backs `ScheduleSearch` and `EmployeePicker`.
- Swipes use **react-swipeable**, a small library, inside the `WeekList` and `DayAgenda` organisms, which expose `onPrevious`/`onNext` callbacks.

These are composed as local atoms in the shadcn/ui style rather than pulling in a full component library. They give focus management and ARIA behavior without heavy bundle cost.

The theme is **dark only**. Its Tailwind tokens (background, surfaces, border, text, muted, accent, today, me-highlight, absence, supervisor) come from the approved wireframe in `prototype/index.html`, which is also the visual reference for spacing and layout.

### 9. Identity and mode in localStorage
The app stores `sq.identity` (`{ employeeId } | { skipped: true }`) and `sq.mode` (`'mine' | 'everyone'`), read through a small hook. When the catalog loads, a stored ID that is missing or not "Active" clears the identity, which reopens the picker. Precedence when filtering is: search filter, then mode, then the full week (see the schedule-search spec).

### 10. Search runs locally over the catalogs
Matching is a case-insensitive substring search on job `number` and `name`, and on employee `firstName`, `lastName` and the full name `"firstName lastName"` (active employees only), so "austin brandt" finds Austin Brandt. `legalName` is not searched, because it holds the employing company and would match almost every employee. Results are capped at 5 per group. No backend search endpoint is needed.

### 11. Maps link
The `MapLink` molecule opens `https://www.google.com/maps/search/?api=1&query=<encoded address>`. That URL works on Android, iOS and desktop browsers, and opens the native app when one is installed. Jobs with an empty address show no link.

### 12. Configuration and mock mode
- Vite environment variables: `VITE_JOB_MANAGEMENT_URL` (default `http://localhost:8083`), `VITE_GATEWAY_URL` (default the gateway URL), and `VITE_USE_MOCKS`.
- Mock mode starts **MSW** (Mock Service Worker) with handlers for all four endpoints, backed by a seeded fixture of about 2–3 weeks relative to today. The fixture covers busy days, an empty weekend day, large crews, long comments and several absence types. Application code is identical in both modes.
- MSW handlers are reused in tests.
- `pnpm dev:mock` (`vite --mode mock` with a committed `.env.mock`) starts mock mode on any shell, including Windows PowerShell.
- In mock mode the persisted catalogs use a separate `localStorage` key, so fixture names never leak into a session against the real backend on the same origin.

### 13. Testing: owned by the Tester, per task group
The team workflow (`workflow.md`) separates implementation from testing:
- Development tasks are verified by build, lint, type-check and visual review.
- After Carlos approves a task group, the **Tester subagent** writes and runs that group's tests. Each group in tasks.md ends with a Tester task.
- A failing test goes back to the development subagent. It is never fixed by weakening the test.

Test layers:
- **Unit: pure modules** (Vitest). Week math, `buildWeek`, filters, search and time formatting, including a test that forces a negative-UTC-offset time zone for the date-shift rule.
- **Unit: atoms, molecules, organisms and layouts** (Vitest + React Testing Library, colocated). Rendering from props, variants, callbacks and accessibility (roles, accessible names, focus). No network or router is needed.
- **Unit: pages** (React Testing Library + MSW + a memory router). The detailed behavior flows, including edge cases: drill-down with Back, week navigation, the identity picker and modes, search filtering, and the error state with Retry.
- **E2E** (Playwright, `e2e/`). **Happy paths only**, run against the Vite dev server in mock mode so the data is deterministic and no backend is needed. Two projects: `mobile` (Pixel 7 viewport) and `desktop` (1280×800 Chromium). E2E only starts in group 10, the first group with a real user flow. Earlier groups have no page to drive.

*Alternatives:* Vitest browser mode or Playwright component testing could replace jsdom for component tests, but jsdom + RTL is faster and sufficient for presentational components. Running E2E against the real backend would test integration, but it is non-deterministic; that check is the manual task 11.1 instead.

### 14. Dev-only component playground for per-group review
Carlos reviews every task group before it goes to the Tester. Atoms, molecules, organisms and layouts have no page of their own until group 10, so a **`PlaygroundPage`** at `/__playground` shows each component in its variants and states, using fixture data.
- The route is registered only when `import.meta.env.DEV` is true, so it is tree-shaken from production builds.
- Each level adds its demos as its components are built.
- It is the reference for comparing against `prototype/index.html`.

*Alternative:* Storybook gives the same review surface with more features, but it adds a sizeable toolchain. It was left out (see Decision 6), and the playground can be replaced by Storybook later without touching the components.

## Risks / Trade-offs

- **[Risk] No authentication: anyone with the URL sees names, addresses and absence types.** → Proposal records this as a decision for this version. Keep the URL unlisted. Revisit (shared token, gateway auth) before any wide rollout.
- **[Risk] Gateway cold start on a free-tier host (30–60 s).** → Persisted catalogs render immediately. A week that is not cached yet shows the loading state. The previous and next weeks are prefetched, so stepping to a neighbouring week is usually instant.
- **[Risk] Production schedules and absences are not public yet (401 today).** → Base URLs are configuration. Development uses localhost or mock mode. Release is blocked on the backend exposure and CORS for the deployed origin.
- **[Trade-off] Four requests instead of one pre-joined call.** → The catalogs are cached and small, and the range requests run in parallel. Acceptable at the current scale (hundreds of jobs and employees).
- **[Trade-off] Two page compositions (`PhoneSchedule`, `GridSchedule`) instead of one adaptive view.** → Each stays simple, and duplication is limited because both reuse the same organisms (`JobCard`, `JobDetail`, `AbsenceList`).
- **[Trade-off] Atomic Design adds structure and some "which level is this?" judgment calls.** → The import-rule table and the classification choices in Decision 6 settle the common cases, and ESLint catches level violations. When in doubt, a component that composes molecules is an organism.
- **[Risk] Catalog drift: a schedule references a job or employee created after the cached catalog.** → The unknown-ID fallback labels are shown, and the background catalog refresh fixes them on the next render.

## Migration Plan

Not applicable: this is a new application with no existing users or data. Deployment is a static build (`vite build`) with SPA fallback to `index.html`. Rollback is redeploying the previous build.

## Open Questions

- Final hosting location and domain of the front-end. This only affects the CORS allow-list and the `VITE_*` values.
- The full list of `absenceType` values. Absences render the type as text, so new types need no code change; type-specific colors can come later.
