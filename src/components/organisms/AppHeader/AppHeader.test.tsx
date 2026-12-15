import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeEmployee, makeJob } from '../../../test/factories'
import { AppHeader, type AppHeaderProps } from './AppHeader'

const jobs = [
  makeJob({ jobsId: 1, number: '2402', name: 'Oak Plaza' }),
  makeJob({ jobsId: 2, number: '2415', name: 'Smith Residence' }),
]

const employees = [
  makeEmployee({ employeesId: 11, firstName: 'Austin', lastName: 'Brandt' }),
  makeEmployee({ employeesId: 12, firstName: 'Ann', lastName: 'Smith', status: 'Terminated' }),
]

function renderHeader(props: Partial<AppHeaderProps> = {}) {
  const handlers = {
    onPreviousWeek: vi.fn(),
    onNextWeek: vi.fn(),
    onToday: vi.fn(),
    onSearchSelect: vi.fn(),
    onChangeIdentity: vi.fn(),
    onClearIdentity: vi.fn(),
    onModeChange: vi.fn(),
    onClearFilter: vi.fn(),
  }
  const user = userEvent.setup()
  render(
    <AppHeader
      rangeLabel="Dec 6 – 12, 2026"
      jobs={jobs}
      employees={employees}
      employeeName="Austin Brandt"
      mode="mine"
      filterLabel={null}
      {...handlers}
      {...props}
    />,
  )
  return { user, ...handlers }
}

/** Every callback except `except` must not have been called. */
function expectOnlyCalled(handlers: Record<string, ReturnType<typeof vi.fn>>, except: string) {
  for (const [name, fn] of Object.entries(handlers)) {
    if (name !== except) {
      expect(fn, name).not.toHaveBeenCalled()
    }
  }
}

