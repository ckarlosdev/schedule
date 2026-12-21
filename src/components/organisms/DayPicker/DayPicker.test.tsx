import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { DayPicker, type DayPickerProps } from './DayPicker'

/**
 * "Choose a day" modal (change phone-start-day-picker): requirements "Day picker dates", "Day picker
 * centered tile" and "Day picker arrows"; design.md Decisions 1, 2, 4 and 7.
 *
 * jsdom has no layout: `scrollIntoView` is stubbed and its calls are checked instead of the scroll
 * position, and no `scroll` events are fired. The centered tile (`data-centered` on its `li`) comes
 * from the initial center, the arrows, "Today" and keyboard focus. The swipe itself and the
 * scroll-driven update are browser behavior (playground / E2E).
 */

const TODAY = '2026-12-21'

const NAMES = {
  first: 'Monday, Monday, November 23',
  dec19: 'Saturday, Saturday, December 19',
  yesterday: 'Yesterday, Sunday, December 20',
  today: 'Today, Monday, December 21',
  tomorrow: 'Tomorrow, Tuesday, December 22',
  dec23: 'Wednesday, Wednesday, December 23',
  last: 'Monday, Monday, January 18',
} as const

let scrollIntoView: MockInstance<Element['scrollIntoView']>

beforeEach(() => {
  scrollIntoView = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {})
})

afterEach(() => {
  scrollIntoView.mockRestore()
})

function renderPicker(props: Partial<DayPickerProps> = {}) {
  const handlers = { onOpenChange: vi.fn(), onSelect: vi.fn() }
  const user = userEvent.setup()
  const allProps: DayPickerProps = { open: true, today: TODAY, ...handlers, ...props }
  const view = render(<DayPicker {...allProps} />)
  return { user, ...handlers, ...view, allProps }
}

/** Renders the picker and waits for the initial focus (on the centered tile). */
async function renderOpenPicker(props: Partial<DayPickerProps> = {}, focusedName: string = NAMES.today) {
  const result = renderPicker(props)
  await screen.findByRole('dialog', { name: 'Choose a day' })
  await waitFor(() => expect(tile(focusedName)).toHaveFocus())
  return result
}

function track() {
  return screen.getByRole('list', { name: 'Dates' })
}

/** The 57 date tiles, in order (the edge spacers are aria-hidden and hold no button). */
function tiles() {
  return within(track()).getAllByRole('button')
}

/** `list[index]`, failing the test when it is missing. */
function nth<T>(list: readonly T[], index: number): T {
  const item = list[index]
  if (item === undefined) throw new Error(`No item at index ${index} (length ${list.length})`)
  return item
}

function tile(name: string) {
  return within(track()).getByRole('button', { name })
}

/** The tile whose `li` carries `data-centered`; exactly one may. */
function centeredTile() {
  const items = Array.from(track().querySelectorAll<HTMLElement>('li[data-centered]'))
  expect(items).toHaveLength(1)
  return within(nth(items, 0)).getByRole('button')
}

function prevArrow() {
  return screen.getByRole('button', { name: 'Previous date' })
}

function nextArrow() {
  return screen.getByRole('button', { name: 'Next date' })
}

function todayButton() {
  return screen.getByRole('button', { name: 'Today' })
}

/** Every `scrollIntoView` call, with the element it was called on. */
function scrollCalls() {
  return scrollIntoView.mock.calls.map((args, index) => ({
    element: scrollIntoView.mock.contexts[index] as Element,
    options: args[0],
  }))
}

function lastScroll() {
  const calls = scrollCalls()
  return nth(calls, calls.length - 1)
}

/**
 * The two 28-step walks to the range ends re-render 57 tiles per step; under a full parallel run that
 * can exceed Vitest's 5s default. A timeout left running would keep clicking the next test's DOM.
 */
const WALK_TIMEOUT = 30_000

const SMOOTH = { inline: 'center', block: 'nearest', behavior: 'auto' }
const INSTANT = { inline: 'center', block: 'nearest', behavior: 'instant' }

/** The visible texts of a tile: label above, short month and day of the month in the box. */
function expectTileTexts(element: HTMLElement, label: string, month: string, day: string) {
  expect(within(element).getByText(label)).toBeInTheDocument()
  expect(within(element).getByText(month)).toBeInTheDocument()
  expect(within(element).getByText(day)).toBeInTheDocument()
}

