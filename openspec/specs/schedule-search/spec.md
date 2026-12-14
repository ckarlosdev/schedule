# schedule-search Specification

## Purpose

Lets users quickly locate a specific job or employee and narrow the schedule down to it, across the weeks they browse.

## Requirements

### Requirement: Unified search suggestions
The application SHALL provide one search field. As the user types, it SHALL suggest matching jobs and active employees, grouped under "Jobs" and "Employees". Job matches use number or name; employee matches use first name, last name or full name (first and last name together). Matching ignores case.

#### Scenario: Searching by job number
- **WHEN** the user types "240"
- **THEN** jobs whose number contains "240" are suggested under "Jobs"

#### Scenario: Searching by name
- **WHEN** the user types "smith"
- **THEN** jobs whose name contains "smith" are suggested under "Jobs" and active employees whose name contains "smith" are suggested under "Employees"

#### Scenario: No matches
- **WHEN** the typed text matches no job and no active employee
- **THEN** the suggestions show "No matches"

### Requirement: Filter by job
Selecting a job suggestion SHALL filter the schedule to only that job's entries, together with the dates they occur on. The filter SHALL persist while the user navigates between weeks.

#### Scenario: Job filter applied
- **WHEN** the user selects job 2402 from the suggestions
- **THEN** only entries for job 2402 are shown in the displayed week
- **AND** absences are hidden

#### Scenario: Job filter across weeks
- **WHEN** a job filter is active and the user moves to the next week
- **THEN** the next week shows only entries for that job, or "No jobs" on days without it

### Requirement: Filter by employee
Selecting an employee suggestion SHALL filter the schedule to the jobs whose crew includes that employee, plus that employee's absences. The filter SHALL persist while the user navigates between weeks.

#### Scenario: Employee filter applied
- **WHEN** the user selects an employee from the suggestions
- **THEN** each day shows only jobs whose crew includes that employee and that employee's absences
- **AND** the employee's name is highlighted in those crews

### Requirement: Search filter takes precedence over My week
While a search filter is active, it SHALL apply to the full schedule, whatever the "My week" or "Everyone" mode. Clearing the filter SHALL restore the previous mode.

#### Scenario: Searching while in My week
- **WHEN** the user is in "My week" mode and selects job 2415, on which they are not assigned
- **THEN** all entries for job 2415 are shown
- **AND** clearing the filter returns to "My week"

### Requirement: Visible and clearable active filter
An active filter SHALL be shown as a labeled chip that the user can clear in one action. The active filter SHALL be reflected in the URL.

#### Scenario: Clearing the filter
- **WHEN** a filter chip "Job 2402" is shown and the user clears it
- **THEN** the unfiltered schedule for the current mode is shown

#### Scenario: Filter restored from URL
- **WHEN** a user opens a URL that includes an employee filter
- **THEN** the schedule opens with that employee filter applied and its chip shown