describe('AppHeader', () => {
  it('the root is a <header> (banner) with the brand', () => {
    renderHeader()
    const banner = screen.getByRole('banner')
    expect(banner.tagName).toBe('HEADER')
    expect(within(banner).getByRole('img', { name: 'HM Brandt Demolition' })).toBeInTheDocument()
  })

  describe('Company logo in the header (app-branding)', () => {
    it('Header on a phone: renders the logo image with alt "HM Brandt Demolition" and its intrinsic size', () => {
      renderHeader()
      const logo = within(screen.getByRole('banner')).getByRole('img', { name: 'HM Brandt Demolition' })
      expect(logo.tagName).toBe('IMG')
      expect(logo).toHaveAttribute('alt', 'HM Brandt Demolition')
      expect(logo.getAttribute('src')).toMatch(/hmbLogo.*\.png/)
      // The intrinsic size reserves the logo's space while it loads (design.md Decision 7).
      expect(logo).toHaveAttribute('width', '767')
      expect(logo).toHaveAttribute('height', '251')
    })

    it('Heading read by a screen reader: the level-one heading is "HM Brandt Demolition Schedule"', () => {
      renderHeader()
      const heading = within(screen.getByRole('banner')).getByRole('heading', { level: 1 })
      expect(heading).toHaveAccessibleName('HM Brandt Demolition Schedule')
      expect(heading).toContainElement(screen.getByRole('img', { name: 'HM Brandt Demolition' }))
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    })

    it('the heading has no visible "Schedule" text: the word is only for screen readers', () => {
      renderHeader()
      const heading = screen.getByRole('heading', { level: 1 })
      // The only text node in the heading is the visually hidden " Schedule" (sr-only is the behavior).
      const hidden = within(heading).getByText('Schedule')
      expect(hidden).toHaveClass('sr-only')
      expect(heading.textContent?.trim()).toBe('Schedule')
    })

    it('the old gradient brand mark is gone: the heading holds only the logo and the hidden text', () => {
      renderHeader()
      const heading = screen.getByRole('heading', { level: 1 })
      expect(Array.from(heading.children).map((child) => child.tagName)).toEqual(['IMG', 'SPAN'])
      expect(heading.querySelector('[aria-hidden="true"]')).toBeNull()
    })
  })

  it('shows the range label in the week navigation', () => {
    renderHeader()
    const nav = screen.getByRole('navigation', { name: 'Week navigation' })
    expect(within(nav).getByText('Dec 6 – 12, 2026')).toBeInTheDocument()
  })

  it('shows the search field and the identity menu', () => {
    renderHeader()
    expect(screen.getByRole('combobox', { name: 'Search job or employee' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Identity: Austin Brandt' })).toBeInTheDocument()
  })

  describe('Switch between My week and Everyone: visibility', () => {
    it('shows the "Schedule mode" switch when an employee is chosen', () => {
      renderHeader({ employeeName: 'Austin Brandt', mode: 'mine' })
      const group = screen.getByRole('radiogroup', { name: 'Schedule mode' })
      expect(within(group).getByRole('radio', { name: 'My week' })).toBeChecked()
      expect(within(group).getByRole('radio', { name: 'Everyone' })).not.toBeChecked()
    })

    it('reflects the "everyone" mode', () => {
      renderHeader({ mode: 'everyone' })
      expect(screen.getByRole('radio', { name: 'Everyone' })).toBeChecked()
      expect(screen.getByRole('radio', { name: 'My week' })).not.toBeChecked()
    })

    it('hides the switch when no employee is chosen', () => {
      renderHeader({ employeeName: null, mode: 'everyone' })
      expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
      expect(screen.queryByRole('radio', { name: 'My week' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Identity: Not set' })).toBeInTheDocument()
    })
  })

  describe('Visible and clearable active filter: visibility', () => {
    it('shows the filter chip with its label when a filter is active', () => {
      renderHeader({ filterLabel: 'Job 2402' })
      expect(screen.getByText('Job 2402')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument()
    })

    it('shows no filter chip when no filter is active', () => {
      renderHeader({ filterLabel: null })
      expect(screen.queryByRole('button', { name: 'Clear filter' })).not.toBeInTheDocument()
    })

    it('shows the chip and the switch together', () => {
      renderHeader({ employeeName: 'Austin Brandt', filterLabel: 'Austin Brandt' })
      expect(screen.getByRole('radiogroup', { name: 'Schedule mode' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument()
    })

    it('shows the chip without the switch', () => {
      renderHeader({ employeeName: null, filterLabel: 'Job 2402' })
      expect(screen.queryByRole('radiogroup', { name: 'Schedule mode' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Clear filter' })).toBeInTheDocument()
    })
  })

  describe('Clearing the filter: focus', () => {
    it('"Clear filter" moves focus to the "Search job or employee" field', async () => {
      const { user, onClearFilter } = renderHeader({ filterLabel: 'Job 2402' })
      await user.click(screen.getByRole('button', { name: 'Clear filter' }))
      expect(onClearFilter).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('combobox', { name: 'Search job or employee' })).toHaveFocus()
    })

    it('from the keyboard, focus lands on the search field', async () => {
      const { user, onClearFilter } = renderHeader({ filterLabel: 'Job 2402' })
      screen.getByRole('button', { name: 'Clear filter' }).focus()
      await user.keyboard('{Enter}')
      expect(onClearFilter).toHaveBeenCalledTimes(1)
      expect(screen.getByRole('combobox', { name: 'Search job or employee' })).toHaveFocus()
    })
  })

  describe('callback forwarding', () => {
    it('"Previous week" calls onPreviousWeek', async () => {
      const { user, ...handlers } = renderHeader()
      await user.click(screen.getByRole('button', { name: 'Previous week' }))
      expect(handlers.onPreviousWeek).toHaveBeenCalledOnce()
      expectOnlyCalled(handlers, 'onPreviousWeek')
    })

    it('"Next week" calls onNextWeek', async () => {
      const { user, ...handlers } = renderHeader()
      await user.click(screen.getByRole('button', { name: 'Next week' }))
      expect(handlers.onNextWeek).toHaveBeenCalledOnce()
      expectOnlyCalled(handlers, 'onNextWeek')
    })

    it('"Today" calls onToday', async () => {
      const { user, ...handlers } = renderHeader()
      await user.click(screen.getByRole('button', { name: 'Today' }))
      expect(handlers.onToday).toHaveBeenCalledOnce()
      expectOnlyCalled(handlers, 'onToday')
    })

    it('Switching to Everyone: selecting "Everyone" calls onModeChange("everyone")', async () => {
      const { user, ...handlers } = renderHeader({ mode: 'mine' })
      await user.click(screen.getByRole('radio', { name: 'Everyone' }))
      expect(handlers.onModeChange).toHaveBeenCalledExactlyOnceWith('everyone')
      expectOnlyCalled(handlers, 'onModeChange')
    })

    it('selecting "My week" calls onModeChange("mine")', async () => {
      const { user, ...handlers } = renderHeader({ mode: 'everyone' })
      await user.click(screen.getByRole('radio', { name: 'My week' }))
      expect(handlers.onModeChange).toHaveBeenCalledExactlyOnceWith('mine')
    })

    it('Clearing the filter: "Clear filter" calls onClearFilter', async () => {
      const { user, ...handlers } = renderHeader({ filterLabel: 'Job 2402' })
      await user.click(screen.getByRole('button', { name: 'Clear filter' }))
      expect(handlers.onClearFilter).toHaveBeenCalledOnce()
      expectOnlyCalled(handlers, 'onClearFilter')
    })

    it('identity "Change" calls onChangeIdentity', async () => {
      const { user, ...handlers } = renderHeader()
      await user.click(screen.getByRole('button', { name: 'Identity: Austin Brandt' }))
      await user.click(screen.getByRole('button', { name: 'Change' }))
      expect(handlers.onChangeIdentity).toHaveBeenCalledOnce()
      expectOnlyCalled(handlers, 'onChangeIdentity')
    })

    it('identity "Clear" calls onClearIdentity', async () => {
      const { user, ...handlers } = renderHeader()
      await user.click(screen.getByRole('button', { name: 'Identity: Austin Brandt' }))
      await user.click(screen.getByRole('button', { name: 'Clear' }))
      expect(handlers.onClearIdentity).toHaveBeenCalledOnce()
      expectOnlyCalled(handlers, 'onClearIdentity')
    })

    it('selecting a job suggestion calls onSearchSelect({ type: "job", id })', async () => {
      const { user, ...handlers } = renderHeader()
      const input = screen.getByRole('combobox', { name: 'Search job or employee' })

      await user.type(input, '2415')
      expect(screen.getByRole('group', { name: 'Jobs' })).toHaveTextContent('Smith Residence')
      await user.keyboard('{Enter}')

      expect(handlers.onSearchSelect).toHaveBeenCalledExactlyOnceWith({ type: 'job', id: 2 })
      expectOnlyCalled(handlers, 'onSearchSelect')
    })

    it('selecting an employee suggestion calls onSearchSelect({ type: "employee", id })', async () => {
      const { user, ...handlers } = renderHeader()
      const input = screen.getByRole('combobox', { name: 'Search job or employee' })

      await user.type(input, 'austin')
      await user.click(within(screen.getByRole('group', { name: 'Employees' })).getByText('Austin Brandt'))

      expect(handlers.onSearchSelect).toHaveBeenCalledExactlyOnceWith({ type: 'employee', id: 11 })
    })

    it('the header search uses the catalogs it is given (only Active employees)', async () => {
      const { user } = renderHeader()
      const input = screen.getByRole('combobox', { name: 'Search job or employee' })

      await user.type(input, 'smith')

      expect(screen.getByRole('group', { name: 'Jobs' })).toHaveTextContent('Smith Residence')
      expect(screen.queryByRole('group', { name: 'Employees' })).not.toBeInTheDocument()
    })
  })
})
