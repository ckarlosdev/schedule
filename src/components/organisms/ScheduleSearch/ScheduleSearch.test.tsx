import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { makeEmployee, makeJob } from '../../../test/factories'
import { ScheduleSearch, type ScheduleSearchProps } from './ScheduleSearch'

const jobs = [
  makeJob({ jobsId: 1, number: '2402', name: 'Oak Plaza' }),
  makeJob({ jobsId: 2, number: '2410', name: 'Smith Residence' }),
  makeJob({ jobsId: 3, number: '1240', name: 'River Barn' }),
  makeJob({ jobsId: 4, number: '3100', name: 'Goldsmith Garage' }),
]

const employees = [
  makeEmployee({ employeesId: 11, firstName: 'John', lastName: 'Smith', title: 'Supervisor' }),
  makeEmployee({ employeesId: 12, firstName: 'Ann', lastName: 'Smith', status: 'Terminated' }),
  makeEmployee({ employeesId: 13, firstName: 'Paula', lastName: 'Reed', legalName: 'Smith Contracting LLC' }),
  makeEmployee({ employeesId: 14, firstName: 'Smithy', lastName: 'Jones' }),
]

function renderSearch(props: Partial<ScheduleSearchProps> = {}) {
  const onSelect = vi.fn()
  const user = userEvent.setup()
  render(
    <>
      <ScheduleSearch jobs={jobs} employees={employees} onSelect={onSelect} {...props} />
      <button type="button">Outside button</button>
      <p>Outside text</p>
    </>,
  )
  const input = screen.getByRole('combobox', { name: 'Search job or employee' })
  return { user, onSelect, input }
}

function suggestions() {
  return screen.getByRole('listbox', { name: 'Suggestions' })
}

function querySuggestions() {
  return screen.queryByRole('listbox', { name: 'Suggestions' })
}

function group(name: 'Jobs' | 'Employees') {
  return within(suggestions()).getByRole('group', { name })
}

