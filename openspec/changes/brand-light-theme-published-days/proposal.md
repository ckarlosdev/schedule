# Proposal

## Why

The first version of Schedule Quickview shows every scheduled day as soon as it exists in the Job Management service, including days the office is still working on. The backend now records which days are approved for viewing, through the new `published-days` endpoint, so employees should see only published schedules. In the same release the app should carry the company's identity (HM Brandt Demolition logo and icon), and the dark theme, which employees did not like, is replaced by a light one.

## What Changes

- **Published days.** The app loads the published days of the visible week from `GET /api/v2/job-management/published-days?from&to` (both bounds required and inclusive; read-only, so `PUT`/`DELETE` on that path are never called). A day that is not published:
  - stays in the Sunday–Saturday week;
  - shows the notice "Schedule not published yet";
  - shows no jobs and no absences in any layout, mode or search filter;
  - cannot be reached through a shared job link (the `entry` is ignored).
- **Fail closed.** If the published-days request fails, the app shows the existing error state with "Retry". It never shows a day's data without confirming that the day is published.
- **Mock mode.** The fixture serves published days too. Some days are unpublished, so the notice can be seen without a backend.
- **Branding.**
  - The HM Brandt Demolition logo replaces the gradient mark and the "Schedule" text in the header. The page heading keeps an accessible name.
  - The HM Brandt icon becomes the browser tab icon, also under the GitHub Pages base path `/schedule/`.
- **BREAKING (visual): light theme.** The dark-only theme is replaced by a light-only theme:
  - the accent is the brand red from the logo;
  - absences move from red/pink to orange, so they are not mistaken for the accent;
  - all text colors keep a WCAG AA contrast of at least 4.5:1.

  The prototype stays the reference for layout and spacing, but no longer for colors.

## Capabilities

### New Capabilities
- `schedule-publication`: which days' schedules may be shown (published days), how unpublished days appear in every layout, mode and filter, links to entries on unpublished days, and read-only access to publication status.
- `app-branding`: company identity and look: the header logo, the browser tab icon and the light color scheme.

### Modified Capabilities
- `schedule-data`: the visible-range requests now include published days; the loading and error states cover that request (fail closed); the configurable Job Management base URL also serves published days; mock mode serves published days, including unpublished ones.

## Impact

- **API**: one new read-only request per visible week, `GET {VITE_JOB_MANAGEMENT_URL}/api/v2/job-management/published-days?from&to`, returning `{ date, publishedAt, publishedBy }[]`. Its neighbour weeks are prefetched like schedules and absences.
- **Code**:
  - `src/api` (type, fetcher, query);
  - `src/hooks/useWeekData.ts`;
  - `src/lib/buildWeek.ts` and the `Day` type in `src/lib/schedule.ts`;
  - the day organisms (`DayRow`, `DayAgenda`, `DayColumn`) and their parents (`WeekList`, `WeekGrid`);
  - `AppHeader`;
  - the MSW fixture and handlers;
  - `src/index.css` tokens and the hard-coded dark values in atoms, molecules and organisms;
  - `index.html` (icon, `color-scheme`).
- **Tests**: existing unit and E2E tests that assume every day is shown, or that check colors and the header brand, need updating by the Tester.
- **Release**: blocked until the production gateway exposes `published-days` publicly with CORS for the deployed origin, like schedules and absences.
- **Dependencies**: none added.
