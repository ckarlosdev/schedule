# Design

## Context

Motivation and scope are in proposal.md. Behavior is in `specs/schedule-publication`, `specs/app-branding` and the `specs/schedule-data` delta. This design builds on the archived design of `add-schedule-viewer` (referred to below as "base design") and changes only what is listed here.

Facts checked against the running local service (`http://localhost:8083/api-docs`):

- `GET /api/v2/job-management/published-days?from&to` takes `from` and `to` as `YYYY-MM-DD`; both are required and inclusive. It returns `{ date: "YYYY-MM-DD", publishedAt: ISO date-time, publishedBy: string }[]`. On 2026-12-15 it returned only `2026-12-14` and `2026-12-15`, published by `SYSTEM_FALLBACK`.
- The same controller also has `PUT` and `DELETE /published-days/{date}`. The app never calls them.

Current code that this change touches:

- `useWeekData` joins four queries (schedules, absences, jobs, employees) with the pure `buildWeek`.
- `selectDays` / `filterByJob` / `filterByEmployee` rebuild each `Day` with only `{ date, jobs, absences }`.
- `findEntry` looks up the `entry` parameter in the unfiltered week.
- Theme colors are Tailwind v4 tokens in `src/index.css`. A few dark values are hard-coded outside the tokens:
  - overlays: `bg-black/60`, `bg-black/55`, `bg-black/30`;
  - dark shadows `rgba(0,0,0,0.4–0.6)` in `Command`, `Dialog`, `Sheet`, `IdentityMenu`, `SegmentedControl`;
  - the header's `bg-[rgba(11,14,20,0.86)]`;
  - `color-scheme: dark` in `index.css` and in `index.html`.
- The logo is a 767×251 PNG whose red is `#ED2024`, with black lettering. The icon is a multi-size `.ico`. Both are in `src/assets/`.

## Goals / Non-Goals

**Goals:**
- One place decides what an unpublished day contains, so no layout, mode, filter or link can show its data by accident.
- Theme change mostly through tokens, so components keep their class names.
- The data, mock and E2E flows of the base design keep working unchanged on published days.

**Non-Goals:**
- No dark mode and no theme toggle.
- No display of `publishedAt` / `publishedBy`.
- No redraw of `prototype/index.html` in light colors.
- No change to the document title ("Schedule Quickview").

## Decisions

### 1. Published days are a third ranged query
- `src/api` gets:
  - a `PublishedDayResponse` type (`date`, `publishedAt`, `publishedBy`);
  - a pure `publishedDaysUrl(range)`;
  - `fetchPublishedDays(range, signal)`;
  - `publishedDaysQuery(range)` keyed `['publishedDays', from, to]`.
- The query works like schedules and absences: 60 s `staleTime`, memory only (not persisted), and prefetched for the previous and next weeks once the current week has loaded.
- `useWeekData` adds it to `useQueries`:
  - `days` stays `undefined` until it has data;
  - its error is reported like the others, which gives the error state with "Retry" (the fail-closed rule in the schedule-data delta);
  - `refetch` includes it when it failed.

*Alternatives:*
- A query per day: it would send seven requests a week instead of one.
- Folding the call into the schedules query function: it would hide a separate failure and cache entry, and break the one-query-per-endpoint pattern of the base design (Decision 3).

### 2. `buildWeek` is the single publication gate
- `Day` gains `isPublished: boolean`.
- `buildWeek` takes the week's published dates as a `ReadonlySet<IsoDate>`, as a new argument after `absences`. For a date not in the set it returns `{ date, isPublished: false, jobs: [], absences: [] }` and ignores that date's schedules and absences.
- `useWeekData` builds the set from the response's `date` fields.
- Everything downstream inherits the rule without knowing about publication:
  - `selectDays` (modes and search filters);
  - the job-number chips and absence counts;
  - `findEntry` (a link to an entry on an unpublished day finds nothing and is ignored, as the base design does for unknown entries).
