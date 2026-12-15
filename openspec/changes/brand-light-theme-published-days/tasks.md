# Tasks

Each group follows the cycle in `CLAUDE.md`:

1. The `coder` subagent implements the group's development tasks.
2. Carlos reviews them.
3. After approval, the `tester` subagent completes the group's final **Tester** task: unit tests, plus Playwright E2E happy paths where the group has a user flow, and updates to existing tests that the group's behavior changes.

Development tasks are verified by `pnpm typecheck`, `pnpm lint`, `pnpm build` and visual review, never by writing tests.

## 1. Branding and light theme

- [x] 1.1 Replace the theme tokens in `src/index.css` with the light values of design.md Decision 5:
  - add the `scrim` and `shadow` tokens;
  - set `color-scheme: light`;
  - update the header comment, which still says the tokens come from the dark prototype.

  Verify that `pnpm build` succeeds and that `pnpm dev:mock` renders the week on a light background.
- [x] 1.2 Replace the hard-coded dark values listed in design.md (Context and Decision 5):
  - overlays in `Dialog` and `Sheet` → `scrim`;
  - shadows in `Command`, `Dialog`, `Sheet`, `IdentityMenu` and `SegmentedControl` → `shadow`;
  - the `AppHeader` background → `bg-surface/85`.

  Verify that `grep -rnE "rgba\(0, ?0, ?0|bg-black|rgba\(11, ?14, ?20" src --include=*.tsx` (outside tests) finds nothing, and that the picker, the job sheet, the side panel and the search popup look right in `/__playground`.
- [x] 1.3 Update `index.html` (design.md Decisions 6 and 8):
  - `color-scheme` light;
  - `theme-color` `#ffffff`;
  - `<link rel="icon" href="/src/assets/hmbrandicono.ico" />`.

  Verify that the tab shows the HM Brandt icon in `pnpm dev:mock`, and that after `pnpm build:pages` the icon `href` in `dist/index.html` starts with `/schedule/assets/`.
- [x] 1.4 Replace the brand in `AppHeader` with the logo (design.md Decision 7):
  - an `<img>` of `src/assets/hmbLogo.png` with `alt="HM Brandt Demolition"`, intrinsic `width`/`height`, `h-8` on phones and `md:h-9` from 768px;
  - a visually hidden " Schedule" inside the `h1`;
  - the gradient mark and the visible text removed.

  Add the "static assets" row to the import-rule note where Decision 6 is referenced in code comments. Verify at 360px, 768px and 1280px in `/__playground` and in `pnpm dev:mock` that the logo is undistorted, does not push the identity menu out of its row, and that `pnpm lint` passes.
- [x] 1.5 Run a visual contrast check of the main views in `pnpm dev:mock`: week list, day view, job detail, grid, picker and header, with a chosen employee so highlights show. Use the browser's accessibility/contrast checker. Darken any failing **token** as design.md Decision 5 describes, never with a per-component override. Verify that no text pair below 4.5:1 remains in the checker.
- [x] 1.6 **Tester:**
  - Unit tests: `AppHeader` renders the logo image with alt "HM Brandt Demolition", and its level-one heading has the accessible name "HM Brandt Demolition Schedule". Update any existing header test that expects the old "Schedule" text or the gradient mark.
  - E2E (both projects, mock mode): the header logo is visible, and an `@axe-core/playwright` scan of the week view and of an open job detail reports no `color-contrast` violations.

  Verify that `pnpm test` and `pnpm test:e2e` pass.

## 2. Published days: data layer and mock data

- [x] 2.1 Add the following to `src/api` (design.md Decision 1):
  - the `PublishedDayResponse` type;
  - `publishedDaysUrl(range)`;
  - `fetchPublishedDays(range, signal)`;
  - `publishedDaysQuery(range)` keyed `['publishedDays', from, to]`, with 60 s `staleTime` and not persisted.

  Verify that `pnpm typecheck` passes and that calling `fetchPublishedDays` from the dev-server console against `localhost:8083` returns the published dates.
- [x] 2.2 Add `isPublished` to `Day` and the published-dates set argument to `buildWeek`. Unpublished days get empty `jobs` and `absences` (design.md Decision 2). Make `filterByJob` and `filterByEmployee` keep `isPublished` by spreading the day. Verify that `pnpm typecheck` passes.
- [x] 2.3 Wire the query into `useWeekData`:
  - include it in `useQueries`, `days`, `isLoading`, `error` and `refetch`;
  - prefetch the previous and next weeks' published days alongside schedules and absences.

  Verify in `pnpm dev` against `localhost:8083` (where only 2026-12-14 and 2026-12-15 are published) that the week of Dec 13–19 requests `published-days?from=2026-12-13&to=2026-12-19`, and that only Monday 14 and Tuesday 15 can show jobs.