describe('ScheduleSearch', () => {
  it('renders a combobox named "Search job or employee"', () => {
    const { input } = renderSearch()
    expect(input).toHaveValue('')
    expect(input).toHaveAttribute('placeholder', 'Search job or employee')
  })

  describe('Unified search suggestions', () => {
    it('Searching by job number: "240" suggests the jobs whose number contains "240" under "Jobs"', async () => {
      const { user, input } = renderSearch()

      await user.type(input, '240')

      const options = within(group('Jobs')).getAllByRole('option')
      expect(options).toHaveLength(2)
      expect(options[0]).toHaveTextContent('#2402')
      expect(options[0]).toHaveTextContent('Oak Plaza')
      expect(options[1]).toHaveTextContent('#1240')
      expect(options[1]).toHaveTextContent('River Barn')
      expect(within(suggestions()).queryByRole('group', { name: 'Employees' })).not.toBeInTheDocument()
      expect(screen.queryByText('No matches')).not.toBeInTheDocument()
    })

    it('Searching by name: "smith" groups matching jobs under "Jobs" and active employees under "Employees"', async () => {
      const { user, input } = renderSearch()

      await user.type(input, 'smith')

      const jobOptions = within(group('Jobs')).getAllByRole('option')
      expect(jobOptions).toHaveLength(2)
      expect(jobOptions[0]).toHaveTextContent('Smith Residence')
      expect(jobOptions[1]).toHaveTextContent('Goldsmith Garage')

      const employeeOptions = within(group('Employees')).getAllByRole('option')
      expect(employeeOptions).toHaveLength(2)
      expect(employeeOptions[0]).toHaveTextContent('John Smith')
      expect(employeeOptions[0]).toHaveTextContent('Supervisor')
      expect(employeeOptions[1]).toHaveTextContent('Smithy Jones')
      expect(employeeOptions[1]).toHaveTextContent('Labor')

      // "Jobs" comes before "Employees".
      const headings = within(suggestions()).getAllByText(/^(Jobs|Employees)$/)
      expect(headings.map((heading) => heading.textContent)).toEqual(['Jobs', 'Employees'])
    })

    it('Searching by name: only Active employees are suggested (no Terminated, no legalName match)', async () => {
      const { user, input } = renderSearch()

      await user.type(input, 'smith')

      const employeeGroup = group('Employees')
      expect(within(employeeGroup).queryByText(/Ann Smith/)).not.toBeInTheDocument()
      expect(within(employeeGroup).queryByText(/Paula Reed/)).not.toBeInTheDocument()
    })

    it('Searching by name: a name that only matches a Terminated employee shows "No matches"', async () => {
      const { user, input } = renderSearch()

      await user.type(input, 'ann')

      expect(within(suggestions()).getByText('No matches')).toBeInTheDocument()
      expect(within(suggestions()).queryAllByRole('option')).toHaveLength(0)
    })

    it('No matches: text that matches no job and no active employee shows "No matches"', async () => {
      const { user, input } = renderSearch()

      await user.type(input, 'zzzz')

      expect(within(suggestions()).getByText('No matches')).toBeInTheDocument()
      expect(within(suggestions()).queryAllByRole('option')).toHaveLength(0)
      expect(within(suggestions()).queryByRole('group')).not.toBeInTheDocument()
    })

    it('matching ignores case', async () => {
      const { user, input } = renderSearch()

      await user.type(input, 'SMITH')

      expect(within(group('Jobs')).getAllByRole('option')).toHaveLength(2)
      expect(within(group('Employees')).getAllByRole('option')).toHaveLength(2)
    })

    it('shows at most 5 suggestions per group', async () => {
      const manyJobs = Array.from({ length: 8 }, (_, index) =>
        makeJob({ jobsId: index + 1, number: `70${index}`, name: `Lake House ${index}` }),
      )
      const manyEmployees = Array.from({ length: 8 }, (_, index) =>
        makeEmployee({ employeesId: index + 101, firstName: `Lake${index}`, lastName: 'Shore' }),
      )
      const { user, input } = renderSearch({ jobs: manyJobs, employees: manyEmployees })

      await user.type(input, 'lake')

      const jobOptions = within(group('Jobs')).getAllByRole('option')
      const employeeOptions = within(group('Employees')).getAllByRole('option')
      expect(jobOptions).toHaveLength(5)
      expect(employeeOptions).toHaveLength(5)
      expect(jobOptions[4]).toHaveTextContent('Lake House 4')
      expect(employeeOptions[4]).toHaveTextContent('Lake4 Shore')
    })
  })

  describe('list visibility', () => {
    it('shows no list while the query is blank, even when focused', async () => {
      const { user, input } = renderSearch()

      await user.click(input)
      expect(querySuggestions()).not.toBeInTheDocument()
      expect(input).toHaveAttribute('aria-expanded', 'false')

      await user.type(input, '   ')
      expect(querySuggestions()).not.toBeInTheDocument()
      expect(screen.queryByText('No matches')).not.toBeInTheDocument()
      expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('hides the list again when the query is erased', async () => {
      const { user, input } = renderSearch()

      await user.type(input, 'oak')
      expect(querySuggestions()).toBeInTheDocument()

      await user.clear(input)
      expect(querySuggestions()).not.toBeInTheDocument()
      expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('aria-expanded reflects whether the list is shown', async () => {
      const { user, input } = renderSearch()
      expect(input).toHaveAttribute('aria-expanded', 'false')

      await user.type(input, 'oak')
      expect(input).toHaveAttribute('aria-expanded', 'true')

      await user.keyboard('{Escape}')
      expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('Escape clears the field and closes the list', async () => {
      const { user, input, onSelect } = renderSearch()
      await user.type(input, 'smith')
      expect(querySuggestions()).toBeInTheDocument()

      await user.keyboard('{Escape}')

      expect(querySuggestions()).not.toBeInTheDocument()
      expect(input).toHaveValue('')
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('a click outside on a focusable element closes the list', async () => {
      const { user, input, onSelect } = renderSearch()
      await user.type(input, 'smith')
      expect(querySuggestions()).toBeInTheDocument()

      await user.click(screen.getByRole('button', { name: 'Outside button' }))

      expect(querySuggestions()).not.toBeInTheDocument()
      expect(input).toHaveAttribute('aria-expanded', 'false')
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('a click outside on non-focusable content closes the list', async () => {
      const { user, input } = renderSearch()
      await user.type(input, 'smith')
      expect(querySuggestions()).toBeInTheDocument()

      await user.click(screen.getByText('Outside text'))

      expect(querySuggestions()).not.toBeInTheDocument()
    })

    it('typing again after an outside click reopens the list', async () => {
      const { user, input } = renderSearch()
      await user.type(input, 'smit')
      await user.click(screen.getByRole('button', { name: 'Outside button' }))
      expect(querySuggestions()).not.toBeInTheDocument()

      await user.type(input, 'h')

      expect(querySuggestions()).toBeInTheDocument()
      expect(within(group('Jobs')).getAllByRole('option')).toHaveLength(2)
    })

    it('clicking inside the list does not close it', async () => {
      const { user, input } = renderSearch()
      await user.type(input, 'smith')

      // The group heading: non-focusable content inside the list.
      await user.click(within(suggestions()).getByText('Jobs'))

      expect(querySuggestions()).toBeInTheDocument()
      expect(input).toHaveFocus()
    })
  })

  describe('selection', () => {
    it('Enter right after typing picks the first suggestion', async () => {
      const { user, input, onSelect } = renderSearch()

      await user.type(input, '240{Enter}')

      expect(onSelect).toHaveBeenCalledExactlyOnceWith({ type: 'job', id: 1 })
    })

    it('arrow keys move through the suggestions and Enter picks one, then the field clears and the list closes', async () => {
      const { user, input, onSelect } = renderSearch()
      await user.type(input, 'smith')

      await user.keyboard('{ArrowDown}')
      expect(within(group('Jobs')).getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')

      await user.keyboard('{Enter}')

      expect(onSelect).toHaveBeenCalledExactlyOnceWith({ type: 'job', id: 4 })
      expect(input).toHaveValue('')
      expect(querySuggestions()).not.toBeInTheDocument()
      expect(input).toHaveAttribute('aria-expanded', 'false')
    })

    it('arrow keys cross from "Jobs" into "Employees" and Enter picks an employee', async () => {
      const { user, input, onSelect } = renderSearch()
      await user.type(input, 'smith')

      // Jobs: Smith Residence, Goldsmith Garage; Employees: John Smith, Smithy Jones.
      await user.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}')
      expect(within(group('Employees')).getAllByRole('option')[1]).toHaveAttribute('aria-selected', 'true')
      await user.keyboard('{ArrowUp}')
      expect(within(group('Employees')).getAllByRole('option')[0]).toHaveAttribute('aria-selected', 'true')

      await user.keyboard('{Enter}')

      expect(onSelect).toHaveBeenCalledExactlyOnceWith({ type: 'employee', id: 11 })
      expect(input).toHaveValue('')
      expect(querySuggestions()).not.toBeInTheDocument()
    })

    it('a click on a suggestion picks it, clears the field and closes the list', async () => {
      const { user, input, onSelect } = renderSearch()
      await user.type(input, 'smith')

      await user.click(within(group('Employees')).getByText('Smithy Jones'))

      expect(onSelect).toHaveBeenCalledExactlyOnceWith({ type: 'employee', id: 14 })
      expect(input).toHaveValue('')
      expect(querySuggestions()).not.toBeInTheDocument()
    })

    it('Enter does nothing while "No matches" is shown', async () => {
      const { user, input, onSelect } = renderSearch()

      await user.type(input, 'zzzz{Enter}')

      expect(onSelect).not.toHaveBeenCalled()
      expect(input).toHaveValue('zzzz')
    })
  })
})
