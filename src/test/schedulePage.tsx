import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import type { HttpHandler } from 'msw'
import { setupServer } from 'msw/node'
import { Route, Routes, UNSAFE_createMemoryHistory, unstable_HistoryRouter as HistoryRouter } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, expect, vi } from 'vitest'
import { addDays, type IsoDate } from '../lib/dates'
import { createFixture } from '../mocks/fixture'
import { createHandlers } from '../mocks/handlers'
import { NotFoundPage } from '../pages/NotFoundPage'
import { SchedulePage } from '../pages/SchedulePage'

/**
 * Page-level test harness for `SchedulePage` (task 10.6): the MSW fixture served relative to a
 * pinned today, a fresh QueryClient per test (no retries), a memory history router with the same
 * routes as App.tsx, a controllable `matchMedia` (layout switch at 768px, design.md Decision 7, and
 * Vaul's own query), and an empty `localStorage` per test.
 *
 * Today is pinned to Wednesday, Dec 2, 2026, as in the schedule-browsing spec ("Opening the app on
 * a Wednesday"): the displayed week is Sun Nov 29 - Sat Dec 5, 2026. Only `Date` is faked, so
 * React, MSW, Vaul and user-event keep their real timers.
 */

export const TODAY: IsoDate = '2026-12-02'
const TODAY_DATE = new Date(2026, 11, 2, 9, 30)

/** Sunday to Saturday of the current week. */
export const WEEK_DATES: IsoDate[] = Array.from({ length: 7 }, (_, index) => addDays('2026-11-29', index))
export const SUNDAY = WEEK_DATES[0]!
export const MONDAY = WEEK_DATES[1]!
export const TUESDAY = WEEK_DATES[2]!
export const THURSDAY = WEEK_DATES[4]!
export const FRIDAY = WEEK_DATES[5]!
export const SATURDAY = WEEK_DATES[6]!

export const FIXTURE = createFixture({ today: TODAY, seed: 42 })

/** Fixture people and jobs the scenarios rely on (see `FIXTURE_REFS` in src/mocks/fixture.ts). */
export const MARIA_ID = 206
export const DANIEL_ID = 208
export const RICK_ID = 229
export const JOB_2402_ID = 102
export const JOB_2415_ID = 115

/** The mode key of this version, and the one of the previous version (removed on load). */
export const MODE_KEY = 'sq.mode.v2'
export const LEGACY_MODE_KEY = 'sq.mode'

export const PHONE_WIDTH = 390
export const DESKTOP_WIDTH = 1280

// ---------------------------------------------------------------------------------------------
// Fixture lookups: expectations are derived from the fixture, never hard-coded.
// ---------------------------------------------------------------------------------------------

export function jobNumberOf(jobsId: number): string {
  const job = FIXTURE.jobs.find((candidate) => candidate.jobsId === jobsId)
  return job ? job.number : `#${jobsId}`
}

export function jobNameOf(jobsId: number): string {
  return FIXTURE.jobs.find((candidate) => candidate.jobsId === jobsId)?.name ?? 'Unknown job'
}

export function employeeNameOf(employeesId: number): string {
  const employee = FIXTURE.employees.find((candidate) => candidate.employeesId === employeesId)
  if (!employee) throw new Error(`Employee ${employeesId} is not in the fixture`)
  return `${employee.firstName} ${employee.lastName}`
}

export function schedulesOn(date: IsoDate) {
  return FIXTURE.schedules.filter((schedule) => schedule.date === date)
}

export function absencesOn(date: IsoDate) {
  return FIXTURE.absences.filter((absence) => absence.date === date)
}

/** The schedule entry of `jobsId` on `date` (throws when the fixture has none). */
export function scheduleOf(jobsId: number, date: IsoDate) {
  const schedule = FIXTURE.schedules.find((candidate) => candidate.jobsId === jobsId && candidate.date === date)
  if (!schedule) throw new Error(`No schedule for job ${jobsId} on ${date}`)
  return schedule
}