- [x] 2.4 Extend the fixture and the MSW handlers (design.md Decision 4):
  - `publishedDays` for every fixture date except next week's Thursday, Friday and Saturday;
  - those dates exposed in `FIXTURE_REFS`;
  - a `published-days` handler through `ranged()` (inclusive `from`/`to`, 400 without them).

  Verify that with the backend stopped and `pnpm dev:mock`, a console `fetch` of next week's published days omits Thursday to Saturday and that a request without `from`/`to` returns 400.
- [x] 2.5 Update `README.md`:
  - add `published-days` to the endpoints the app reads;
  - note that mock mode leaves next week's Thursday to Saturday unpublished;
  - add the gateway exposure of `published-days` to the release prerequisites.

  Verify by reading the rendered README.
- [x] 2.6 **Tester:** Unit tests:
  - the `publishedDaysUrl` building;
  - `buildWeek`: an unpublished day has `isPublished: false` and no jobs or absences even when records exist, a published day is unchanged, and nothing published gives seven empty unpublished days;
  - `filterByJob`, `filterByEmployee` and `selectDays` keep `isPublished`;
  - `useWeekData`: it requests the published-days range, `days` waits for it, a published-days 500 yields `error` and no `days`, and `refetch` recovers;
  - the fixture's unpublished dates and the handler's range filter and 400.

  Update existing `buildWeek`, filter, fixture and handler tests for the new argument and field. E2E: not applicable (no visible change yet). Verify that `pnpm test` passes.

## 3. Unpublished-day presentation

- [x] 3.1 Add the exported notice constant "Schedule not published yet". Make `DayRow`, `DayAgenda` and `DayColumn` render it as described in design.md Decision 3:
  - `EmptyState` with the `clock` icon; `inline` in `DayRow`;
  - no chips, badge, cards or absences;
  - the `DayAgenda` subtitle without the "· N jobs" count;
  - `emptyMessage` and `hideEmptyWithAbsences` ignored;
  - the row's accessible name ending in ": Schedule not published yet".

  Verify that `pnpm typecheck` and `pnpm lint` pass.
- [x] 3.2 Add unpublished-day demos to `/__playground`: an unpublished `DayRow`, `DayAgenda` and `DayColumn`, plus a `WeekList` and a `WeekGrid` with a partially published week. Verify visually at 360px and 1280px.
- [x] 3.3 Check the page flows in `pnpm dev:mock` against the schedule-publication spec:
  - next week's Thursday to Saturday show the notice in the phone overview, the day view and the grid, in "Everyone", in "My week", and with a job and an employee filter;
  - day stepping through those days works;
  - a URL with an `entry` from one of those days opens the week without a detail.

  Fix anything that does not match. Verify that each spec scenario behaves as described.
- [x] 3.4 **Tester:**
  - Unit tests:
    - the three organisms in their unpublished state (notice shown, nothing else, empty messages ignored, `DayRow` accessible name);
    - `SchedulePage` flows with MSW: a partially published week in Everyone, My week, job filter and employee filter; the unpublished Today still highlighted; an `entry` on an unpublished day opens no detail; a published-days 500 shows the error state with no notice, and Retry recovers.
  - E2E happy path (both projects, mock mode): go to next week; Thursday shows "Schedule not published yet"; Monday still shows its jobs.

  Verify that `pnpm test` and `pnpm test:e2e` pass.

## 4. Integration and release readiness

- [ ] 4.1 Run the full flow against the local backend (`localhost:8083`) on phone and desktop viewports. Confirm that only the days returned by `published-days` show jobs and absences, that the other days show the notice, and that publishing or unpublishing a day in the backend is reflected after a background refresh (spec scenario "Day published while the week is loaded").
- [ ] 4.2 Run `pnpm lint && pnpm build:pages`, serve `dist/` under `/schedule/`, and verify that the logo, the favicon, the light theme and deep links such as `/schedule/?week=<week>&entry=<id>` work.
- [ ] 4.3 **Tester:** Run the complete suite. Verify that `pnpm test` and `pnpm test:e2e` pass.

## Workflow follow-up

- Before release: confirm that the production gateway exposes `GET /api/v2/job-management/published-days` publicly, with CORS for the deployed origin, in addition to the existing schedules and absences blockers.
- Archive the change after review with `/opsx:archive`.
