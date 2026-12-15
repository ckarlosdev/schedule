# Spec Delta

## Purpose

Decides which days' schedules employees may see. Only days the office has published show their jobs and absences. Unpublished days stay in the week, marked as not published yet, in every layout, mode and filter.

## ADDED Requirements

### Requirement: Show schedule data only on published days
A day SHALL show its jobs and absences only when the Job Management service reports that date as published. A day that is not published SHALL show no jobs and no absences, even when schedules or absences exist for that date.

#### Scenario: Partially published week
- **WHEN** the displayed week has jobs and absences on Monday, Tuesday and Wednesday, and only Monday and Tuesday are published
- **THEN** Monday and Tuesday show their jobs and absences
- **AND** Wednesday shows no jobs and no absences

#### Scenario: Fully published week
- **WHEN** every day of the displayed week is published
- **THEN** every day shows its jobs and absences as before

#### Scenario: Nothing published
- **WHEN** no day of the displayed week is published
- **THEN** all seven days are listed, and none shows jobs or absences

### Requirement: Unpublished day notice
An unpublished day SHALL stay in the Sunday-to-Saturday week. In place of its jobs and absences it SHALL show the notice "Schedule not published yet". The notice replaces "No jobs" and "Not scheduled" for that day.

#### Scenario: Phone week overview
- **WHEN** Thursday is not published and the user views the week on a phone
- **THEN** the Thursday row shows "Schedule not published yet" instead of job chips, an absence count or "No jobs"

#### Scenario: Phone day view
- **WHEN** the user opens the day view of an unpublished Thursday
- **THEN** the day view shows "Schedule not published yet" and no job cards or absences
- **AND** the controls to move to the previous and next day still work

#### Scenario: Desktop week grid
- **WHEN** Thursday is not published and the user views the week on a 1280px-wide screen
- **THEN** the Thursday column shows "Schedule not published yet" and no job cards or absences

#### Scenario: Today not published
- **WHEN** today is not published
- **THEN** today is still highlighted and labeled "Today", and it shows "Schedule not published yet"

### Requirement: Unpublished days in modes and filters
"My week" mode, the job filter and the employee filter SHALL never show entries from an unpublished day. In those views an unpublished day SHALL show "Schedule not published yet", not "No jobs" or "Not scheduled".

#### Scenario: My week with an assignment on an unpublished day
- **WHEN** the chosen employee is on a job on Thursday and Thursday is not published
- **THEN** "My week" does not show that job, and Thursday shows "Schedule not published yet"

#### Scenario: Job filter across a partially published week
- **WHEN** a job filter is active and the job is scheduled on Monday (published) and Friday (not published)
- **THEN** Monday shows the job's entry
- **AND** Friday shows "Schedule not published yet"

### Requirement: Links to entries on unpublished days
An `entry` in the URL that belongs to an unpublished day SHALL be treated like an entry that is not scheduled in that week. The application SHALL show the requested week without the job detail and without an error page.

#### Scenario: Shared link to a job on an unpublished day
- **WHEN** a user opens a link to a job entry whose day is not published
- **THEN** the week of that link is displayed and no job detail opens

### Requirement: Publication status is read-only
The application SHALL only read publication status. It SHALL never publish or unpublish a day.

#### Scenario: Browsing the schedule
- **WHEN** the user browses weeks, days and jobs in any mode
- **THEN** the application sends only read (GET) requests to the published-days endpoint
