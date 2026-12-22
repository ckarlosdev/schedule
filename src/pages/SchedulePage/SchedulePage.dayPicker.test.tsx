import { screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import {
  addDays,
  formatWeekdayMonthDay,
  formatWeekdayShortMonthDay,
  relativeDayLabel,
  weekStartOf,
  type IsoDate,
} from '../../lib/dates'
import {
  DESKTOP_WIDTH,
  JOB_2402_ID,
  MONDAY,
  TODAY,
  WEEK_DATES,
  dayRow,
  findDayPicker,
  findWeekList,
  jobNameOf,
  jobNumberOf,
  renderSchedulePage,
  scheduleOf,
  setViewportWidth,
  setupSchedulePageEnv,
} from '../../test/schedulePage'

/**
 * SchedulePage and the phone day picker (change phone-start-day-picker): requirement "Day picker on
 * phones" and the modified "Phone day view" scenarios "Choosing another day from the header" and
 * "Header date outside the picker's range" (design.md Decisions 4, 5 and 6).
 *
 * Today is Wednesday, Dec 2, 2026 (the week of Nov 29 - Dec 5); the identity is skipped unless a
 * test says otherwise. jsdom has no layout: `scrollIntoView` is stubbed, and the centered tile is
 * read from `data-centered` on its `li`.
 */

setupSchedulePageEnv()

let scrollIntoView: MockInstance<Element['scrollIntoView']>

beforeEach(() => {
  scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
})

afterEach(() => {
  scrollIntoView.mockRestore()
})

const TOMORROW = addDays(TODAY, 1) // Thursday, December 3
const CURRENT_WEEK = 'Nov 29 - Dec 5, 2026'
const MONDAY_NAME = formatWeekdayMonthDay(MONDAY)
const MONDAY_2402 = scheduleOf(JOB_2402_ID, MONDAY)
const PANEL_2402 = `#${jobNumberOf(JOB_2402_ID)} ${jobNameOf(JOB_2402_ID)}`

/** A tile's accessible name: its label plus the full date ("Tomorrow, Thursday, December 3"). */
function tileName(date: IsoDate): string {
  return `${relativeDayLabel(date, TODAY)}, ${formatWeekdayMonthDay(date)}`
}

/** `/?week=…&day=…` for a day (the week is the Sunday of that day's week). */
function dayUrl(date: IsoDate, weekStart: IsoDate): string {
  return `/?week=${weekStart}&day=${date}`
}

/** The day picker, also while another modal hides it from the accessibility tree. */
function queryAnyDayPicker() {
  return screen.queryByRole('dialog', { name: 'Choose a day', hidden: true })
}

function tile(picker: HTMLElement, date: IsoDate) {
  return within(within(picker).getByRole('list', { name: 'Dates' })).getByRole('button', { name: tileName(date) })
}

/** The tile whose `li` carries `data-centered`; exactly one may. */
function centeredTile(picker: HTMLElement) {
  const items = Array.from(within(picker).getByRole('list', { name: 'Dates' }).querySelectorAll('li[data-centered]'))
  expect(items).toHaveLength(1)
  return within(items[0] as HTMLElement).getByRole('button')
}

/** Waits for the picker with its initial focus on the tile of `date`, which is also centered. */
async function findOpenPicker(date: IsoDate) {
  const picker = await findDayPicker()
  await waitFor(() => expect(tile(picker, date)).toHaveFocus())
  expect(centeredTile(picker)).toBe(tile(picker, date))
  return picker
}

function weekRangeLabel(options: { hidden?: boolean } = {}) {
  return within(screen.getByRole('navigation', { name: 'Week navigation', ...options })).getByText(/\d{4}$/)
}

function dayNav() {
  return screen.getByRole('navigation', { name: 'Day navigation' })
}

/** The header's date button ("Choose a day, Wed, Dec 23"). */
function headerDate() {
  return within(dayNav()).getByRole('button', { name: /^Choose a day, / })
}

function dayHeading(weekday: string) {
  return screen.getByRole('heading', { level: 2, name: new RegExp(`^${weekday}`) })
}

async function expectPickerClosed() {
  await waitFor(() => expect(queryAnyDayPicker()).not.toBeInTheDocument())
}

describe('Day picker on phones', () => {
  describe('Opening the app on a phone', () => {
    it('with no day and no job in the URL, "Choose a day" opens over the week overview of the current week', async () => {
      const { params } = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)
      expect(picker).toHaveAccessibleName('Choose a day')

      // Yesterday / Today / Tomorrow around the center, today highlighted and focused.
      expect(tile(picker, addDays(TODAY, -1))).toHaveAccessibleName('Yesterday, Tuesday, December 1')
      expect(tile(picker, TODAY)).toHaveAccessibleName('Today, Wednesday, December 2')
      expect(tile(picker, TOMORROW)).toHaveAccessibleName('Tomorrow, Thursday, December 3')

      // Underneath: the week overview of the current week (hidden from assistive technology by the modal).
      const list = await screen.findByRole('list', { name: 'Days of the week', hidden: true })
      expect(within(list).getAllByRole('button', { hidden: true })).toHaveLength(7)
      expect(weekRangeLabel({ hidden: true })).toHaveTextContent(CURRENT_WEEK)
      expect(screen.queryByRole('navigation', { name: 'Day navigation', hidden: true })).not.toBeInTheDocument()
      // Opening the picker does not touch the URL.
      expect(params().get('day')).toBeNull()
      expect(params().get('week')).toBeNull()
    })

    it('on a first visit (no identity stored), the day picker opens and the "Who are you?" picker does not', async () => {
      renderSchedulePage('/', { identity: null })
      await findOpenPicker(TODAY)
      expect(screen.queryByRole('dialog', { name: 'Who are you?', hidden: true })).not.toBeInTheDocument()
    })

    it.each([
      ['a week', '/?week=2026-12-13'],
      ['a job filter', `/?job=${JOB_2402_ID}`],
      ['an employee filter', '/?employee=208'],
    ])('a URL with only %s still opens the picker, centered on today (a filter is not a day)', async (_, url) => {
      renderSchedulePage(url)
      await findOpenPicker(TODAY)
    })
  })

  describe('Choosing a day', () => {
    it('tapping "Tomorrow" closes the modal and shows tomorrow\'s day view, with its date in the header (push)', async () => {
      const { user, params, history } = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)

      await user.click(tile(picker, TOMORROW))
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: /^Thursday, December 3, 2026\b/ })).toBeInTheDocument()
      expect(within(dayNav()).getByText(formatWeekdayShortMonthDay(TOMORROW))).toBeInTheDocument()
      expect(headerDate()).toHaveAccessibleName('Choose a day, Thu, Dec 3')
      expect(params().get('day')).toBe(TOMORROW)
      expect(history.index).toBe(1)
    })

    it('after a choice from the load-time picker, focus goes to the day heading', async () => {
      const { user } = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)
      await user.click(tile(picker, TOMORROW))
      await expectPickerClosed()
      await screen.findByRole('region', { name: /^Thursday/ })
      await waitFor(() => expect(dayHeading('Thursday')).toHaveFocus())
    })

    it('the keyboard works too: Enter on the focused "Tomorrow" tile opens that day', async () => {
      const { user, params } = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)
      await user.tab()
      expect(tile(picker, TOMORROW)).toHaveFocus()
      await user.keyboard('{Enter}')
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: /^Thursday/ })).toBeInTheDocument()
      expect(params().get('day')).toBe(TOMORROW)
    })

    it('pressing Back shows the week overview of that day\'s week, and the picker does not open again', async () => {
      const { user, back, params } = renderSchedulePage('/')
      await user.click(tile(await findOpenPicker(TODAY), TOMORROW))
      await screen.findByRole('region', { name: /^Thursday/ })

      back()
      const list = await findWeekList()
      expect(dayRow(list, formatWeekdayMonthDay(TOMORROW))).toBeInTheDocument()
      expect(weekRangeLabel()).toHaveTextContent(CURRENT_WEEK)
      expect(params().get('day')).toBeNull()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('a day in another week opens that day in its own week (Dec 6 - Dec 12, 2026)', async () => {
      const day = addDays(TODAY, 6) // Tuesday, December 8
      const { user, params } = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)
      await user.click(tile(picker, day))
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: /^Tuesday, December 8, 2026\b/ })).toBeInTheDocument()
      expect(within(dayNav()).getByText('Tue, Dec 8')).toBeInTheDocument()
      expect(params().get('day')).toBe(day)
      expect(params().get('week')).toBe('2026-12-06')
    })

    it('on a Saturday, "Tomorrow" is next week\'s Sunday: Back shows the week overview of that day\'s week (Dec 6 - Dec 12, 2026)', async () => {
      // Today is Saturday, December 5, 2026: tomorrow, Sunday, December 6, starts the next week.
      vi.setSystemTime(new Date(2026, 11, 5, 9, 30))
      const { user, back, params } = renderSchedulePage('/')
      const picker = await findDayPicker()
      const tomorrow = within(picker).getByRole('button', { name: 'Tomorrow, Sunday, December 6' })
      await waitFor(() => expect(within(picker).getByRole('button', { name: 'Today, Saturday, December 5' })).toHaveFocus())

      await user.click(tomorrow)
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: /^Sunday, December 6, 2026\b/ })).toBeInTheDocument()
      expect(within(dayNav()).getByText('Sun, Dec 6')).toBeInTheDocument()

      back()
      const list = await findWeekList()
      expect(weekRangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
      expect(dayRow(list, 'Sunday, December 6')).toBeInTheDocument()
      expect(params().get('day')).toBeNull()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('a day in another week, then Back: the week overview of that day\'s week shows (Dec 6 - Dec 12, 2026), with one entry pushed', async () => {
      const day = addDays(TODAY, 6) // Tuesday, December 8
      const { user, back, params, history } = renderSchedulePage('/')
      await user.click(tile(await findOpenPicker(TODAY), day))
      await screen.findByRole('region', { name: /^Tuesday, December 8, 2026\b/ })
      // The start-up entry was replaced with that week's overview, then the day was pushed.
      expect(history.index).toBe(1)

      back()
      const list = await findWeekList()
      expect(weekRangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
      expect(dayRow(list, 'Tuesday, December 8')).toBeInTheDocument()
      expect(params().get('day')).toBeNull()
      expect(params().get('week')).toBe('2026-12-06')
      expect(history.index).toBe(0)
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })
  })

  describe('Dismissing the picker', () => {
    async function expectCurrentWeekWithNoDay(page: ReturnType<typeof renderSchedulePage>) {
      await expectPickerClosed()
      const list = await findWeekList()
      expect(within(list).getAllByRole('button')).toHaveLength(7)
      WEEK_DATES.forEach((date) => expect(dayRow(list, formatWeekdayMonthDay(date))).toBeInTheDocument())
      expect(weekRangeLabel()).toHaveTextContent(CURRENT_WEEK)
      expect(screen.queryByRole('navigation', { name: 'Day navigation' })).not.toBeInTheDocument()
      // Only closes: the URL and the history are unchanged.
      expect(page.history.location.search).toBe('')
      expect(page.history.index).toBe(0)
    }

    it('the close button closes it and the week overview of the current week shows, with no day open', async () => {
      const page = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)
      await page.user.click(within(picker).getByRole('button', { name: 'Close' }))
      await expectCurrentWeekWithNoDay(page)
    })

    it('Escape closes it and the week overview of the current week shows, with no day open', async () => {
      const page = renderSchedulePage('/')
      await findOpenPicker(TODAY)
      await page.user.keyboard('{Escape}')
      await expectCurrentWeekWithNoDay(page)
    })

    it('a tap outside (on the overlay) closes it and the week overview of the current week shows, with no day open', async () => {
      const page = renderSchedulePage('/')
      const picker = await findOpenPicker(TODAY)
      const overlay = picker.previousElementSibling
      expect(overlay).toHaveAttribute('data-state', 'open')
      await page.user.click(overlay as Element)
      await expectCurrentWeekWithNoDay(page)
    })

    it('the week overview works normally afterwards, and the picker does not reopen', async () => {
      const page = renderSchedulePage('/')
      await findOpenPicker(TODAY)
      await page.user.keyboard('{Escape}')
      await expectPickerClosed()
      await page.user.click(dayRow(await findWeekList(), MONDAY_NAME))
      expect(await screen.findByRole('region', { name: /^Monday/ })).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })
  })

  describe('Reloading a day view', () => {
    it('a load with a day in the URL shows that day\'s view and no picker', async () => {
      renderSchedulePage(dayUrl(TOMORROW, WEEK_DATES[0]!))
      expect(await screen.findByRole('region', { name: /^Thursday, December 3, 2026\b/ })).toBeInTheDocument()
      expect(within(dayNav()).getByText('Thu, Dec 3')).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('a day chosen in the picker, then reloaded: that day\'s view shows and the picker does not open', async () => {
      const first = renderSchedulePage('/')
      await first.user.click(tile(await findOpenPicker(TODAY), TOMORROW))
      await screen.findByRole('region', { name: /^Thursday/ })
      const reloadUrl = `${first.history.location.pathname}${first.history.location.search}`
      first.unmount()

      const { params } = renderSchedulePage(reloadUrl, { identity: null })
      expect(await screen.findByRole('region', { name: /^Thursday, December 3, 2026\b/ })).toBeInTheDocument()
      expect(params().get('day')).toBe(TOMORROW)
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })
  })

  describe('Opening a shared job link', () => {
    it.each([
      ['without a day', `/?week=2026-11-29&entry=${MONDAY_2402.jobSchedulesId}`],
      ['with a day', `/?week=2026-11-29&day=${MONDAY}&entry=${MONDAY_2402.jobSchedulesId}`],
    ])('a job link (%s) shows that job\'s detail and the day picker does not open', async (_, url) => {
      renderSchedulePage(url)
      const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
      expect(within(sheet).getByRole('list', { name: 'Crew' })).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('closing the job detail does not open the picker either', async () => {
      const { user } = renderSchedulePage(`/?week=2026-11-29&entry=${MONDAY_2402.jobSchedulesId}`)
      const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
      await user.click(within(sheet).getByRole('button', { name: 'Close' }))
      await waitFor(() => expect(screen.queryByRole('dialog', { hidden: true })).not.toBeInTheDocument())
      expect(await findWeekList()).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })
  })

  describe('Wide screen', () => {
    it.each([
      ['768px', 768],
      ['1024px', 1024],
      ['1280px', DESKTOP_WIDTH],
    ])('at %s, the week grid shows and the day picker does not open', async (_, width) => {
      renderSchedulePage('/', { width })
      expect(await screen.findByRole('region', { name: MONDAY_NAME })).toBeInTheDocument()
      expect(screen.getAllByRole('region')).toHaveLength(7)
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('narrowing the window after a wide load does not open the picker', async () => {
      renderSchedulePage('/', { width: DESKTOP_WIDTH })
      await screen.findByRole('region', { name: MONDAY_NAME })
      setViewportWidth(390)
      expect(await findWeekList()).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('widening the window while the picker is open removes it and shows the grid; narrowing again does not bring it back', async () => {
      renderSchedulePage('/')
      await findOpenPicker(TODAY)
      setViewportWidth(1024)
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: MONDAY_NAME })).toBeInTheDocument()
      expect(screen.getAllByRole('region')).toHaveLength(7)

      setViewportWidth(390)
      expect(await findWeekList()).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })
  })

  describe('Back to the week view', () => {
    it('"Week view" from a day chosen in the picker shows the week overview, and the picker does not open again', async () => {
      const { user, params } = renderSchedulePage('/')
      await user.click(tile(await findOpenPicker(TODAY), TOMORROW))
      await screen.findByRole('region', { name: /^Thursday/ })

      await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
      const list = await findWeekList()
      expect(dayRow(list, formatWeekdayMonthDay(TOMORROW))).toBeInTheDocument()
      expect(weekRangeLabel()).toHaveTextContent(CURRENT_WEEK)
      expect(params().get('day')).toBeNull()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('"Week view" from a day in another week chosen in the picker shows the week overview of that day\'s week (Dec 6 - Dec 12, 2026)', async () => {
      const day = addDays(TODAY, 6) // Tuesday, December 8
      const { user, params, history } = renderSchedulePage('/')
      await user.click(tile(await findOpenPicker(TODAY), day))
      await screen.findByRole('region', { name: /^Tuesday, December 8, 2026\b/ })

      await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
      const list = await findWeekList()
      expect(weekRangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
      expect(dayRow(list, 'Tuesday, December 8')).toBeInTheDocument()
      expect(params().get('day')).toBeNull()
      expect(params().get('week')).toBe('2026-12-06')
      // In-app back went back through history, to the replaced start-up entry.
      expect(history.index).toBe(0)
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('on a Saturday, "Week view" from "Tomorrow" (next week\'s Sunday) shows that day\'s week (Dec 6 - Dec 12, 2026)', async () => {
      vi.setSystemTime(new Date(2026, 11, 5, 9, 30))
      const { user, params } = renderSchedulePage('/')
      const picker = await findDayPicker()
      await waitFor(() => expect(within(picker).getByRole('button', { name: 'Today, Saturday, December 5' })).toHaveFocus())
      await user.click(within(picker).getByRole('button', { name: 'Tomorrow, Sunday, December 6' }))
      await screen.findByRole('region', { name: /^Sunday, December 6, 2026\b/ })

      await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
      const list = await findWeekList()
      expect(weekRangeLabel()).toHaveTextContent('Dec 6 - Dec 12, 2026')
      expect(dayRow(list, 'Sunday, December 6')).toBeInTheDocument()
      expect(params().get('day')).toBeNull()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('"Week view" from a day opened by a deep link shows the week overview without the picker', async () => {
      const { user } = renderSchedulePage(dayUrl(MONDAY, WEEK_DATES[0]!))
      await screen.findByRole('region', { name: /^Monday/ })
      await user.click(within(dayNav()).getByRole('button', { name: 'Back to week view' }))
      expect(await findWeekList()).toBeInTheDocument()
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })
  })
})

describe('Phone day view: the header date opens the day picker', () => {
  const WEDNESDAY_DEC_23: IsoDate = '2026-12-23'
  const WEEK_OF_DEC_20: IsoDate = '2026-12-20'

  describe('Choosing another day from the header', () => {
    it('on the Wednesday, December 23, 2026 day view, the header date opens the picker with the Dec 23 tile in the center', async () => {
      const { user, params } = renderSchedulePage(dayUrl(WEDNESDAY_DEC_23, WEEK_OF_DEC_20))
      await screen.findByRole('region', { name: /^Wednesday, December 23, 2026\b/ })
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
      expect(headerDate()).toHaveAccessibleName('Choose a day, Wed, Dec 23')
      expect(headerDate()).toHaveAttribute('aria-haspopup', 'dialog')

      scrollIntoView.mockClear()
      await user.click(headerDate())
      const picker = await findOpenPicker(WEDNESDAY_DEC_23)
      expect(tile(picker, WEDNESDAY_DEC_23)).toHaveAccessibleName('Wednesday, Wednesday, December 23')
      // Centered on open, without animation.
      expect(scrollIntoView.mock.contexts).toContain(tile(picker, WEDNESDAY_DEC_23))
      // Today is still today's tile, not the center.
      expect(tile(picker, TODAY)).toHaveAccessibleName('Today, Wednesday, December 2')
      // Opening only shows the picker: the day in the URL is unchanged.
      expect(params().get('day')).toBe(WEDNESDAY_DEC_23)
    })

    it('tapping another tile shows that day\'s view, and focus returns to the header date', async () => {
      const day = addDays(WEDNESDAY_DEC_23, 2) // Friday, December 25
      const { user, params } = renderSchedulePage(dayUrl(WEDNESDAY_DEC_23, WEEK_OF_DEC_20))
      await screen.findByRole('region', { name: /^Wednesday/ })
      await user.click(headerDate())
      const picker = await findOpenPicker(WEDNESDAY_DEC_23)

      await user.click(tile(picker, day))
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: /^Friday, December 25, 2026\b/ })).toBeInTheDocument()
      expect(within(dayNav()).getByText('Fri, Dec 25')).toBeInTheDocument()
      expect(params().get('day')).toBe(day)
      await waitFor(() => expect(headerDate()).toHaveFocus())
      expect(headerDate()).toHaveAccessibleName('Choose a day, Fri, Dec 25')
    })

    it('choosing a day in another week from the header moves the week too', async () => {
      const day = addDays(WEDNESDAY_DEC_23, 5) // Monday, December 28
      const { user, params } = renderSchedulePage(dayUrl(WEDNESDAY_DEC_23, WEEK_OF_DEC_20))
      await screen.findByRole('region', { name: /^Wednesday/ })
      await user.click(headerDate())
      await user.click(tile(await findOpenPicker(WEDNESDAY_DEC_23), day))
      await expectPickerClosed()
      expect(await screen.findByRole('region', { name: /^Monday, December 28, 2026\b/ })).toBeInTheDocument()
      expect(params().get('week')).toBe('2026-12-27')
    })

    it('after choosing a day in another week from the header, Back returns to the day that was open before', async () => {
      const day = addDays(WEDNESDAY_DEC_23, 5) // Monday, December 28
      const { user, back, params, history } = renderSchedulePage(dayUrl(WEDNESDAY_DEC_23, WEEK_OF_DEC_20))
      await screen.findByRole('region', { name: /^Wednesday/ })
      await user.click(headerDate())
      await user.click(tile(await findOpenPicker(WEDNESDAY_DEC_23), day))
      await screen.findByRole('region', { name: /^Monday, December 28, 2026\b/ })
      // A plain push: no week overview is inserted in between.
      expect(history.index).toBe(1)

      back()
      expect(await screen.findByRole('region', { name: /^Wednesday, December 23, 2026\b/ })).toBeInTheDocument()
      expect(params().get('day')).toBe(WEDNESDAY_DEC_23)
      expect(params().get('week')).toBe(WEEK_OF_DEC_20)
      expect(history.index).toBe(0)
      expect(queryAnyDayPicker()).not.toBeInTheDocument()
    })

    it('from a day chosen in the load-time picker, the header date reopens it centered on that day', async () => {
      const { user } = renderSchedulePage('/')
      await user.click(tile(await findOpenPicker(TODAY), TOMORROW))
      await screen.findByRole('region', { name: /^Thursday/ })
      await user.click(headerDate())
      await findOpenPicker(TOMORROW)
    })

    it('dismissing the picker opened from the header keeps the day and returns focus to the header date', async () => {
      const { user, params } = renderSchedulePage(dayUrl(WEDNESDAY_DEC_23, WEEK_OF_DEC_20))
      await screen.findByRole('region', { name: /^Wednesday/ })
      await user.click(headerDate())
      await findOpenPicker(WEDNESDAY_DEC_23)
      await user.keyboard('{Escape}')
      await expectPickerClosed()
      expect(screen.getByRole('region', { name: /^Wednesday, December 23, 2026\b/ })).toBeInTheDocument()
      expect(params().get('day')).toBe(WEDNESDAY_DEC_23)
      await waitFor(() => expect(headerDate()).toHaveFocus())
    })

    it('the header date opens the picker from the keyboard (Enter)', async () => {
      const { user } = renderSchedulePage(dayUrl(WEDNESDAY_DEC_23, WEEK_OF_DEC_20))
      await screen.findByRole('region', { name: /^Wednesday/ })
      headerDate().focus()
      await user.keyboard('{Enter}')
      await findOpenPicker(WEDNESDAY_DEC_23)
    })
  })

  describe('Header date outside the picker\'s range', () => {
    it.each([
      ['29 days after today', addDays(TODAY, 29)],
      ['29 days before today', addDays(TODAY, -29)],
      ['far in the future', '2027-03-10' as IsoDate],
    ])('an open day %s: the header date opens the picker with today\'s tile in the center', async (_, day) => {
      const { user, params } = renderSchedulePage(dayUrl(day, weekStartOf(day)))
      await screen.findByRole('region', { name: new RegExp(`^${formatWeekdayMonthDay(day)}, \\d{4}\\b`) })
      await user.click(headerDate())
      const picker = await findOpenPicker(TODAY)
      expect(centeredTile(picker)).toHaveAccessibleName('Today, Wednesday, December 2')
      // The open day itself has no tile.
      expect(within(picker).queryByRole('button', { name: new RegExp(formatWeekdayMonthDay(day)) })).toBeNull()
      expect(params().get('day')).toBe(day)
    })

    it.each([
      ['28 days after today (the last tile)', addDays(TODAY, 28)],
      ['28 days before today (the first tile)', addDays(TODAY, -28)],
    ])('an open day %s is still in range: the picker opens centered on it', async (_, day) => {
      const { user } = renderSchedulePage(dayUrl(day, weekStartOf(day)))
      await screen.findByRole('region', { name: new RegExp(`^${formatWeekdayMonthDay(day)}, \\d{4}\\b`) })
      await user.click(headerDate())
      await findOpenPicker(day)
    })
  })
})