/** Job numbers scheduled on `date`, sorted (the chip order itself is covered by the organism tests). */
export function jobNumbersOn(date: IsoDate, keep: (employeesIds: number[], jobsId: number) => boolean = () => true) {
  return schedulesOn(date)
    .filter((schedule) => keep(schedule.employeesIds, schedule.jobsId))
    .map((schedule) => jobNumberOf(schedule.jobsId))
    .sort()
}

// ---------------------------------------------------------------------------------------------
// matchMedia: the viewport width drives `(min-width: Npx)` queries; everything else is false.
// ---------------------------------------------------------------------------------------------

let viewportWidth = PHONE_WIDTH
const mediaListeners = new Set<() => void>()

function matchMediaStub(query: string): MediaQueryList {
  const minWidth = /\(min-width:\s*(\d+)px\)/.exec(query)
  const matches = minWidth ? viewportWidth >= Number(minWidth[1]) : false
  const add = (_type: string, listener: () => void) => mediaListeners.add(listener)
  const remove = (_type: string, listener: () => void) => mediaListeners.delete(listener)
  return {
    media: query,
    matches,
    onchange: null,
    addListener: (listener: () => void) => mediaListeners.add(listener),
    removeListener: (listener: () => void) => mediaListeners.delete(listener),
    addEventListener: add,
    removeEventListener: remove,
    dispatchEvent: () => true,
  } as unknown as MediaQueryList
}

/** Resizes the fake viewport and fires the media query listeners. */
export function setViewportWidth(width: number): void {
  viewportWidth = width
  act(() => {
    for (const listener of [...mediaListeners]) listener()
  })
}

// ---------------------------------------------------------------------------------------------
// Environment and rendering
// ---------------------------------------------------------------------------------------------

export const server = setupServer()

/** Registers the per-file hooks: MSW, the pinned Date, matchMedia and a clean localStorage. */
export function setupSchedulePageEnv(): void {
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(TODAY_DATE)
    viewportWidth = PHONE_WIDTH
    mediaListeners.clear()
    vi.stubGlobal('matchMedia', matchMediaStub)
    localStorage.clear()
    server.use(...createHandlers({ fixture: FIXTURE }))
  })
  afterEach(() => {
    server.resetHandlers()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    localStorage.clear()
  })
  afterAll(() => server.close())
}

export interface RenderOptions {
  /** Viewport width in px (default: a phone, 390). */
  width?: number
  /** `sq.identity` to store: an employee ID, `'skipped'` (default), or `null` to write nothing (a first visit, or keep what an earlier render stored). */
  identity?: number | 'skipped' | null
  /** `sq.mode.v2` (the mode the switch remembers, design.md Decision 6), when set. */
  mode?: 'mine' | 'everyone'
  /** Handlers used before the fixture ones (e.g. a 500 once). */
  handlers?: HttpHandler[]
}

