import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeEmployee } from '../../../test/factories'
import { EmployeePicker, type EmployeePickerProps } from './EmployeePicker'

// Catalog order is deliberately not alphabetical.
const employees = [
  makeEmployee({ employeesId: 1, firstName: 'Mark', lastName: 'Lee', title: 'Supervisor' }),
  makeEmployee({ employeesId: 2, firstName: 'Ann', lastName: 'Marsh' }),
  makeEmployee({ employeesId: 3, firstName: 'Omar', lastName: 'Diaz', status: 'Terminated' }),
  makeEmployee({ employeesId: 4, firstName: 'Mark', lastName: 'Adams', title: 'Driver' }),
  makeEmployee({ employeesId: 5, firstName: 'Bea', lastName: 'Cole', legalName: 'Marigold Contracting LLC' }),
  makeEmployee({ employeesId: 6, firstName: 'Ann', lastName: 'Baker' }),
  makeEmployee({ employeesId: 7, firstName: 'Tamara', lastName: 'Young' }),
]

const ACTIVE_SORTED = ['Ann Baker', 'Ann Marsh', 'Bea Cole', 'Mark Adams', 'Mark Lee', 'Tamara Young']

function renderPicker(props: Partial<EmployeePickerProps> = {}) {
  const handlers = {
    onOpenChange: vi.fn(),
    onSelect: vi.fn(),
    onSkip: vi.fn(),
  }
  const user = userEvent.setup()
  const allProps: EmployeePickerProps = { open: true, employees, ...handlers, ...props }
  const view = render(<EmployeePicker {...allProps} />)
  return { user, ...handlers, ...view, allProps }
}

function list() {
  return screen.getByRole('listbox', { name: 'Employees' })
}

function options() {
  return within(list()).queryAllByRole('option')
}

function searchInput() {
  return screen.getByRole('combobox', { name: 'Search your name' })
}

function expectListed(names: readonly string[]) {
  const items = options()
  expect(items).toHaveLength(names.length)
  names.forEach((name, index) => expect(items[index]).toHaveTextContent(name))
}

/** The avatar is decorative (aria-hidden); its highlight has no ARIA equivalent, so the class is the behavior. */
function avatarOf(option: HTMLElement) {
  const avatar = option.querySelector('[aria-hidden="true"]')
  expect(avatar).not.toBeNull()
  return avatar as HTMLElement
}

