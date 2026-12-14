# my-schedule Specification

## Purpose

Lets an employee see only their own assignments and absences. The application remembers who they are on their device, so they don't have to search the full schedule every time.

## Requirements

### Requirement: Identify the user on first visit
When no employee has been chosen on this device, the application SHALL ask "Who are you?". It SHALL offer a searchable list of active employees and an option to continue without choosing.

#### Scenario: First visit
- **WHEN** a user opens the application on a device where no employee has been chosen
- **THEN** the "Who are you?" picker is shown, listing only employees with status "Active"

#### Scenario: Searching the picker
- **WHEN** the user types "mar" in the picker
- **THEN** only active employees whose first or last name contains "mar", ignoring case, are listed

#### Scenario: Continuing without choosing
- **WHEN** the user chooses to continue without selecting an employee
- **THEN** the full schedule ("Everyone") is shown and the picker is not shown again on this device

### Requirement: Remember the chosen employee
The application SHALL remember the chosen employee on the device across visits. It SHALL let the user change or clear that choice at any time.

#### Scenario: Returning visit
- **WHEN** a user who chose an employee reopens the application on the same device
- **THEN** the picker is not shown and that employee's schedule is shown

#### Scenario: Changing the employee
- **WHEN** the user opens the identity menu and picks a different employee
- **THEN** the "My week" view shows the newly chosen employee's schedule

#### Scenario: Remembered employee no longer active
- **WHEN** the remembered employee is no longer in the employee catalog or is not "Active"
- **THEN** the "Who are you?" picker is shown again

### Requirement: My week mode
When an employee is chosen, the application SHALL default to "My week" mode. In it, each day shows only the jobs whose crew includes that employee, plus that employee's absences.

#### Scenario: Employee assigned on Monday and Tuesday
- **WHEN** the chosen employee is on job 2402 on Monday and on job 2415 on Tuesday, and other jobs are scheduled that week
- **THEN** "My week" shows only job 2402 on Monday and job 2415 on Tuesday

#### Scenario: Employee absent on a day
- **WHEN** the chosen employee has an "Off" absence on Thursday
- **THEN** Thursday shows the absence with its type and comment

#### Scenario: Unscheduled day
- **WHEN** the chosen employee has neither a job nor an absence on Friday
- **THEN** Friday shows "Not scheduled"

### Requirement: Switch between My week and Everyone
The application SHALL let the user switch between "My week" and "Everyone" at any time, and SHALL remember the last mode on the device. The switch SHALL be available only when an employee is chosen.

#### Scenario: Switching to Everyone
- **WHEN** the user in "My week" mode selects "Everyone"
- **THEN** all scheduled jobs and all absences for the week are shown

#### Scenario: Mode remembered
- **WHEN** the user last used "Everyone" mode and reopens the application
- **THEN** the application opens in "Everyone" mode

### Requirement: Highlight the chosen employee
When an employee is chosen, the application SHALL visually highlight that employee's name wherever it appears in crews and absences, in either mode.

#### Scenario: Highlight in Everyone mode
- **WHEN** the user is in "Everyone" mode and opens a job whose crew includes the chosen employee
- **THEN** the chosen employee's name is highlighted in the crew list