- `filterByJob` and `filterByEmployee` copy the day with a spread (`...day`) instead of rebuilding `{ date, jobs, absences }`, so `isPublished` survives filtering.

*Alternative:* each view could check publication before rendering. That was rejected because it would need checks in at least five places (row, agenda, column, filters, entry lookup), and one missed check would leak unpublished data.

### 3. One notice, shown by the day organisms
- `DayRow`, `DayAgenda` and `DayColumn` read `day.isPublished`. When it is false they render `EmptyState` with the message "Schedule not published yet" and the existing `clock` icon. In `DayRow` it is the `inline` variant.
- In that case they render no chips, absence badge, job cards or absence list, and they ignore `emptyMessage` and `hideEmptyWithAbsences`. The page therefore keeps passing "No jobs" / "Not scheduled" exactly as today.
- In `DayAgenda` the subtitle shows only the date (for example "December 17, 2026"), without the "· N jobs" count, so an unpublished day does not read as a day with no work.
- The `DayRow` accessible name becomes, for example, "Thursday, December 17: Schedule not published yet".
- An unpublished row stays tappable and opens its day view. Day stepping, swipes and the Today highlight are unchanged.
- The message is one exported constant, so the organisms, the playground and the tests use the same text.
- `WeekList` and `WeekGrid` only pass `Day`s through, so they need no new props.

### 4. Mock fixture: a publication horizon
- `Fixture` gains `publishedDays: PublishedDayResponse[]`.
- Every date of the three fixture weeks is published except the **Thursday, Friday and Saturday of the next week**. Those days keep their schedules and absences in the fixture, so the gate is exercised.
- This mimics the real workflow, where the office publishes up to a horizon.
- It leaves the scripted scenarios the E2E suite relies on untouched: Maria's current-week Monday, Tuesday and Thursday, and the next week's Monday deep link.
- `FIXTURE_REFS` gains the unpublished dates (relative to today) for tests.
- The MSW handlers serve `published-days` with the existing `ranged()` helper: inclusive `from`/`to`, and 400 without them.
- `publishedAt` is a fixed time on the evening before the day, and `publishedBy` is `"office"`.

