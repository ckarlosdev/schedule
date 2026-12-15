# Spec Delta

## Purpose

Gives the application HM Brandt Demolition's identity: the company logo in the header, the company icon in the browser tab, and a light color scheme that stays readable on phones.

## ADDED Requirements

### Requirement: Company logo in the header
The header SHALL show the HM Brandt Demolition logo as the application's brand, on every screen size. The page's main heading SHALL have the accessible name "HM Brandt Demolition Schedule".

#### Scenario: Header on a phone
- **WHEN** the user opens the application on a 360px-wide screen
- **THEN** the header shows the HM Brandt Demolition logo, fully visible and undistorted, next to the identity menu

#### Scenario: Heading read by a screen reader
- **WHEN** a screen reader lists the page's headings
- **THEN** the level-one heading is announced as "HM Brandt Demolition Schedule"

### Requirement: Browser tab icon
The browser tab and bookmarks SHALL show the HM Brandt icon, wherever the application is deployed, including under a sub-path such as `/schedule/`.

#### Scenario: Deployed under a sub-path
- **WHEN** the application is served from `https://<host>/schedule/`
- **THEN** the browser tab shows the HM Brandt icon

### Requirement: Light color scheme
The application SHALL use a light color scheme only, whatever the device's dark-mode setting. Browser-drawn parts, such as scrollbars and form controls, SHALL also render light.

#### Scenario: Device in dark mode
- **WHEN** the user opens the application on a device set to dark mode
- **THEN** the application is displayed with its light color scheme

### Requirement: Brand accent with distinct absence color
Interactive accents, such as the selected job, the active filter and keyboard focus, SHALL use the brand red from the logo. Absences SHALL use a color that is clearly distinct from that red, so they are not read as accents.

#### Scenario: Absence next to a selected job
- **WHEN** a day shows a selected job and an absence on a wide screen
- **THEN** the job's selection uses the brand red and the absence uses a visibly different, non-red color

### Requirement: Readable text contrast
All text SHALL have a contrast ratio of at least 4.5:1 against its background (WCAG 2.1 AA), including muted text, badges and highlighted names.

#### Scenario: Accessibility check
- **WHEN** an automated accessibility checker inspects the week overview, the day view, the job detail and the header
- **THEN** it reports no color-contrast violations
