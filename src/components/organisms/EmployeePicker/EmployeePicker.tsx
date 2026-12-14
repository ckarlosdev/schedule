import { useState } from 'react'
import type { Employee } from '../../../api/types'
import { Avatar } from '../../atoms/Avatar'
import { Badge } from '../../atoms/Badge'
import { Button } from '../../atoms/Button'
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '../../atoms/Command'
import { Dialog } from '../../atoms/Dialog'
import { SearchField } from '../../molecules/SearchField'
import { matchActiveEmployees } from '../../../lib/searchCatalog'

export interface EmployeePickerProps {
  open: boolean
  /** Forwarded from the dialog (Escape, overlay, close button); the page decides what dismissing means. */
  onOpenChange: (open: boolean) => void
  /** The full employee catalog; only Active employees are listed. */
  employees: readonly Employee[]
  /** The currently chosen employee, whose avatar is highlighted. */
  selectedEmployeeId?: number | null
  onSelect: (employeeId: number) => void
  /** "Continue without choosing". */
  onSkip: () => void
}

const LABEL = 'Search your name'

type PickerBodyProps = Pick<EmployeePickerProps, 'employees' | 'selectedEmployeeId' | 'onSelect' | 'onSkip'>

/**
 * The dialog's content. It owns the query, and the dialog unmounts it on close, so the query starts
 * empty every time the picker opens. A flex column filling the dialog body: the search field and the
 * footer stay put while the list scrolls.
 */
function PickerBody({ employees, selectedEmployeeId = null, onSelect, onSkip }: PickerBodyProps) {
  const [query, setQuery] = useState('')
  const matches = matchActiveEmployees(query, employees)

  return (
    <Command label={LABEL} shouldFilter={false} className="min-h-0 flex-1 gap-0!">
      {/* Prototype `.picker-head` bottom part. */}
      <div className="shrink-0 px-[18px] pb-3">
        <SearchField label={LABEL}>
          <CommandInput
            bare
            value={query}
            onValueChange={setQuery}
            placeholder={LABEL}
            aria-label={LABEL}
            autoComplete="off"
          />
        </SearchField>
      </div>
      {/* Prototype `.picker-list`: inline, without the dropdown box. */}
      <CommandList
        label="Employees"
        className="min-h-[120px] flex-1 max-h-none! rounded-none! border-0! bg-transparent! px-2.5! pt-0! pb-2.5! shadow-none!"
      >
        <CommandEmpty>No matches</CommandEmpty>
        {matches.map((employee) => {
          const name = `${employee.firstName} ${employee.lastName}`
          return (
            <CommandItem
              key={employee.employeesId}
              value={`employee-${employee.employeesId}`}
              onSelect={() => onSelect(employee.employeesId)}
              className="justify-start! px-2! py-1.5!"
            >
              <Avatar name={name} highlighted={employee.employeesId === selectedEmployeeId} />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <Badge tone={employee.title === 'Supervisor' ? 'supervisor' : 'neutral'}>{employee.title}</Badge>
            </CommandItem>
          )
        })}
      </CommandList>
      {/* Prototype `.picker-foot`. */}
      <div className="flex shrink-0 justify-end border-t border-border px-[18px] py-3">
        <Button variant="ghost" onClick={onSkip}>
          Continue without choosing
        </Button>
      </div>
    </Command>
  )
}

/**
 * "Who are you?" modal (prototype `.picker`): a searchable list of Active employees, sorted by name,
 * with a case-insensitive match on first, last or full name. Picking one calls `onSelect`;
 * "Continue without choosing" calls `onSkip`. Closing it (Escape, overlay, close button) only calls
 * `onOpenChange(false)`.
 */
export function EmployeePicker({
  open,
  onOpenChange,
  employees,
  selectedEmployeeId = null,
  onSelect,
  onSkip,
}: EmployeePickerProps) {
  return (
    <Dialog
      variant="modal"
      open={open}
      onOpenChange={onOpenChange}
      title="Who are you?"
      description="We'll show your week first. Saved on this device."
    >
      <PickerBody
        employees={employees}
        selectedEmployeeId={selectedEmployeeId}
        onSelect={onSelect}
        onSkip={onSkip}
      />
    </Dialog>
  )
}
