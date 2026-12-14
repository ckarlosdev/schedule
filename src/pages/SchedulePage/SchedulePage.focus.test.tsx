import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { formatWeekdayMonthDay } from '../../lib/dates'
import { swipe } from '../../test/swipe'
import {
  JOB_2402_ID,
  MONDAY,
  TUESDAY,
  dayRow,
  findWeekList,
  jobCard,
  jobNumberOf,
  jobNameOf,
  renderSchedulePage,
  setupSchedulePageEnv,
} from '../../test/schedulePage'

/**
 * Phone focus management (tasks.md 11.2, PhoneSchedule): opening a day unmounts the week list and
 * going back unmounts the day, so the page moves focus by hand. One test per rule:
 * - first load, or a deep link with `day`, leaves focus where the browser put it (body);
 * - opening a day by click or keyboard focuses that day's heading;
 * - previous / next day focuses the new heading, only if focus was inside the agenda;
 * - "Back to week" or browser Back focuses the row of the day that was open, only when nothing
 *   else on the page holds focus;
 * - closing the job sheet with Escape returns focus to the job card.
 * Stepping into a not-yet-cached week is a known, accepted limit and is not tested.
 *
 * Today is Wednesday, Dec 2, 2026 (the week of Nov 29 - Dec 5); the identity is skipped.
 */

setupSchedulePageEnv()

const MONDAY_NAME = formatWeekdayMonthDay(MONDAY) // "Monday, November 30"
const PANEL_2402 = `#${jobNumberOf(JOB_2402_ID)} ${jobNameOf(JOB_2402_ID)}`

function dayHeading(weekday: string) {
  return screen.getByRole('heading', { level: 2, name: new RegExp(`^${weekday}`) })
}

function searchField() {
  return screen.getByRole('combobox', { name: 'Search job or employee' })
}

describe('Phone focus management', () => {
  describe('no focus move on load', () => {
    it('first load: the week overview loads and focus stays on the page body', async () => {
      renderSchedulePage('/')
      await findWeekList()
      expect(document.body).toHaveFocus()
    })

    it('a deep link with ?day= opens the day view and focus stays on the page body', async () => {
      renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}`)
      expect(await screen.findByRole('region', { name: /^Monday/ })).toBeInTheDocument()
      expect(document.body).toHaveFocus()
      expect(dayHeading('Monday')).not.toHaveFocus()
    })
  })

  describe('opening a day focuses its heading', () => {
    it('by click: tapping the Monday row focuses the "Monday" heading', async () => {
      const { user } = renderSchedulePage('/')
      await user.click(dayRow(await findWeekList(), MONDAY_NAME))
      await waitFor(() => expect(dayHeading('Monday')).toHaveFocus())
    })

    it('by keyboard: Enter on the focused Monday row focuses the "Monday" heading', async () => {
      const { user } = renderSchedulePage('/')
      dayRow(await findWeekList(), MONDAY_NAME).focus()
      await user.keyboard('{Enter}')
      await waitFor(() => expect(dayHeading('Monday')).toHaveFocus())
    })
  })

  describe('previous / next day', () => {
    it('"Next day" with focus in the agenda focuses the new day\'s heading', async () => {
      const { user, params } = renderSchedulePage('/')
      await user.click(dayRow(await findWeekList(), MONDAY_NAME))
      await user.click(screen.getByRole('button', { name: 'Next day' }))
      expect(await screen.findByRole('region', { name: /^Tuesday/ })).toBeInTheDocument()
      expect(params().get('day')).toBe(TUESDAY)
      await waitFor(() => expect(dayHeading('Tuesday')).toHaveFocus())

      await user.click(screen.getByRole('button', { name: 'Previous day' }))
      expect(await screen.findByRole('region', { name: /^Monday/ })).toBeInTheDocument()
      await waitFor(() => expect(dayHeading('Monday')).toHaveFocus())
    })

    it('with focus outside the agenda (search field), a day swipe leaves focus where it is', async () => {
      const { user, params } = renderSchedulePage('/')
      await user.click(dayRow(await findWeekList(), MONDAY_NAME))
      await waitFor(() => expect(dayHeading('Monday')).toHaveFocus())
      searchField().focus()

      swipe(screen.getByRole('region', { name: /^Monday/ }), -200)
      expect(await screen.findByRole('region', { name: /^Tuesday/ })).toBeInTheDocument()
      expect(params().get('day')).toBe(TUESDAY)
      expect(searchField()).toHaveFocus()
      expect(dayHeading('Tuesday')).not.toHaveFocus()
    })

    it('with no focus on the page (deep link), a day swipe does not move focus', async () => {
      renderSchedulePage(`/?week=2026-11-29&day=${MONDAY}`)
      swipe(await screen.findByRole('region', { name: /^Monday/ }), -200)
      expect(await screen.findByRole('region', { name: /^Tuesday/ })).toBeInTheDocument()
      expect(document.body).toHaveFocus()
    })
  })

  describe('back to the week focuses the row of the day that was open', () => {
    it('"Back to week" focuses the Monday row', async () => {
      const { user } = renderSchedulePage('/')
      await user.click(dayRow(await findWeekList(), MONDAY_NAME))
      await user.click(screen.getByRole('button', { name: 'Back to week' }))
      const list = await findWeekList()
      await waitFor(() => expect(dayRow(list, MONDAY_NAME)).toHaveFocus())
    })

    it('browser Back from the day view focuses the Monday row', async () => {
      const { user, back } = renderSchedulePage('/')
      await user.click(dayRow(await findWeekList(), MONDAY_NAME))
      await waitFor(() => expect(dayHeading('Monday')).toHaveFocus())
      back()
      const list = await findWeekList()
      await waitFor(() => expect(dayRow(list, MONDAY_NAME)).toHaveFocus())
    })

    it('browser Back keeps focus on the search field when it holds focus', async () => {
      const { user, back } = renderSchedulePage('/')
      await user.click(dayRow(await findWeekList(), MONDAY_NAME))
      searchField().focus()
      back()
      const list = await findWeekList()
      expect(searchField()).toHaveFocus()
      expect(dayRow(list, MONDAY_NAME)).not.toHaveFocus()
    })
  })

  it('closing the job sheet with Escape returns focus to the job card', async () => {
    const { user } = renderSchedulePage('/')
    await user.click(dayRow(await findWeekList(), MONDAY_NAME))
    await user.click(jobCard(screen.getByRole('region', { name: /^Monday/ }), jobNumberOf(JOB_2402_ID)))
    const sheet = await screen.findByRole('dialog', { name: PANEL_2402 })
    expect(within(sheet).getByRole('list', { name: 'Crew' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() =>
      expect(jobCard(screen.getByRole('region', { name: /^Monday/ }), jobNumberOf(JOB_2402_ID))).toHaveFocus(),
    )
  })
})
