import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import type { Employee, Job } from '../../../api/types'
import { Badge } from '../../atoms/Badge'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../../atoms/Command'
import { cx } from '../../atoms/internal/cx'
import { SearchField } from '../../molecules/SearchField'
import { jobNumberLabel } from '../../../lib/names'
import type { SearchFilter } from '../../../lib/schedule'
import { searchCatalog } from '../../../lib/searchCatalog'

/** The suggestion the user picked: a job (`jobsId`) or an employee (`employeesId`). */
export type SearchSelection = SearchFilter

export interface ScheduleSearchProps {
  jobs: readonly Job[]
  employees: readonly Employee[]
  onSelect: (selection: SearchSelection) => void
  /** Classes for the wrapper (e.g. its grid area in the header). */
  className?: string
}

const LABEL = 'Search job or employee'

/**
 * Header search over the job and employee catalogs (prototype `.search` + `.suggest`). Typing shows
 * up to 5 jobs and 5 Active employees from `searchCatalog`, grouped under "Jobs" and "Employees",
 * or "No matches". Arrow keys move through the suggestions and Enter (or a click) picks one: it
 * calls `onSelect`, clears the field and closes the list. Escape clears and closes; moving focus
 * or clicking outside closes the list, and typing (or focusing the field again) reopens it.
 */
export function ScheduleSearch({ jobs, employees, onSelect, className }: ScheduleSearchProps) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const hasQuery = query.trim() !== ''
  const listVisible = open && hasQuery
  const results = listVisible ? searchCatalog(query, jobs, employees) : null

  // cmdk hard-codes aria-expanded="true" on its input; reflect whether the list is really shown.
  // React leaves the attribute alone afterwards, because cmdk always passes the same value.
  useEffect(() => {
    inputRef.current?.setAttribute('aria-expanded', String(listVisible))
  }, [listVisible])

  function handleQueryChange(value: string) {
    setQuery(value)
    setOpen(true)
  }

  function select(selection: SearchSelection) {
    onSelect(selection)
    setQuery('')
    setOpen(false)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && query !== '') {
      event.preventDefault()
      setQuery('')
      setOpen(false)
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && !open && hasQuery) {
      setOpen(true)
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    const next = event.relatedTarget
    if (!(next instanceof Node) || !event.currentTarget.contains(next)) {
      setOpen(false)
    }
  }

  return (
    <Command
      label={LABEL}
      shouldFilter={false}
      onKeyDown={handleKeyDown}
      onBlur={handleBlur}
      className={cx('relative', className)}
    >
      <SearchField label={LABEL}>
        <CommandInput
          ref={inputRef}
          bare
          value={query}
          onValueChange={handleQueryChange}
          onFocus={() => setOpen(true)}
          placeholder={LABEL}
          aria-label={LABEL}
          autoComplete="off"
        />
      </SearchField>
      {results && (
        <CommandList
          // Keeps focus in the input while clicking or scrolling the list, so it does not blur and close.
          onMouseDown={(event) => event.preventDefault()}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30"
        >
          <CommandEmpty>No matches</CommandEmpty>
          {results.jobs.length > 0 && (
            <CommandGroup heading="Jobs">
              {results.jobs.map((job) => (
                <CommandItem
                  key={job.jobsId}
                  value={`job-${job.jobsId}`}
                  onSelect={() => select({ type: 'job', id: job.jobsId })}
                >
                  <span className="min-w-0 truncate">
                    <b className="font-mono text-[13px] font-bold text-accent">{jobNumberLabel(job.number)}</b>{' '}
                    {job.name}
                  </span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
          {results.employees.length > 0 && (
            <CommandGroup heading="Employees">
              {results.employees.map((employee) => (
                <CommandItem
                  key={employee.employeesId}
                  value={`employee-${employee.employeesId}`}
                  onSelect={() => select({ type: 'employee', id: employee.employeesId })}
                >
                  <span className="min-w-0 truncate">
                    {employee.firstName} {employee.lastName}
                  </span>
                  <Badge tone={employee.title === 'Supervisor' ? 'supervisor' : 'neutral'}>{employee.title}</Badge>
                </CommandItem>
              ))}
            </CommandGroup>
          )}
        </CommandList>
      )}
    </Command>
  )
}
