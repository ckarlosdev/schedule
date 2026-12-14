# Tasks

Each group follows the cycle in `workflow.md`. The development subagent implements the group's tasks, and Carlos reviews them. After approval, the Tester subagent completes the group's final **Tester** task: unit tests, plus Playwright E2E happy paths where the group has a user flow. Development tasks are verified by build, lint, type-check or visual review, never by writing tests.

## 1. Project setup

- [x] 1.1 Scaffold a Vite + React + TypeScript app in the repository root (strict TS, ESLint, pnpm as the package manager, plus `typecheck` and `lint` package.json scripts). Verify that `pnpm dev` serves the default page and that `pnpm build`, `pnpm typecheck` and `pnpm lint` succeed
- [x] 1.2 Add Tailwind CSS v4 with the dark theme tokens from `prototype/index.html` (background, surfaces, border, text, muted, accent, today, me-highlight, absence, supervisor). Verify that a page using the tokens renders with the dark palette in the dev server
- [x] 1.3 Add runtime dependencies (`@tanstack/react-query`, `@tanstack/react-query-persist-client`, `@tanstack/query-async-storage-persister`, `react-router`, `date-fns`, `vaul`, `@radix-ui/react-dialog`, `cmdk`, `react-swipeable`) and dev dependencies (`vitest`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `jsdom`, `msw`, `eslint-plugin-import`, `@playwright/test`). Verify that `pnpm install` and `pnpm build` succeed
- [x] 1.4 Configure the test tooling the Tester will use. Vitest gets jsdom and a `test` script. Playwright gets a `playwright.config.ts` whose `webServer` starts the dev server in mock mode (`VITE_USE_MOCKS=true`), a `mobile` project (Pixel 7 viewport) and a `desktop` project (1280×800 Chromium), an `e2e/` folder and a `test:e2e` script (run with `--pass-with-no-tests` until group 10 adds E2E specs). Verify that `pnpm test` and `pnpm exec playwright test --list` run without configuration errors
- [x] 1.5 Add `src/config.ts`, which reads `VITE_JOB_MANAGEMENT_URL`, `VITE_GATEWAY_URL` and `VITE_USE_MOCKS` with the defaults from design.md, plus an `.env.example`. Verify that `pnpm build` succeeds both with no `.env` and with `.env.example` copied to `.env`
- [x] 1.6 **Tester:** Unit tests: `config.ts` applies the defaults when variables are unset and reads them when set. E2E: not applicable (no user flow yet). Verify that `pnpm test` passes

## 2. Data layer: API, dates, join, search

