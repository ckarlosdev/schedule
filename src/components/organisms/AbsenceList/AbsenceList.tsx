import { useId } from 'react'
import { cx } from '../../atoms/internal/cx'
import { Text } from '../../atoms/Text'
import { AbsenceItem } from '../../molecules/AbsenceItem'
import type { AbsenceEntry } from '../../../lib/schedule'

export interface AbsenceListProps {
  absences: AbsenceEntry[]
  /** Smaller items and tighter spacing, for the grid's day columns (prototype `.col-abs`). */
  compact?: boolean
  /** The highlighted employee (the chosen one, or the employee filter's). */
  highlightEmployeeId?: number | null
  /**
   * Whether the highlighted employee is the chosen one ("you"), so names get a visually hidden
   * " (you)". False when the highlight comes from an employee filter for someone else. Default true.
   */
  highlightIsSelf?: boolean
  className?: string
}

/**
 * A day's absences under an "Absent (N)" heading (prototype `.section-title` + `.abs-list`). The
 * list is named by the heading. Renders nothing when there are no absences.
 */
export function AbsenceList({
  absences,
  compact = false,
  highlightEmployeeId = null,
  highlightIsSelf = true,
  className,
}: AbsenceListProps) {
  const headingId = useId()
  if (absences.length === 0) return null

  return (
    <div className={className}>
      <Text variant="caption" as="h3" id={headingId} className={cx('mx-0.5', compact ? 'mt-0.5 mb-1' : 'mb-2.5')}>
        Absent ({absences.length})
      </Text>
      <ul
        aria-labelledby={headingId}
        className={cx('m-0 flex list-none flex-col p-0', compact ? 'gap-1.5' : 'gap-2')}
      >
        {absences.map((absence) => (
          <li key={absence.id}>
            <AbsenceItem
              name={absence.employeeName}
              type={absence.type}
              comment={absence.comment}
              compact={compact}
              highlighted={highlightEmployeeId !== null && absence.employeeId === highlightEmployeeId}
              highlightIsSelf={highlightIsSelf}
            />
          </li>
        ))}
      </ul>
    </div>
  )
}
