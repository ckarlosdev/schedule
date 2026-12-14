import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { cx } from '../../atoms/internal/cx'

export interface FilterChipProps {
  /** What the schedule is filtered by, e.g. "Job 2402" or an employee's name. */
  label: string
  onClear: () => void
  /** Accessible name of the clear button. */
  clearLabel?: string
  className?: string
}

/** The active filter with a button to clear it (prototype `.filter-chip`). */
export function FilterChip({ label, onClear, clearLabel = 'Clear filter', className }: FilterChipProps) {
  return (
    <span
      className={cx(
        'inline-flex max-w-full items-center gap-1.5 rounded-full border border-accent/35 bg-accent-soft py-[3px] pr-[3px] pl-3 text-[13px] font-semibold text-accent',
        className,
      )}
    >
      <span className="min-w-0 truncate">{label}</span>
      <IconButton size="sm" variant="ghost" label={clearLabel} onClick={onClear}>
        <Icon name="close" />
      </IconButton>
    </span>
  )
}