describe('EmployeePicker', () => {
  describe('Identify the user on first visit', () => {
    it('First visit: shows the "Who are you?" dialog with its description', () => {
      renderPicker()
      const dialog = screen.getByRole('dialog', { name: 'Who are you?' })
      expect(dialog).toHaveAccessibleDescription("We'll show your week first. Saved on this device.")
      expect(within(dialog).getByRole('heading', { name: 'Who are you?' })).toBeInTheDocument()
    })

    it('renders nothing while closed', () => {
      renderPicker({ open: false })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    it('First visit: lists only employees with status "Active", sorted by first name then last name', () => {
      renderPicker()
      expectListed(ACTIVE_SORTED)
      expect(within(list()).queryByText(/Omar Diaz/)).not.toBeInTheDocument()
    })

    it('shows each employee title', () => {
      renderPicker()
      const items = options()
      expect(items[3]).toHaveTextContent('Driver')
      expect(items[4]).toHaveTextContent('Supervisor')
      expect(items[0]).toHaveTextContent('Labor')
    })

    it('focuses the search field when it opens', async () => {
      renderPicker()
      await waitFor(() => expect(searchInput()).toHaveFocus())
      expect(searchInput()).toHaveValue('')
    })

    it('Searching the picker: "mar" lists only active employees whose first or last name contains "mar"', async () => {
      const { user } = renderPicker()

      await user.type(searchInput(), 'mar')

      // Omar Diaz is Terminated; Bea Cole only matches through legalName.
      expectListed(['Ann Marsh', 'Mark Adams', 'Mark Lee', 'Tamara Young'])
    })

    it.each(['MAR', 'Mar', 'mAR'])('Searching the picker: matching ignores case (%s)', async (query) => {
      const { user } = renderPicker()

      await user.type(searchInput(), query)

      expectListed(['Ann Marsh', 'Mark Adams', 'Mark Lee', 'Tamara Young'])
    })

    it('Searching the picker: matches the full name "First Last"', async () => {
      const { user } = renderPicker()

      await user.type(searchInput(), 'ann mar')

      expectListed(['Ann Marsh'])
    })

    it('Searching the picker: shows "No matches" when no active employee matches', async () => {
      const { user } = renderPicker()

      await user.type(searchInput(), 'omar')

      expect(within(list()).getByText('No matches')).toBeInTheDocument()
      expect(options()).toHaveLength(0)
    })

    it('Continuing without choosing: "Continue without choosing" calls onSkip only', async () => {
      const { user, onSkip, onSelect, onOpenChange } = renderPicker()

      await user.click(screen.getByRole('button', { name: 'Continue without choosing' }))

      expect(onSkip).toHaveBeenCalledOnce()
      expect(onSelect).not.toHaveBeenCalled()
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  describe('selection', () => {
    it('clicking an employee calls onSelect with their employeesId', async () => {
      const { user, onSelect, onSkip } = renderPicker()

      await user.click(within(list()).getByText('Tamara Young'))

      expect(onSelect).toHaveBeenCalledExactlyOnceWith(7)
      expect(onSkip).not.toHaveBeenCalled()
    })

    it('Enter after typing picks the first match', async () => {
      const { user, onSelect } = renderPicker()

      await user.type(searchInput(), 'mar{Enter}')

      expect(onSelect).toHaveBeenCalledExactlyOnceWith(2)
    })

    it('arrow keys move through the list and Enter picks the selected employee', async () => {
      const { user, onSelect } = renderPicker()
      await waitFor(() => expect(searchInput()).toHaveFocus())

      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(options()[2]).toHaveAttribute('aria-selected', 'true')
      await user.keyboard('{Enter}')

      expect(onSelect).toHaveBeenCalledExactlyOnceWith(5)
    })

    it('highlights the avatar of `selectedEmployeeId` only', () => {
      renderPicker({ selectedEmployeeId: 4 })
      const items = options()
      items.forEach((item, index) => {
        if (index === 3) {
          expect(item).toHaveTextContent('Mark Adams')
          expect(avatarOf(item)).toHaveClass('text-me-highlight')
        } else {
          expect(avatarOf(item)).not.toHaveClass('text-me-highlight')
        }
      })
    })

    it('highlights no avatar without `selectedEmployeeId`', () => {
      renderPicker()
      for (const item of options()) {
        expect(avatarOf(item)).not.toHaveClass('text-me-highlight')
      }
    })
  })

  describe('dismissing', () => {
    it('Escape calls only onOpenChange(false)', async () => {
      const { user, onOpenChange, onSelect, onSkip } = renderPicker()
      await waitFor(() => expect(searchInput()).toHaveFocus())

      await user.keyboard('{Escape}')

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(onSelect).not.toHaveBeenCalled()
      expect(onSkip).not.toHaveBeenCalled()
    })

    it('Escape with a query typed calls only onOpenChange(false)', async () => {
      const { user, onOpenChange, onSelect, onSkip } = renderPicker()
      await user.type(searchInput(), 'mar')

      await user.keyboard('{Escape}')

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(onSelect).not.toHaveBeenCalled()
      expect(onSkip).not.toHaveBeenCalled()
    })

    it('the "Close" button calls only onOpenChange(false)', async () => {
      const { user, onOpenChange, onSelect, onSkip } = renderPicker()

      await user.click(screen.getByRole('button', { name: 'Close' }))

      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
      expect(onSelect).not.toHaveBeenCalled()
      expect(onSkip).not.toHaveBeenCalled()
    })

    it('the query is empty again when the picker reopens', async () => {
      const { user, rerender, allProps } = renderPicker()
      await user.type(searchInput(), 'mar')
      expectListed(['Ann Marsh', 'Mark Adams', 'Mark Lee', 'Tamara Young'])

      rerender(<EmployeePicker {...allProps} open={false} />)
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      rerender(<EmployeePicker {...allProps} open />)

      expect(searchInput()).toHaveValue('')
      expectListed(ACTIVE_SORTED)
    })
  })
})
