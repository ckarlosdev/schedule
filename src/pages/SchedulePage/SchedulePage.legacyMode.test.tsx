import { screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { formatWeekdayMonthDay, type IsoDate } from '../../lib/dates'
import {
  LEGACY_MODE_KEY,
  MARIA_ID,
  MODE_KEY,
  MONDAY,
  WEEK_DATES,
  dayRow,
  dismissDayPicker,
  employeeNameOf,
  findWeekList,
  jobNumbersOn,
  renderSchedulePage,
  rowJobCount,
  setupSchedulePageEnv,
  storedIdentity,
  storedMode,
} from '../../test/schedulePage'

/**
 * my-schedule spec "Mode remembered by the previous version" (change quieter-start-and-day-nav,
 * task 1.5; design.md Decision 2 "One-time reset of the stored mode" and Decision 6).
 *
 * `preferences.ts` removes the legacy `sq.mode` key once, when the module is evaluated. So the device
 * state of the previous version (a chosen employee plus `sq.mode = mine`) is seeded in `vi.hoisted`,
 * which runs before this file's imports are evaluated, and therefore before `preferences.ts` (pulled
 * in by the SchedulePage import graph) runs its reset. The storage right after the imports is the
 * state the updated app starts with; the per-test `beforeEach` clears `localStorage`, so the test
 * puts that exact snapshot back before rendering and writes nothing else.
 */

const SEEDED_IDENTITY = vi.hoisted(() => {
  const identity = JSON.stringify({ employeeId: 206 })
  window.localStorage.clear()
  window.localStorage.setItem('sq.identity', identity)
  window.localStorage.setItem('sq.mode', 'mine')
  return identity
})

/** `localStorage` once every module of this file (including `preferences.ts`) has been evaluated. */
const STORAGE_AFTER_LOAD: Record<string, string> = Object.fromEntries(
  Array.from({ length: localStorage.length }, (_, index) => {
    const key = localStorage.key(index)!
    return [key, localStorage.getItem(key)!]
  }),
)

setupSchedulePageEnv()

const MARIA = employeeNameOf(MARIA_ID)
const dayName = (date: IsoDate) => formatWeekdayMonthDay(date)

function modeRadio(name: 'My week' | 'Everyone') {
  return within(screen.getByRole('radiogroup', { name: 'Schedule mode' })).getByRole('radio', { name })
}

function restoreStorageAfterLoad() {
  for (const [key, value] of Object.entries(STORAGE_AFTER_LOAD)) localStorage.setItem(key, value)
}

describe('Mode remembered by the previous version', () => {
  it('loading the app removes the legacy sq.mode, keeps sq.identity and writes no sq.mode.v2', () => {
    expect(SEEDED_IDENTITY).toBe(JSON.stringify({ employeeId: MARIA_ID }))
    expect(STORAGE_AFTER_LOAD).toEqual({ 'sq.identity': SEEDED_IDENTITY })
    expect(STORAGE_AFTER_LOAD[LEGACY_MODE_KEY]).toBeUndefined()
    expect(STORAGE_AFTER_LOAD[MODE_KEY]).toBeUndefined()
  })

  it('a stored employee and a legacy "My week" open in "Everyone" with the same employee; after selecting "My week", later visits open in "My week"', async () => {
    restoreStorageAfterLoad()
    const { user, unmount } = renderSchedulePage('/', { identity: null })
    await dismissDayPicker(user)

    const list = await findWeekList()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
    expect(modeRadio('Everyone')).toHaveAttribute('aria-checked', 'true')
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'false')
    for (const date of WEEK_DATES) {
      expect(rowJobCount(dayRow(list, dayName(date)))).toBe(jobNumbersOn(date).length)
    }
    expect(storedIdentity()).toEqual({ employeeId: MARIA_ID })

    await user.click(modeRadio('My week'))
    expect(storedMode()).toBe('mine')
    expect(localStorage.getItem(LEGACY_MODE_KEY)).toBeNull()
    expect(rowJobCount(dayRow(await findWeekList(), dayName(MONDAY)))).toBe(1)

    // A later visit on the same device.
    unmount()
    const later = renderSchedulePage('/', { identity: null })
    await later.dismissDayPicker()
    const reopened = await findWeekList()
    expect(modeRadio('My week')).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('button', { name: `Identity: ${MARIA}` })).toBeInTheDocument()
    expect(dayRow(reopened, dayName(MONDAY))).toHaveAccessibleName(`${dayName(MONDAY)}: 1 job`)
  })
})
