import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/**
 * `preferences.ts` (change quieter-start-and-day-nav, task 1.5; design.md Decision 2 "One-time reset
 * of the stored mode" and Decision 6; my-schedule spec "Mode remembered by the previous version").
 *
 * The legacy `sq.mode` key is removed when the module is evaluated, so each test seeds
 * `localStorage` first, then calls `vi.resetModules()` and imports the module dynamically: that
 * evaluates a fresh copy of `preferences.ts` (and `storedValue.ts`) against the seeded storage.
 */

async function loadPreferences() {
  vi.resetModules()
  return import('./preferences')
}

beforeEach(() => {
  localStorage.clear()
})
afterEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

describe('preferences', () => {
  it('stores the mode under sq.mode.v2, keeps sq.identity, and names sq.mode as the legacy key', async () => {
    const preferences = await loadPreferences()
    expect(preferences.MODE_STORAGE_KEY).toBe('sq.mode.v2')
    expect(preferences.LEGACY_MODE_STORAGE_KEY).toBe('sq.mode')
    expect(preferences.IDENTITY_STORAGE_KEY).toBe('sq.identity')
  })

  // Change day-view-all-names-and-comments, design.md Decision 5 (the store itself is covered in
  // useCrewView.test.tsx).
  it('stores the crew view under sq.crewView; the legacy mode reset leaves it alone', async () => {
    localStorage.setItem('sq.crewView', 'summary')
    localStorage.setItem('sq.mode', 'mine')

    const preferences = await loadPreferences()

    expect(preferences.CREW_VIEW_STORAGE_KEY).toBe('sq.crewView')
    expect(preferences.crewViewStore.key).toBe('sq.crewView')
    expect(localStorage.getItem('sq.crewView')).toBe('summary')
    expect(preferences.crewViewStore.get()).toBe('summary')
  })

  describe('Mode remembered by the previous version', () => {
    it('a legacy sq.mode = "mine" is removed on load; sq.identity is kept and the stored mode reads as unset', async () => {
      localStorage.setItem('sq.identity', '{"employeeId":206}')
      localStorage.setItem('sq.mode', 'mine')

      const { identityStore, modeStore } = await loadPreferences()

      expect(localStorage.getItem('sq.mode')).toBeNull()
      expect(localStorage.getItem('sq.mode.v2')).toBeNull()
      expect(localStorage.getItem('sq.identity')).toBe('{"employeeId":206}')
      expect(identityStore.get()).toEqual({ employeeId: 206 })
      expect(modeStore.get()).toBeNull()
    })

    it.each([['everyone'], ['mine'], ['garbage']])('a legacy sq.mode = %j is removed on load', async (raw) => {
      localStorage.setItem('sq.mode', raw)
      await loadPreferences()
      expect(localStorage.getItem('sq.mode')).toBeNull()
    })

    it('a skipped identity is kept as well', async () => {
      localStorage.setItem('sq.identity', '{"skipped":true}')
      localStorage.setItem('sq.mode', 'mine')

      const { identityStore } = await loadPreferences()

      expect(localStorage.getItem('sq.identity')).toBe('{"skipped":true}')
      expect(identityStore.get()).toEqual({ skipped: true })
    })

    it('after selecting "My week", sq.mode.v2 = "mine" is stored and survives later loads', async () => {
      localStorage.setItem('sq.identity', '{"employeeId":206}')
      localStorage.setItem('sq.mode', 'mine')
      const first = await loadPreferences()
      first.modeStore.set('mine')
      expect(localStorage.getItem('sq.mode.v2')).toBe('mine')
      expect(localStorage.getItem('sq.mode')).toBeNull()

      // A later visit: the module is evaluated again.
      const later = await loadPreferences()
      expect(localStorage.getItem('sq.mode.v2')).toBe('mine')
      expect(later.modeStore.get()).toBe('mine')
      expect(later.identityStore.get()).toEqual({ employeeId: 206 })
    })
  })

  it('an unavailable localStorage (removeItem throws) does not break loading the module', async () => {
    localStorage.setItem('sq.mode', 'mine')
    const removeItem = vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('The operation is insecure.', 'SecurityError')
    })

    const preferences = await loadPreferences()

    expect(removeItem).toHaveBeenCalledWith('sq.mode')
    expect(preferences.modeStore.get()).toBeNull()
  })
})