describe('DayPicker', () => {
  it('is a modal titled "Choose a day" with a "Dates" track, the arrows and a "Today" button', async () => {
    await renderOpenPicker()

    const dialog = screen.getByRole('dialog', { name: 'Choose a day' })
    expect(within(dialog).getByRole('heading', { name: 'Choose a day' })).toBeInTheDocument()
    expect(within(dialog).getByRole('list', { name: 'Dates' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Previous date' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Next date' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Today' })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeInTheDocument()
  })

  it('renders nothing while closed', () => {
    renderPicker({ open: false })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  describe('Day picker dates', () => {
    it('Three days in the center: Today Dec 21 (highlighted) between Yesterday Dec 20 and Tomorrow Dec 22', async () => {
      await renderOpenPicker()
      const all = tiles()
      const todayIndex = all.indexOf(tile(NAMES.today))

      expect(todayIndex).toBe(28)
      expectTileTexts(nth(all, todayIndex - 1), 'Yesterday', 'Dec', '20')
      expectTileTexts(nth(all, todayIndex), 'Today', 'Dec', '21')
      expectTileTexts(nth(all, todayIndex + 1), 'Tomorrow', 'Dec', '22')
      expect(nth(all, todayIndex - 1)).toHaveAccessibleName(NAMES.yesterday)
      expect(nth(all, todayIndex + 1)).toHaveAccessibleName(NAMES.tomorrow)

      // Highlighted: today's tile only.
      expect(tile(NAMES.today)).toHaveAttribute('aria-current', 'date')
      expect(within(track()).getAllByRole('button', { current: 'date' })).toEqual([tile(NAMES.today)])
      expect(within(tile(NAMES.today)).getByText('21').parentElement).toHaveClass('border-today', 'bg-today-soft')
      expect(within(tile(NAMES.tomorrow)).getByText('22').parentElement).not.toHaveClass('border-today')
    })

    it('Three days in the center: the today tile is centered without animation on open and gets the focus', async () => {
      await renderOpenPicker()

      expect(tile(NAMES.today)).toHaveFocus()
      expect(centeredTile()).toBe(tile(NAMES.today))
      const instant = scrollCalls().filter((call) => call.options && (call.options as ScrollIntoViewOptions).behavior === 'instant')
      expect(instant).toEqual([{ element: tile(NAMES.today), options: INSTANT }])
      // The first scroll is the instant one, before anything animates.
      expect(scrollCalls()[0]).toEqual({ element: tile(NAMES.today), options: INSTANT })
      // Nothing other than today's tile was scrolled to.
      expect(scrollCalls().every((call) => call.element === tile(NAMES.today))).toBe(true)
    })

    it('Swiping to later / earlier dates: Wednesday Dec 23 follows Tomorrow and Saturday Dec 19 precedes Yesterday', async () => {
      await renderOpenPicker()
      const all = tiles()

      const after = nth(all, all.indexOf(tile(NAMES.tomorrow)) + 1)
      expectTileTexts(after, 'Wednesday', 'Dec', '23')
      expect(after).toHaveAccessibleName(NAMES.dec23)

      const before = nth(all, all.indexOf(tile(NAMES.yesterday)) - 1)
      expectTileTexts(before, 'Saturday', 'Dec', '19')
      expect(before).toHaveAccessibleName(NAMES.dec19)
    })

    it('Range ends: 57 tiles, the first reads Nov 23 and the last Jan 18, and none beyond them', async () => {
      await renderOpenPicker()
      const all = tiles()

      expect(all).toHaveLength(57)
      expect(within(track()).getAllByRole('listitem')).toHaveLength(57)
      expectTileTexts(nth(all, 0), 'Monday', 'Nov', '23')
      expect(nth(all, 0)).toHaveAccessibleName(NAMES.first)
      expectTileTexts(nth(all, 56), 'Monday', 'Jan', '18')
      expect(nth(all, 56)).toHaveAccessibleName(NAMES.last)
      expect(within(track()).queryByRole('button', { name: /November 22$/ })).not.toBeInTheDocument()
      expect(within(track()).queryByRole('button', { name: /January 19$/ })).not.toBeInTheDocument()
    })

    it('Range ends: the tiles are one per date, in order, from Nov 23, 2026 to Jan 18, 2027', async () => {
      await renderOpenPicker()
      const expected = [
        ...Array.from({ length: 8 }, (_, i) => ['Nov', String(23 + i)]),
        ...Array.from({ length: 31 }, (_, i) => ['Dec', String(1 + i)]),
        ...Array.from({ length: 18 }, (_, i) => ['Jan', String(1 + i)]),
      ]

      const actual = tiles().map((element) => {
        const box = within(element).getByText(/^\d+$/).parentElement as HTMLElement
        return [within(box).getByText(/^[A-Z][a-z]{2}$/).textContent, within(box).getByText(/^\d+$/).textContent]
      })

      expect(actual).toEqual(expected)
    })

    it('labels every other tile with its full weekday', async () => {
      await renderOpenPicker()
      const labels = tiles().map((element) => (element.getAttribute('aria-label') ?? '').split(',')[0] ?? '')
      const relative = ['Yesterday', 'Today', 'Tomorrow']

      expect(labels.filter((label) => relative.includes(label))).toEqual(relative)
      // Nov 23, 2026 is a Monday; the weekdays then repeat every 7 tiles.
      const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
      labels.forEach((label, index) => {
        if (index >= 27 && index <= 29) return
        expect(label).toBe(nth(weekdays, index % 7))
      })
    })

    it('Back to today: after moving away, "Today" brings today\'s tile back to the center', async () => {
      const { user } = await renderOpenPicker()
      await user.click(nextArrow())
      await user.click(nextArrow())
      await user.click(nextArrow())
      expect(centeredTile()).not.toBe(tile(NAMES.today))
      scrollIntoView.mockClear()

      await user.click(todayButton())

      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(scrollCalls()).toEqual([{ element: tile(NAMES.today), options: SMOOTH }])
      const all = tiles()
      const index = all.indexOf(tile(NAMES.today))
      expect(nth(all, index - 1)).toHaveAccessibleName(NAMES.yesterday)
      expect(nth(all, index + 1)).toHaveAccessibleName(NAMES.tomorrow)
    })

    it('Back to today: also works after opening on another date', async () => {
      const { user } = await renderOpenPicker({ initialDate: '2027-01-10' }, 'Sunday, Sunday, January 10')
      scrollIntoView.mockClear()

      await user.click(todayButton())

      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(scrollCalls()).toEqual([{ element: tile(NAMES.today), options: SMOOTH }])
    })

    it('an in-range `initialDate` is centered on open and gets the focus', async () => {
      await renderOpenPicker({ initialDate: '2026-12-23' }, NAMES.dec23)

      expect(centeredTile()).toBe(tile(NAMES.dec23))
      expect(scrollCalls()[0]).toEqual({ element: tile(NAMES.dec23), options: INSTANT })
      // Today keeps its highlight even when it is not centered.
      expect(tile(NAMES.today)).toHaveAttribute('aria-current', 'date')
    })

    it.each([
      ['the first date (Nov 23)', '2026-11-23', NAMES.first],
      ['the last date (Jan 18)', '2027-01-18', NAMES.last],
    ])('an `initialDate` on %s is still in range and centered', async (_case, initialDate, name) => {
      await renderOpenPicker({ initialDate }, name)
      expect(centeredTile()).toBe(tile(name))
    })

    it.each([
      ['one day before the range (Nov 22)', '2026-11-22'],
      ['one day after the range (Jan 19)', '2027-01-19'],
      ['far in the past', '2026-01-05'],
      ['far in the future', '2027-06-01'],
      ['null', null],
    ])('an out-of-range `initialDate` falls back to today: %s', async (_case, initialDate) => {
      await renderOpenPicker({ initialDate })

      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(tile(NAMES.today)).toHaveFocus()
      expect(scrollCalls()[0]).toEqual({ element: tile(NAMES.today), options: INSTANT })
      expect(tiles()).toHaveLength(57)
    })

    it('a tile click calls `onSelect` with its date, and the picker does not close itself', async () => {
      const { user, onSelect, onOpenChange } = await renderOpenPicker()

      await user.click(tile(NAMES.dec23))

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('2026-12-23')
      expect(onOpenChange).not.toHaveBeenCalled()
      expect(screen.getByRole('dialog', { name: 'Choose a day' })).toBeInTheDocument()
    })

    it.each([
      ['today', NAMES.today, '2026-12-21'],
      ['the first tile', NAMES.first, '2026-11-23'],
      ['the last tile', NAMES.last, '2027-01-18'],
    ])('a click on %s calls `onSelect` with its date', async (_case, name, date) => {
      const { user, onSelect } = await renderOpenPicker()

      await user.click(tile(name))

      expect(onSelect).toHaveBeenCalledExactlyOnceWith(date)
    })

    it('Enter on the focused tile calls `onSelect` with its date', async () => {
      const { user, onSelect } = await renderOpenPicker()

      await user.keyboard('{Enter}')

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('2026-12-21')
    })

    it('Escape calls `onOpenChange(false)` and not `onSelect`', async () => {
      const { user, onOpenChange, onSelect } = await renderOpenPicker()

      await user.keyboard('{Escape}')

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('the close button calls `onOpenChange(false)` and not `onSelect`', async () => {
      const { user, onOpenChange, onSelect } = await renderOpenPicker()

      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('a click on the overlay calls `onOpenChange(false)`', async () => {
      const { user, onOpenChange, onSelect } = await renderOpenPicker()
      const overlay = screen.getByRole('dialog').previousElementSibling

      await user.click(overlay as Element)

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('reopening centers the initial date again, without animation', async () => {
      const { user, rerender, allProps } = await renderOpenPicker()
      await user.click(nextArrow())
      await user.click(nextArrow())
      expect(centeredTile()).toHaveAccessibleName(NAMES.dec23)

      rerender(<DayPicker {...allProps} open={false} />)
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      scrollIntoView.mockClear()
      rerender(<DayPicker {...allProps} open />)

      await screen.findByRole('dialog', { name: 'Choose a day' })
      await waitFor(() => expect(tile(NAMES.today)).toHaveFocus())
      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(scrollCalls()[0]).toEqual({ element: tile(NAMES.today), options: INSTANT })
    })

    it('a new `initialDate` while open centers that date', async () => {
      const { rerender, allProps } = await renderOpenPicker()
      scrollIntoView.mockClear()

      rerender(<DayPicker {...allProps} initialDate="2026-12-23" />)

      expect(centeredTile()).toBe(tile(NAMES.dec23))
      expect(scrollCalls()[0]).toEqual({ element: tile(NAMES.dec23), options: INSTANT })
    })
  })

  describe('Day picker centered tile', () => {
    it('Center tile stands out: only the "Today" tile is centered, full size and sharp', async () => {
      await renderOpenPicker()

      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(tile(NAMES.today).closest('li')).toHaveAttribute('data-centered')
      expect(tile(NAMES.yesterday).closest('li')).not.toHaveAttribute('data-centered')
      expect(tile(NAMES.tomorrow).closest('li')).not.toHaveAttribute('data-centered')
    })

    // Scale, blur and opacity have no ARIA equivalent, so the classes are the behavior (design.md Decision 7).
    it('Center tile stands out: "Yesterday" and "Tomorrow" are smaller and slightly blurred, "Today" is not', async () => {
      await renderOpenPicker()
      const side = ['scale-[0.85]', 'blur-[1.5px]', 'opacity-60']

      expect(tile(NAMES.yesterday)).toHaveClass(...side)
      expect(tile(NAMES.tomorrow)).toHaveClass(...side)
      expect(tile(NAMES.today)).toHaveClass('scale-100', 'opacity-100')
      for (const name of side) expect(tile(NAMES.today)).not.toHaveClass(name)
      // Every tile but the centered one is a side tile.
      expect(tiles().filter((element) => !element.classList.contains('blur-[1.5px]'))).toEqual([tile(NAMES.today)])
    })

    it('the centered look follows `data-centered` when it moves', async () => {
      const { user } = await renderOpenPicker()

      await user.click(nextArrow())

      expect(tile(NAMES.tomorrow)).toHaveClass('scale-100', 'opacity-100')
      expect(tile(NAMES.tomorrow)).not.toHaveClass('blur-[1.5px]')
      expect(tile(NAMES.today)).toHaveClass('scale-[0.85]', 'blur-[1.5px]', 'opacity-60')
      // Today keeps its teal highlight while blurred.
      expect(tile(NAMES.today)).toHaveAttribute('aria-current', 'date')
    })

    it('Tapping a side tile: with "Today" centered, a tap on "Tomorrow" calls `onSelect` with tomorrow', async () => {
      const { user, onSelect } = await renderOpenPicker()

      await user.click(tile(NAMES.tomorrow))

      expect(onSelect).toHaveBeenCalledExactlyOnceWith('2026-12-22')
    })

    it('a pointer click on a side tile does not move the center, and still calls `onSelect`', async () => {
      const { user, onSelect } = await renderOpenPicker()
      scrollIntoView.mockClear()

      await user.click(tile(NAMES.tomorrow))

      // The click focused the tile (as browsers do on mousedown), but that focus is ignored.
      expect(tile(NAMES.tomorrow)).toHaveFocus()
      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(scrollIntoView).not.toHaveBeenCalled()
      expect(onSelect).toHaveBeenCalledExactlyOnceWith('2026-12-22')
    })

    it('a tile that receives keyboard focus with Tab moves to the center', async () => {
      const { user } = await renderOpenPicker()
      scrollIntoView.mockClear()

      await user.tab()

      expect(tile(NAMES.tomorrow)).toHaveFocus()
      expect(centeredTile()).toBe(tile(NAMES.tomorrow))
      expect(lastScroll()).toEqual({ element: tile(NAMES.tomorrow), options: SMOOTH })

      await user.tab()

      expect(tile(NAMES.dec23)).toHaveFocus()
      expect(centeredTile()).toBe(tile(NAMES.dec23))
      expect(lastScroll()).toEqual({ element: tile(NAMES.dec23), options: SMOOTH })
    })

    it('Shift+Tab moves focus and the center to the previous tile', async () => {
      const { user } = await renderOpenPicker()
      scrollIntoView.mockClear()

      await user.tab({ shift: true })

      expect(tile(NAMES.yesterday)).toHaveFocus()
      expect(centeredTile()).toBe(tile(NAMES.yesterday))
      expect(lastScroll()).toEqual({ element: tile(NAMES.yesterday), options: SMOOTH })
    })

    it('programmatic `focus()` on a tile moves it to the center', async () => {
      await renderOpenPicker()
      scrollIntoView.mockClear()

      act(() => tile(NAMES.dec19).focus())

      expect(tile(NAMES.dec19)).toHaveFocus()
      expect(centeredTile()).toBe(tile(NAMES.dec19))
      expect(lastScroll()).toEqual({ element: tile(NAMES.dec19), options: SMOOTH })
    })
  })

  describe('Day picker arrows', () => {
    it('Next date: the "Tomorrow" tile, Dec 22, moves to the center', async () => {
      const { user } = await renderOpenPicker()
      scrollIntoView.mockClear()

      await user.click(nextArrow())

      expect(centeredTile()).toBe(tile(NAMES.tomorrow))
      expectTileTexts(centeredTile(), 'Tomorrow', 'Dec', '22')
      expect(scrollCalls()).toEqual([{ element: tile(NAMES.tomorrow), options: SMOOTH }])
      // Away from the ends, the arrow keeps the focus, so repeated taps keep moving.
      expect(nextArrow()).toHaveFocus()
    })

    it('Previous date: the "Yesterday" tile, Dec 20, moves to the center', async () => {
      const { user } = await renderOpenPicker()
      scrollIntoView.mockClear()

      await user.click(prevArrow())

      expect(centeredTile()).toBe(tile(NAMES.yesterday))
      expectTileTexts(centeredTile(), 'Yesterday', 'Dec', '20')
      expect(scrollCalls()).toEqual([{ element: tile(NAMES.yesterday), options: SMOOTH }])
      expect(prevArrow()).toHaveFocus()
    })

    it('each activation moves the center by one date, in both directions', async () => {
      const { user, onSelect } = await renderOpenPicker()

      await user.click(nextArrow())
      await user.click(nextArrow())
      expect(centeredTile()).toBe(tile(NAMES.dec23))
      expect(lastScroll()).toEqual({ element: tile(NAMES.dec23), options: SMOOTH })

      await user.click(prevArrow())
      await user.click(prevArrow())
      await user.click(prevArrow())
      expect(centeredTile()).toBe(tile(NAMES.yesterday))
      expect(lastScroll()).toEqual({ element: tile(NAMES.yesterday), options: SMOOTH })

      // The arrows only move the tiles; they never choose a day.
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('the arrows work from the keyboard (Enter)', async () => {
      const { user } = await renderOpenPicker()
      act(() => nextArrow().focus())

      await user.keyboard('{Enter}')

      expect(centeredTile()).toBe(tile(NAMES.tomorrow))
    })

    it('both arrows are enabled while today is centered', async () => {
      await renderOpenPicker()
      expect(prevArrow()).toBeEnabled()
      expect(nextArrow()).toBeEnabled()
    })

    it('Range end: with Jan 18, the last date, centered, "Next date" is disabled and "Previous date" enabled', async () => {
      await renderOpenPicker({ initialDate: '2027-01-18' }, NAMES.last)

      expect(centeredTile()).toBe(tile(NAMES.last))
      expect(nextArrow()).toBeDisabled()
      expect(prevArrow()).toBeEnabled()
    })

    it('Range end: with Nov 23, the first date, centered, "Previous date" is disabled and "Next date" enabled', async () => {
      await renderOpenPicker({ initialDate: '2026-11-23' }, NAMES.first)

      expect(centeredTile()).toBe(tile(NAMES.first))
      expect(prevArrow()).toBeDisabled()
      expect(nextArrow()).toBeEnabled()
    })

    it('Range end: stepping from today with "Next date" stops at Jan 18 after 28 dates', async () => {
      const { user } = await renderOpenPicker()

      for (let step = 1; step <= 27; step += 1) {
        await user.click(nextArrow())
        expect(nextArrow()).toBeEnabled()
      }
      await user.click(nextArrow())

      expect(centeredTile()).toBe(tile(NAMES.last))
      expect(nextArrow()).toBeDisabled()
      expect(prevArrow()).toBeEnabled()
    }, WALK_TIMEOUT)

    it('Range end: stepping from today with "Previous date" stops at Nov 23 after 28 dates', async () => {
      const { user } = await renderOpenPicker()

      for (let step = 1; step <= 27; step += 1) {
        await user.click(prevArrow())
        expect(prevArrow()).toBeEnabled()
      }
      await user.click(prevArrow())

      expect(centeredTile()).toBe(tile(NAMES.first))
      expect(prevArrow()).toBeDisabled()
      expect(nextArrow()).toBeEnabled()
    }, WALK_TIMEOUT)

    it('when "Next date" disables itself at the last date while focused, focus moves to the centered tile', async () => {
      const { user } = await renderOpenPicker({ initialDate: '2027-01-17' }, 'Sunday, Sunday, January 17')

      await user.click(nextArrow())

      expect(nextArrow()).toBeDisabled()
      expect(centeredTile()).toBe(tile(NAMES.last))
      expect(tile(NAMES.last)).toHaveFocus()
      expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    })

    it('when "Previous date" disables itself at the first date while focused (keyboard), focus moves to the centered tile', async () => {
      const { user } = await renderOpenPicker({ initialDate: '2026-11-24' }, 'Tuesday, Tuesday, November 24')
      act(() => prevArrow().focus())

      await user.keyboard('{Enter}')

      expect(prevArrow()).toBeDisabled()
      expect(centeredTile()).toBe(tile(NAMES.first))
      expect(tile(NAMES.first)).toHaveFocus()
    })

    it('"Today" re-enables an arrow that was disabled at a range end', async () => {
      const { user } = await renderOpenPicker({ initialDate: '2027-01-18' }, NAMES.last)
      expect(nextArrow()).toBeDisabled()

      await user.click(todayButton())

      expect(centeredTile()).toBe(tile(NAMES.today))
      expect(nextArrow()).toBeEnabled()
      expect(prevArrow()).toBeEnabled()
    })
  })
})
