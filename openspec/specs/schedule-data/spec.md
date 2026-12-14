# schedule-data Specification

## Purpose

Provides the schedule data every view relies on. It loads schedules, absences, jobs and employees from the backend services and joins them into readable per-day schedule information.

## Requirements

### Requirement: Load schedules and absences for the visible date range
The system SHALL request schedules and absences for exactly the dates the user is viewing. It SHALL send `from` and `to` as `YYYY-MM-DD` calendar dates, and both bounds are inclusive. For a week view, `from` is the Sunday and `to` is the Saturday of that week.

#### Scenario: Viewing the week of Nov 29, 2026
- **WHEN** the user views the week starting Sunday 2026-11-29
- **THEN** the system requests schedules and absences with `from=2026-11-29` and `to=2026-12-05`

#### Scenario: Returning to a week already loaded
- **WHEN** the user navigates away from a week and back within the same session
- **THEN** the system shows the previously loaded data immediately and refreshes it in the background

### Requirement: Load job and employee catalogs
The system SHALL load the full job catalog and the full employee catalog from the API gateway. It SHALL use them to resolve the job and employee IDs referenced by schedules and absences.

#### Scenario: Catalogs loaded on startup
- **WHEN** the application starts
- **THEN** the system requests the job catalog and the employee catalog

### Requirement: Persist catalogs on the device
The system SHALL keep the most recently loaded job and employee catalogs on the device. On later visits it SHALL render with the stored catalogs right away. When the stored copies are more than 1 hour old, it SHALL fetch fresh copies in the background.

#### Scenario: Second visit with a slow gateway
- **WHEN** the user opens the application again and the gateway takes several seconds to respond
- **THEN** jobs and employees are displayed using the stored catalogs without waiting for the gateway
- **AND** the display updates when the fresh catalogs arrive

### Requirement: Resolve job details for each schedule entry
For each schedule entry, the system SHALL resolve the job number, job name and job address through the job ID. The job number shown to users SHALL be the job's `number`, never its internal ID.

#### Scenario: Known job
- **WHEN** a schedule entry has `jobsId` 157 and the job catalog maps 157 to number "2559" and name "Smith Residence"
- **THEN** the entry is shown as job "2559 - Smith Residence" with that job's address

#### Scenario: Job missing from the catalog
- **WHEN** a schedule entry references a job ID that is not in the job catalog
- **THEN** the entry is still shown, labeled "Unknown job" with its internal ID, and is not dropped

### Requirement: Resolve employee names
The system SHALL resolve each employee ID in schedules and absences to the employee's first and last name. It SHALL display assigned employees whatever their employment status.

#### Scenario: Terminated employee in an old schedule
- **WHEN** a schedule entry includes an employee whose status is "Terminated"
- **THEN** that employee's name is shown in the crew

#### Scenario: Employee missing from the catalog
- **WHEN** a schedule entry or absence references an employee ID that is not in the employee catalog
- **THEN** the system shows "Employee #<id>" in place of the name

### Requirement: Preserve calendar dates
The system SHALL treat schedule and absence dates as calendar dates in the user's local calendar. A date SHALL never shift to another day because of time-zone conversion.

#### Scenario: Date near midnight UTC
- **WHEN** a schedule entry has date "2026-11-17" and the device is in a time zone behind UTC
- **THEN** the entry appears on Tuesday, November 17, 2026

### Requirement: Order jobs within a day
Within a day, the system SHALL order jobs by start time, earliest first, then by job number.

#### Scenario: Two jobs with different start times
- **WHEN** a day has job 2410 at 09:00 and job 2402 at 07:00
- **THEN** job 2402 is listed before job 2410

### Requirement: Display start times in 12-hour format
The system SHALL display schedule start times in 12-hour format with AM/PM.

#### Scenario: Morning start time
- **WHEN** a schedule entry has start time "08:30:00"
- **THEN** it is displayed as "8:30 AM"

### Requirement: Show loading and error states
While data for the visible range is loading, the system SHALL show a loading indicator. If a request fails, it SHALL show an error message with a "Retry" action instead of an empty schedule.

#### Scenario: Backend unreachable
- **WHEN** the schedules request fails
- **THEN** the view shows an error message and a "Retry" button
- **AND** the view does not show "No jobs" for the affected days

#### Scenario: Retry after failure
- **WHEN** the user presses "Retry" and the request succeeds
- **THEN** the schedule for the visible range is displayed

### Requirement: Configurable service endpoints
The base URLs of the Job Management service and of the API gateway SHALL be set through deployment configuration, without code changes.

#### Scenario: Switching from local to production backend
- **WHEN** the application is built with the production URL as the Job Management base URL
- **THEN** schedules and absences are requested from the production service

### Requirement: Mock data mode for development
The system SHALL offer a development mode that serves realistic sample schedules, absences, jobs and employees without contacting any backend.

#### Scenario: Running without a backend
- **WHEN** a developer starts the application in mock data mode
- **THEN** every view shows sample data and no network requests are made to the backend services