- [x] 2.1 Define TypeScript types for the four API responses exactly as observed (`ScheduleResponse`, `AbsenceResponse`, `Job`, `Employee`) and typed fetch functions for each endpoint in `src/api/`, using the config base URLs and `from`/`to` query strings. Verify that `pnpm typecheck` passes and that, in the dev server, calling each fetch function from the browser console against the local backend returns data
- [x] 2.2 Implement date helpers in `src/lib/dates`: `weekStartOf`, `weekRange` (inclusive Sun–Sat `from`/`to`), `addWeeks`, `addDays`, `isToday`, `formatTime` ("08:30:00" → "8:30 AM") and the header range label, all on `YYYY-MM-DD` strings with no `new Date("YYYY-MM-DD")`. Verify that `pnpm typecheck` and `pnpm lint` pass
- [x] 2.3 Implement the pure `buildWeek(schedules, absences, jobsById, employeesById, weekStart)` in `src/lib/` that returns 7 `Day` objects. It resolves job number, name, address and type; crew with name, title and isSupervisor (supervisors first, then alphabetical by first name, then last name); absences with employee name; jobs sorted by start time then number. Unknown jobs and employees get the fallback labels. Verify that `pnpm typecheck` passes
- [x] 2.4 Implement the pure filters `filterByEmployee(days, employeeId)` and `filterByJob(days, jobsId)` (a job filter hides absences; an employee filter keeps that employee's absences), plus `selectDays(days, { mode, identity, searchFilter })` with the precedence search filter > mine > everyone. Verify that `pnpm typecheck` passes
- [x] 2.5 Implement the pure `searchCatalog(query, jobs, employees)`: case-insensitive substring match on job number and name and on employee first name, last name and full name "First Last" (active only; not `legalName`, which holds the employing company), capped at 5 per group. Verify that `pnpm typecheck` passes
- [x] 2.6 Set up TanStack Query in `src/api/`: the QueryClient, catalog queries (staleTime 1 h, persisted to localStorage with a 7-day max age), range queries keyed by week (staleTime 60 s), and prefetching of the previous and next weeks. Expose `useWeekData(weekStart)` in `src/hooks/` returning `{ days, isLoading, error, refetch }`. Verify with a temporary render in the dev server against the local backend that one week's requests use the correct `from`/`to` and that the catalogs appear in localStorage (then remove the temporary render)
- [x] 2.7 **Tester:** Unit tests, using inline MSW handlers where needed:
  - fetch URL building;
  - date helpers, including Wed Dec 2, 2026 → week Nov 29–Dec 5 and a run under a negative-UTC-offset `TZ` showing that "2026-11-17" stays on Nov 17;
  - every `buildWeek` join, fallback and ordering scenario in the schedule-data spec;
  - filter scenarios and precedence;
  - `searchCatalog` job-number, name and no-match scenarios;
  - `useWeekData` requested ranges and persisted catalogs used before the network responds.

  E2E: not applicable. Verify that `pnpm test` passes

## 3. Mock data mode

- [x] 3.1 Create a seeded fixture generator in `src/mocks/`, relative to today. It covers about 2–3 weeks, 4–6 jobs on busy days, an empty Sunday, crews from 1 to 12 members including supervisors, one long multi-line comment, an empty comment, a job with no crew, several absence types, a reference to an unknown job ID, and a reference to an unknown employee ID. Verify that `pnpm typecheck` passes
- [x] 3.2 Add MSW handlers for the four endpoints, served from the fixture and honoring `from`/`to` inclusively (400 when missing). Start the worker in `main.tsx` only when `VITE_USE_MOCKS=true`, and export the handlers for test use. Add a `dev:mock` script (`vite --mode mock` with a committed `.env.mock`) so mock mode also starts on Windows shells, and use a separate catalog persistence key in mock mode. Verify that, with the backend stopped and `pnpm dev:mock`, a `fetch` from the browser console returns fixture data, a request without `from`/`to` returns 400, and no requests reach localhost:8083 or the gateway (Network tab)
- [x] 3.3 Document in `README.md` how to run the app against localhost, the production gateway and mock mode, how to run `pnpm test` and `pnpm test:e2e`, and the environment variables involved. Verify by following the README from a clean checkout
- [x] 3.4 **Tester:** Unit tests: the fixture contains each required case, and the handlers filter by inclusive `from`/`to` and return 400 without parameters. E2E: not applicable. Verify that `pnpm test` passes

## 4. Routing and state hooks

- [x] 4.1 Add React Router in `App.tsx` with a `/` route and a catch-all route (placeholders until group 10), and a `useScheduleParams()` hook that reads and writes `week`, `day`, `entry`, `job` and `employee`. The hook normalizes `week` to a Sunday, drops invalid values, pushes history for day/entry drill-down, and replaces history for week/day stepping. Verify that `pnpm typecheck` passes and that a malformed `?week=` in the dev server does not crash the app
- [x] 4.2 Add `useMediaQuery(query)`, which updates when the match changes. Verify that `pnpm typecheck` passes
- [x] 4.3 Implement `useIdentity()` and `useMode()` over localStorage (`sq.identity`, `sq.mode`). They clear the identity when the stored employee is missing from the catalog or not Active, and default the mode to "mine" after an employee is chosen. Verify that `pnpm typecheck` passes
- [x] 4.4 **Tester:** Unit tests:
  - `useScheduleParams` parsing, Sunday normalization, invalid-value fallback, and push vs. replace history;
  - `useMediaQuery` with a mocked `matchMedia`;
  - `useIdentity`/`useMode` persistence, the default mode and the inactive-employee reset.

  E2E: not applicable. Verify that `pnpm test` passes

## 5. Atoms

- [x] 5.1 Create the Atomic Design folders (`components/atoms`, `molecules`, `organisms`, `layouts`, and `src/pages`). Configure ESLint `import/no-restricted-paths` with the import-rule table from design.md (Decision 6). Add the dev-only `PlaygroundPage` at `/__playground` (Decision 14). Verify that `pnpm lint` fails on a deliberate violation (a molecule importing an organism, and an atom importing `hooks/`) and passes once it is removed, and that `/__playground` is absent from a production build
- [x] 5.2 Build the base atoms `Button`, `IconButton`, `Icon`, `Text` (title, body, caption, muted), `Chip`, `Badge`, `Surface` and `Divider`, each in its own folder with `index.ts`. Interactive atoms have visible focus and tap targets of at least 44px, and `IconButton` requires an accessible label. Verify visually in `/__playground` against `prototype/index.html`
- [x] 5.3 Build the atoms `Input`, `Link` (internal; external opens in a new tab with `rel="noopener noreferrer"`), `Skeleton`, `Spinner` (with an accessible loading label) and `Avatar`. Verify visually in `/__playground`
- [x] 5.4 Build the overlay atoms: `Sheet` (Vaul: open, onOpenChange, title, drag-to-dismiss), `Dialog` (Radix: `modal` | `side` variants, title, close button) and `Command` (cmdk: root, input, list, group, item, empty). None of them hold domain content. Verify in `/__playground` that each one opens and closes, that Escape closes `Dialog`, and that `Command` items can be chosen with the keyboard
- [x] 5.5 **Tester:** Unit tests (React Testing Library) for every atom: variants, click and change callbacks, accessible names, external-link attributes, the overlays opening and closing through their callbacks, Escape on `Dialog`, focus moving into an open overlay, and keyboard selection in `Command`. E2E: not applicable (no page flow yet). Verify that `pnpm test` and `pnpm lint` pass

## 6. Molecules

- [x] 6.1 Build `DateLabel` (weekday + date + "Today" badge), `InfoRow` (icon + text), `EmptyState` (icon + message) and `ErrorState` (message + "Retry" button), built only from atoms. Verify visually in `/__playground`
- [x] 6.2 Build `WeekNavigator` (previous / range label / next / "Today"), `SegmentedControl` (accessible single-choice group), `SearchField` (icon + input) and `FilterChip` (label + clear button). Verify visually and by interaction in `/__playground`
- [x] 6.3 Build `CrewMember` (name + title badge + highlight state), `CrewSummary` (names truncated to a max with "+N"), `AbsenceItem` (employee + type badge + comment, comment hidden when empty) and `MapLink` (address linking to the Google Maps search URL). Verify visually in `/__playground` and check that `pnpm lint` reports no layer violations
- [x] 6.4 **Tester:** Unit tests for every molecule:
  - the Today badge;
  - custom empty messages ("No jobs", "Not scheduled");
  - Retry, WeekNavigator and FilterChip callbacks;
  - the SegmentedControl selected state exposed to assistive tech;
  - CrewMember highlighting and "+N" truncation;
  - the encoded Maps URL;
  - the hidden empty comment.

  E2E: not applicable. Verify that `pnpm test` passes

## 7. Organisms: schedule

- [x] 7.1 Build `JobCard` with `compact` (number, name, start time, `CrewSummary`) and `full` (number, name, start time, all crew names) variants and an `onSelect` callback, plus `AbsenceList`. Verify visually in `/__playground` with fixture data
- [x] 7.2 Build `JobDetail`: number, name, `MapLink` (hidden when the address is empty), date, start time, crew count, `CrewMember` list (supervisors first, chosen employee highlighted), comment section hidden when empty, and "No crew assigned" when the crew is empty. Verify in `/__playground` with the fixture's long-comment, no-crew and no-address entries
- [x] 7.3 Build `DayRow` (`DateLabel`, job-number `Chip`s in order, an absence-count `Badge`, or "No jobs") and `WeekList` (7 `DayRow`s with `onSelectDay`, plus swipe with `onPrevious`/`onNext`). Verify in `/__playground` at a 360px viewport
- [x] 7.4 Build `DayAgenda`: `DateLabel`, compact `JobCard`s, `AbsenceList`, previous/next-day and back controls, swipe with `onPrevious`/`onNext`, and `EmptyState` for empty days. Verify in `/__playground` at a 360px viewport
- [x] 7.5 Build `DayColumn` (`DateLabel`, full `JobCard`s and `AbsenceList`, with a highlighted state) and `WeekGrid` (7 `DayColumn`s with `onSelectEntry` and a highlighted day). Verify in `/__playground` at 768px and 1280px
- [x] 7.6 **Tester:** Unit tests:
  - both `JobCard` variants and the selection callback;
  - `AbsenceList` entries;
  - every job-detail scenario in the schedule-browsing spec;
  - the phone week-overview scenarios on `WeekList`/`DayRow`;
  - `DayAgenda` rendering and navigation callbacks;
  - `WeekGrid` rendering all seven days with the highlighted day.

  E2E: not applicable. Verify that `pnpm test` passes

## 8. Organisms: header, identity, search

- [x] 8.1 Build `ScheduleSearch`: `SearchField` + `Command`, with results from `searchCatalog` grouped under "Jobs" and "Employees", "No matches", and an `onSelect({ type, id })` callback. Verify in `/__playground` with fixture catalogs
- [x] 8.2 Build `EmployeePicker`: a modal `Dialog` titled "Who are you?" containing `SearchField` + `Command` over active employees, plus "Continue without choosing". Verify in `/__playground`
- [x] 8.3 Build `IdentityMenu`, which shows the chosen employee (or "Not set") with "Change" and "Clear" actions. Verify in `/__playground`
- [x] 8.4 Build `AppHeader`, composing `WeekNavigator`, `ScheduleSearch`, `SegmentedControl` (My week / Everyone, rendered only when an employee is chosen), `IdentityMenu` and an active `FilterChip`. Verify in `/__playground` at 360px and 1280px that its arrangement matches `prototype/index.html`
- [x] 8.5 **Tester:** Unit tests:
  - `ScheduleSearch` grouping, no matches and keyboard selection;
  - `EmployeePicker` active-only list, case-insensitive search, and the select and skip callbacks;
  - `IdentityMenu` callbacks and the unset state;
  - `AppHeader` visibility rules and callback forwarding.

  E2E: not applicable. Verify that `pnpm test` passes

## 9. Layouts

- [x] 9.1 Build `AppShell` with a sticky header slot, a main content area and safe-area insets for phones. Verify in `/__playground` at 360px width
- [x] 9.2 Build `DrillDownLayout` (content + bottom `Sheet` slot controlled by `open`/`onClose`) and `SplitPanelLayout` (content + side `Dialog` slot controlled by `open`/`onClose`). Neither imports organisms. Verify in `/__playground` and check that `pnpm lint` reports no layer violations
- [x] 9.3 **Tester:** Unit tests: `AppShell` renders both slots, and both drill-down layouts show slot content when open and fire `onClose` on dismiss. E2E: not applicable. Verify that `pnpm test` passes

## 10. Pages

- [x] 10.1 Build `SchedulePage`. It connects `useScheduleParams`, `useWeekData`, `useIdentity`, `useMode`, `selectDays` and `useMediaQuery`; renders `AppShell` + `AppHeader`; shows loading skeletons, or `ErrorState` with Retry (and no "No jobs" while in error); and renders `PhoneSchedule` or `GridSchedule`. Add `NotFoundPage`, which redirects to `/`, and wire both routes in `App.tsx`. Verify in the dev server (mock mode) that week navigation, Today, the error state (stop mocks) and the 768px layout switch behave as in the schedule-browsing spec
- [x] 10.2 Build `PhoneSchedule`: `WeekList` → `DayAgenda` → `JobDetail` inside `DrillDownLayout`, driven by the `day` and `entry` URL params. Verify in device emulation that drill-down, Back, Saturday → next Sunday, shared `entry` URLs, drag-to-dismiss and swipe direction work
- [x] 10.3 Build `GridSchedule`: `WeekGrid` + `JobDetail` inside `SplitPanelLayout`. A `day` param scrolls to and highlights its column, and selecting a job sets `entry`. Verify at 1280px that clicking a job opens the panel and that Escape and Back close it while the grid stays
- [x] 10.4 Wire My schedule into `SchedulePage`: `EmployeePicker` on first visit and from `IdentityMenu`, the mode toggle, "Not scheduled" for empty days in My week, and the chosen employee highlighted in crews and absences. Verify in the dev server that each my-schedule spec scenario behaves as described
- [x] 10.5 Wire search into `SchedulePage`: selecting a result sets the `job` or `employee` param and shows the `FilterChip`, the filter applies over the full schedule whatever the mode, and clearing it restores the previous mode. Verify in the dev server that each schedule-search spec scenario behaves as described
- [x] 10.6 **Tester:** Unit tests (React Testing Library + MSW + memory router) for the page flows:
  - week navigation and the Today highlight;
  - a 500 followed by a successful Retry;
  - an unknown path redirecting to `/`;
  - the layout switch;
  - phone drill-down with Back and the Saturday → Sunday step;
  - the grid panel closing with Escape;
  - the my-schedule scenarios;
  - the search scenarios, including restoring a filter from the URL.

  Playwright E2E, happy path only, in mock mode:
  - **mobile:** pick an employee → My week shows their jobs → open a day → open a job → the detail shows its crew → Back closes it;
  - **desktop:** the grid shows 7 days → click a job → the side panel opens → Escape closes it;
  - **both:** search a job number → select it → the filter chip shows → clear it.

  Verify that `pnpm test` and `pnpm test:e2e` pass

## 11. Integration and release readiness

- [x] 11.1 Run the full flow against the local backend (`localhost:8083`) with the test data: week, day and job drill-down on a phone viewport, the grid on desktop, identity, My week, and search. Confirm the jobs, names and absences match the API responses
- [x] 11.2 Run an accessibility and responsiveness pass: keyboard-only use of header, search, dialogs and grid; visible focus; tap targets of at least 44px; layout at 360px, 768px and 1280px. Fix issues found and verify with the browser accessibility checker reporting no critical violations
- [x] 11.3 Add the production build configuration (SPA fallback to `index.html`, production `VITE_*` values) and verify that `pnpm lint && pnpm build && pnpm preview` succeeds and serves deep links such as `/?week=2026-11-29&entry=1` correctly
- [x] 11.4 **Tester:** Playwright E2E happy path for deep links: opening `/?week=<week>&entry=<id>` shows that week with the job detail open, on both projects. Then run the complete suite. Verify that `pnpm test` and `pnpm test:e2e` pass

## Workflow follow-up

- Before release: confirm the production schedules and absences endpoints are public and that CORS allows the deployed front-end origin.
- Archive the change after review with `/opsx:archive`.