### 5. Light theme through the existing tokens
Token names stay the same, so no component class changes for color. The new values are below. Contrast was computed with the WCAG formula against `surface` (#ffffff) and `surface-2` (#f0f2f5).

| Token | Dark (old) | Light (new) | Notes |
|---|---|---|---|
| `bg` | #0b0e14 | #f5f6f8 | page background |
| `surface` | #121722 | #ffffff | cards, header, panels |
| `surface-2` | #182030 | #f0f2f5 | buttons, crew rows |
| `surface-3` | #212b42 | #e5e8ee | hover, active segment |
| `border` | #263049 | #dde1e8 | |
| `text` | #e7ebf3 | #151922 | 17.6:1 |
| `muted` | #8a94ab | #535b6b | 6.8:1 |
| `faint` | #7e88a0 | #5f6777 | ≥ 4.5:1 on bg, surface and surface-2 |
| `accent` | #7aa2ff | #c8161d | brand red darkened for text use: 5.9:1. The logo's #ED2024 is only 4.3:1 on white |
| `accent-soft` | blue 14% | rgba(237, 32, 36, 0.10) | |
| `today` | #4fd1c5 | #096b63 | teal |
| `today-soft` | | rgba(13, 148, 136, 0.12) | |
| `me-highlight` | #f6c453 | #8a5300 | amber-brown text on an amber tint |
| `me-highlight-soft` | | rgba(242, 174, 26, 0.18) | |
| `absence` | #ff7a90 | #b13c0b | orange, distinct from the accent red |
| `absence-soft` | | rgba(234, 88, 12, 0.12) | |
| `supervisor` | #b794f6 | #7034d6 | purple |
| `supervisor-soft` | | rgba(124, 58, 237, 0.12) | |

Two tokens are added for the values that are hard-coded today:

| Token | Value | Use |
|---|---|---|
| `--color-scrim` | rgba(16, 24, 40, 0.45) | overlays: `Dialog` modal, `Sheet`; the side `Dialog` uses `bg-scrim/50` |
| `--color-shadow` | rgba(16, 24, 40, 0.14) | the elevated shadows in `Command`, `Dialog`, `Sheet`, `IdentityMenu`, `SegmentedControl` |

- The header uses `bg-surface/85` with the existing blur.
- The prototype stays the reference for layout and spacing, but no longer for colors (this supersedes the "dark only" paragraph of base design Decision 8).
- `ErrorState` keeps its absence-tinted styling, which now reads as an orange warning.
- If a measured pair in a real component falls below 4.5:1 (for example `faint` on `surface-3`, or a text token on its own soft tint), the shade of that **token** is darkened. The fix never goes into a per-component override. A token's final value is recorded in `index.css`.

*Alternative:* the brand red #ED2024 as is. It fails 4.5:1 for text and focus rings on white, so the accent uses a darker shade of the same hue.

### 6. `color-scheme: light` everywhere
- `index.css` sets `color-scheme: light`.
- `index.html` gets `<meta name="color-scheme" content="light">` and `<meta name="theme-color" content="#ffffff">`, so the phone's browser bar matches the header.
- No `prefers-color-scheme` rules are added.

### 7. Logo in `AppHeader`; static assets importable by components
- `AppHeader` imports `src/assets/hmbLogo.png` and renders it inside the existing `h1`:
  - `<img alt="HM Brandt Demolition" width={767} height={251}>`, followed by a visually hidden " Schedule", which gives the accessible name "HM Brandt Demolition Schedule";
  - height `h-8` on phones and `md:h-9` from 768px, `w-auto`;
  - the intrinsic size keeps the layout from shifting while the image loads.
- The gradient mark and the visible "Schedule" text are removed.
- The import table of base design Decision 6 gains one row: **any component level may import static files from `src/assets/`**. Assets carry no behavior or data, so they do not break the presentational rule. ESLint already allows these imports, so no lint change is needed.

*Alternative:* the page could pass a `logoSrc` prop. That would add a prop that only ever has one value, only to satisfy a rule meant for behavior, not for images.

### 8. Favicon processed by Vite
- `index.html` gets `<link rel="icon" href="/src/assets/hmbrandicono.ico" />`. Vite processes `<link href>` in `index.html`: it emits the file with a hash under `assets/` and prefixes the configured `base`.
- The same markup therefore works in dev, in `pnpm build` (`/`) and in `pnpm build:pages` (`/schedule/`).
- Verify it by checking the `href` in `dist/index.html` after `pnpm build:pages`.

*Alternative:* copying the file to `public/favicon.ico` would need `%BASE_URL%` in the href and would leave two copies of the icon.

## Risks / Trade-offs

- **[Risk] Production gateway does not expose `published-days` yet.** → It would answer 401/404 and the whole app would show the error state (fail closed). This is a release blocker next to the existing ones (schedules and absences public, CORS for the deployed origin). Check it before deploying.
- **[Risk] Backend publication lags behind the office.** → Employees see "Schedule not published yet" until the day is published. This is intended. Data refreshes in the background every 60 s on focus and navigation, so a newly published day appears without a reload.
- **[Trade-off] One more request per week.** → It is small and runs in parallel with schedules and absences, and neighbouring weeks are prefetched. A failure blocks the whole week, which is the approved fail-closed behavior.
- **[Risk] Existing tests assume every day shows data and the old header brand.** → Fixture days in the scripted scenarios stay published (Decision 4). The Tester updates the header, `buildWeek` and filter tests in their groups.
- **[Risk] Colors chosen on paper.** → The final contrast pass uses `@axe-core/playwright` (already a dev dependency) on the main views. Tokens are tuned per Decision 5 if anything fails.

## Migration Plan

- This is a static front-end change. Deploy with `pnpm deploy` (GitHub Pages) once the gateway exposes `published-days`.
- Rollback is redeploying the previous build.
- No stored data changes: catalogs in `localStorage` keep their keys, and published days are not persisted.
