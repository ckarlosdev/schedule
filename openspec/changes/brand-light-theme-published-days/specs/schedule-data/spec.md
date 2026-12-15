# Spec Delta

## MODIFIED Requirements

### Requirement: Load schedules and absences for the visible date range
The system SHALL request schedules, absences and published days for exactly the dates the user is viewing. It SHALL send `from` and `to` as `YYYY-MM-DD` calendar dates, and both bounds are inclusive. For a week view, `from` is the Sunday and `to` is the Saturday of that week.

#### Scenario: Viewing the week of Nov 29, 2026
- **WHEN** the user views the week starting Sunday 2026-11-29
- **THEN** the system requests schedules, absences and published days with `from=2026-11-29` and `to=2026-12-05`

#### Scenario: Returning to a week already loaded
- **WHEN** the user navigates away from a week and back within the same session
- **THEN** the system shows the previously loaded data immediately and refreshes it in the background

#### Scenario: Day published while the week is loaded
- **WHEN** a day of a loaded week is published after it was loaded, and the background refresh of that week completes
- **THEN** the day shows its jobs and absences without a page reload

### Requirement: Show loading and error states
While data for the visible range is loading, the system SHALL show a loading indicator. If a request fails, it SHALL show an error message with a "Retry" action instead of an empty schedule. This includes the published-days request: the system SHALL never show a day's jobs or absences without confirming that the day is published.

#### Scenario: Backend unreachable
- **WHEN** the schedules request fails
- **THEN** the view shows an error message and a "Retry" button
- **AND** the view does not show "No jobs" for the affected days

#### Scenario: Published days unavailable
- **WHEN** the schedules and absences requests succeed but the published-days request fails
- **THEN** the view shows an error message and a "Retry" button
- **AND** no day shows jobs, absences, "No jobs" or "Schedule not published yet"

#### Scenario: Retry after failure
- **WHEN** the user presses "Retry" and the request succeeds
- **THEN** the schedule for the visible range is displayed

### Requirement: Configurable service endpoints
The base URLs of the Job Management service and of the API gateway SHALL be set through deployment configuration, without code changes.

#### Scenario: Switching from local to production backend
- **WHEN** the application is built with the production URL as the Job Management base URL
- **THEN** schedules, absences and published days are requested from the production service

### Requirement: Mock data mode for development
The system SHALL offer a development mode that serves realistic sample schedules, absences, published days, jobs and employees without contacting any backend. The sample data SHALL include unpublished days that have schedules and absences, so the unpublished-day notice can be seen.

#### Scenario: Running without a backend
- **WHEN** a developer starts the application in mock data mode
- **THEN** every view shows sample data and no network requests are made to the backend services

#### Scenario: Unpublished days in mock mode
- **WHEN** a developer views the next week in mock data mode
- **THEN** at least one day of that week shows "Schedule not published yet"
