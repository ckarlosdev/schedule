# schedule-browsing Specification

## Purpose

Lets people browse the job schedule week by week. Phones get a tap-to-drill-down layout (week, then day, then job). Tablets and desktops get an at-a-glance grid with the same details.

## Requirements

### Requirement: Sunday-to-Saturday week
The schedule SHALL be organized in weeks that start on Sunday and end on Saturday. When no week is specified, the application SHALL open on the week that contains today.

#### Scenario: Opening the app on a Wednesday
- **WHEN** the user opens the application on Wednesday, December 2, 2026 with no week in the URL
- **THEN** the week of Sunday, November 29 to Saturday, December 5, 2026 is displayed

#### Scenario: Today is highlighted
- **WHEN** the displayed week contains today
- **THEN** today's day is visually highlighted and labeled "Today"

### Requirement: Week navigation
The system SHALL provide controls to go to the previous week, the next week and the current week ("Today"). It SHALL show the displayed date range in the header.

#### Scenario: Next week
- **WHEN** the user is viewing Nov 29 - Dec 5, 2026 and activates "next week"
- **THEN** the week of Dec 6 - Dec 12, 2026 is displayed and the header reads that range

#### Scenario: Back to today
- **WHEN** the user is viewing a week that does not contain today and activates "Today"
- **THEN** the week containing today is displayed

### Requirement: Phone week overview
On narrow screens (below 768px wide), the week view SHALL list the seven days vertically. Each day SHALL show its weekday and date, a chip for each scheduled job's number in day order, and the number of absences that day when there are any.

#### Scenario: Day with jobs and absences
- **WHEN** Monday has jobs 2402 and 2415 and two absences
- **THEN** the Monday row shows chips "2402" and "2415" and an indicator of 2 absences

#### Scenario: Day without jobs
- **WHEN** Sunday has no scheduled jobs
- **THEN** the Sunday row shows "No jobs"

### Requirement: Phone day view
On narrow screens, selecting a day SHALL open that day's view. It SHALL show a card for each job (number, name, start time, crew names) and a list of that day's absences.

#### Scenario: Opening a day
- **WHEN** the user taps Monday in the week overview
- **THEN** the Monday day view lists each job with its number, name, start time and crew names
- **AND** it lists each absence with the employee name, absence type and absence comment

#### Scenario: Large crew on a card
- **WHEN** a job's crew has more names than fit on the card
- **THEN** the card shows the first names followed by "+N" for the remaining count

#### Scenario: Moving between days
- **WHEN** the user is on the Saturday day view and moves to the next day
- **THEN** the following Sunday's day view is shown and the displayed week advances accordingly

### Requirement: Job detail
Selecting a job SHALL open its full detail: job number, job name, job address, date, start time, crew count, every crew member's name, and the schedule comment. Supervisors SHALL be listed first, then the rest alphabetically by first name and then last name, each with their title.

#### Scenario: Full job detail
- **WHEN** the user selects job 2402 on Monday
- **THEN** the detail shows the job number, name, address, date, start time, the number of crew members and all their names with titles, supervisors first
- **AND** the detail shows the schedule comment

#### Scenario: Empty comment
- **WHEN** the schedule entry has an empty comment
- **THEN** the comment section is not shown

#### Scenario: No crew assigned
- **WHEN** the schedule entry has no employees
- **THEN** the detail shows "No crew assigned" and a crew count of 0

#### Scenario: Opening the address in maps
- **WHEN** the user activates the job address
- **THEN** the device's maps application or a map website opens a search for that address

### Requirement: Job detail presentation by screen size
On narrow screens, job detail SHALL open as a sheet that slides up from the bottom. On wider screens (768px and above), it SHALL open as a side panel next to the week grid. Both SHALL be dismissible.

#### Scenario: Closing the sheet on a phone
- **WHEN** the job detail sheet is open on a phone and the user swipes it down, taps outside it, or uses the close control
- **THEN** the sheet closes and the previous view is shown unchanged

### Requirement: Tablet and desktop week grid
On screens 768px wide or wider, the week view SHALL show seven columns, Sunday to Saturday. Each column SHALL list that day's jobs with number, name, start time and crew names, followed by that day's absences, without extra taps.

#### Scenario: Desktop overview
- **WHEN** the user opens the application on a 1280px-wide screen
- **THEN** all seven days are visible side by side with job numbers, names, start times, crew names and absences

### Requirement: View state in the URL
The displayed week, the selected day and the selected job SHALL be reflected in the URL. Opening that URL SHALL restore the same view. Browser back SHALL undo the most recent drill-down step.

#### Scenario: Sharing a job link
- **WHEN** a user copies the URL while job 2402 on Monday, Nov 30, 2026 is open and another user opens it
- **THEN** the other user sees the week of Nov 29 - Dec 5, 2026 with that job's detail open

#### Scenario: Back button closes the detail
- **WHEN** the job detail is open on a phone and the user presses the device's back button
- **THEN** the job detail closes and the day view remains, rather than leaving the application

#### Scenario: Invalid URL parameters
- **WHEN** the URL contains a malformed date or a job that is not scheduled in that week
- **THEN** the application shows the current week (or the requested week, if its date is valid) without an error page

### Requirement: Swipe navigation on touch screens
On touch screens, a horizontal swipe on the week overview SHALL change the week, and a horizontal swipe on the day view SHALL change the day.

#### Scenario: Swiping to the next week
- **WHEN** the user swipes left on the phone week overview
- **THEN** the next week is displayed