export function renderSchedulePage(url = '/', options: RenderOptions = {}) {
  const { width = PHONE_WIDTH, identity = 'skipped', mode, handlers = [] } = options
  viewportWidth = width
  if (identity === 'skipped') localStorage.setItem('sq.identity', JSON.stringify({ skipped: true }))
  else if (identity !== null) localStorage.setItem('sq.identity', JSON.stringify({ employeeId: identity }))
  if (mode) localStorage.setItem(MODE_KEY, mode)
  if (handlers.length > 0) server.use(...handlers)

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const history = UNSAFE_createMemoryHistory({ initialEntries: [url], v5Compat: true })
  const user = userEvent.setup()
  const view = render(
    <QueryClientProvider client={client}>
      <HistoryRouter history={history}>
        <Routes>
          <Route path="/" element={<SchedulePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </HistoryRouter>
    </QueryClientProvider>,
  )
  return {
    ...view,
    user,
    history,
    client,
    /** The current URL search parameters. */
    params: () => new URLSearchParams(history.location.search),
    /** Browser Back. */
    back: () => act(() => history.go(-1)),
    /** Closes the load-time day picker with its close button (see `dismissDayPicker`). */
    dismissDayPicker: () => dismissDayPicker(user),
  }
}

// ---------------------------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------------------------

/** The title of the phone day picker (change phone-start-day-picker). */
export const DAY_PICKER_NAME = 'Choose a day'

/** Waits for the "Choose a day" modal. */
export function findDayPicker() {
  return screen.findByRole('dialog', { name: DAY_PICKER_NAME })
}

/** The "Choose a day" modal, or null when it is not open. */
export function queryDayPicker() {
  return screen.queryByRole('dialog', { name: DAY_PICKER_NAME })
}

/**
 * On a phone, a load with no `day` and no `entry` in the URL opens the "Choose a day" modal over
 * the week overview (schedule-browsing "Day picker on phones"), and the modal hides the page from
 * assistive technology. Tests about the week overview dismiss it first, as a user would, with its
 * close button ("Dismissing the picker": the URL is unchanged). Fails when no picker opens.
 */
export async function dismissDayPicker(user: UserEvent): Promise<void> {
  const picker = await findDayPicker()
  await user.click(within(picker).getByRole('button', { name: 'Close' }))
  await waitFor(() => expect(queryDayPicker()).not.toBeInTheDocument())
}

/** Waits for the phone week overview. */
export function findWeekList() {
  return screen.findByRole('list', { name: 'Days of the week' })
}

/** The phone row of `date`, matched by the start of its accessible name (e.g. "Monday, November 30"). */
export function dayRow(list: HTMLElement, dayName: string) {
  return within(list).getByRole('button', { name: new RegExp(`^${dayName}[,:]`) })
}

/** The job count a phone row announces ("2 jobs", "1 job"), or 0 when it has none. */
export function rowJobCount(row: HTMLElement): number {
  const match = /: (\d+) jobs?\b/.exec(row.getAttribute('aria-label') ?? '')
  return match ? Number(match[1]) : 0
}

/** The grid column of `dayName` (e.g. "Monday, November 30"). */
export function dayColumn(dayName: string) {
  return screen.getByRole('region', { name: dayName })
}

/** The job card button with that job number inside `container`. */
export function jobCard(container: HTMLElement, number: string): HTMLElement {
  const button = within(container).getByText(`#${number}`).closest('button')
  if (!button) throw new Error(`No job card for #${number}`)
  return button
}

/**
 * The whole job card with that job number inside `container`: the button's container, which also
 * holds the full card's crew list and, when the job has a comment, the "Show comment" button
 * (change day-view-all-names-and-comments, design.md Decision 8). Falls back to the button when its
 * parent is the list item.
 */
export function jobCardContainer(container: HTMLElement, number: string): HTMLElement {
  const button = jobCard(container, number)
  const parent = button.parentElement
  return parent && parent.tagName !== 'LI' ? parent : button
}

/**
 * The job numbers of the job cards inside `container`, in order, as `jobNumberOf` returns them
 * ("2402", or "#9999" for a job missing from the catalog).
 */
export function jobCardNumbers(container: HTMLElement): string[] {
  return within(container)
    .queryAllByText(/^#\S+$/)
    .map((element) => {
      const label = element.textContent ?? ''
      const number = label.slice(1)
      return FIXTURE.jobs.some((job) => job.number === number) ? number : label
    })
}

/** The `sq.mode.v2` value as stored, or null. */
export function storedMode(): string | null {
  return localStorage.getItem(MODE_KEY)
}

/** The `sq.identity` value as stored (parsed JSON), or null. */
export function storedIdentity(): unknown {
  const raw = localStorage.getItem('sq.identity')
  return raw === null ? null : (JSON.parse(raw) as unknown)
}
