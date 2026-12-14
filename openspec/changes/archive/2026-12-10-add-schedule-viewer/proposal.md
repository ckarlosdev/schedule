# Proposal

## Why

The job/employee schedule lives in a backend that only exposes raw IDs. Employees, who mostly use phones, have no quick way to see where they work this week, when they start, who is on their crew, or who is absent. A read-only, mobile-first viewer that joins the schedule with job and employee data answers those questions in a few taps. It also gives office staff a full overview on bigger screens.

## What Changes

- New front-end application (English UI). It is read-only and needs no authentication; it is mobile-first and responsive for tablet and desktop.
- It loads schedules and absences for a date range from the Job Management API, and the job and employee catalogs from the public API gateway. It joins them in the browser.
- A week view runs Sunday to Saturday, with previous, next and "Today" navigation.
- On phones, details open in three levels: week overview (days with job-number chips and an absence indicator), then day detail (job cards with name, start time and crew), then a full job detail sheet (number, name, address, start time, crew count, all crew names with supervisors first, comment). Absences show in the week and day views.
- On tablet and desktop, a seven-column week grid shows job details inline, and a side panel opens the full job detail.
- A one-time "Who are you?" employee picker remembers the choice on the device. It enables a default "My week" mode, and an "Everyone" toggle shows the full schedule.
- One search box finds a job (by number or name) or an employee (by name) and filters the schedule to it.
- The URL holds the selected week, day, job and filters, so links can be shared and the browser back button closes details.
- An optional mock-data mode lets developers work on the UI without the backend.
- Out of scope for this change: month view, "By Employee" matrix view, PWA/offline support, color coding by job type, any editing, and authentication.

## Capabilities

### New Capabilities

- `schedule-data`: Loads schedules, absences, jobs and employees from the backend services, joins them into per-day schedule data, and caches the catalogs. Covers API configuration, date-range rules and error/loading states.
- `schedule-browsing`: The week, day and job-detail views. Covers the Sunday–Saturday week, week navigation, the responsive layouts (phone drill-down and tablet/desktop grid), absence display, and URL-driven view state.
- `my-schedule`: Lets the user pick who they are, remembers the choice on the device, and switches between "My week" and "Everyone".
- `schedule-search`: Finds jobs and employees and filters the schedule to the selected match.

### Modified Capabilities

None. The project has no existing specs.

## Impact

- **New code**: a React + TypeScript + Vite single-page app in this repository. No existing code is affected.
- **APIs consumed (read-only)**:
  - `GET /api/v2/job-management/schedules?from&to` (Job Management service; local `http://localhost:8083` during development, production URL pending public exposure)
  - `GET /api/v2/job-management/absences?from&to`
  - `GET /api/v1/job` and `GET /api/v1/employee` on the public API gateway
- **Backend dependencies**: the production schedules and absences endpoints must be made public, and CORS must allow the deployed front-end origin.
- **Privacy**: with no authentication, anyone who has the URL can see employee names, job addresses and absence types. This follows from the decision to run this version without authentication; revisit it before wider rollout.
- **New dependencies**: React, Vite, TypeScript, Tailwind CSS, TanStack Query, React Router and a date library. For development and testing: Vitest, React Testing Library, MSW and Playwright (end-to-end).
- **Visual reference**: the static dark-theme wireframe in `prototype/index.html`.
