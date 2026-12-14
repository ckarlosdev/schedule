import { Badge } from '../../atoms/Badge'
import { cx } from '../../atoms/internal/cx'

export interface AbsenceItemProps {
  /** Employee's full name. */
  name: string
  /** Absence type, e.g. "Vacation". */
  type: string
  /** Free-text comment. Not rendered when empty or only whitespace. */
  comment?: string | null
  /** The highlighted employee: the chosen employee ("you"), or the employee filter's. */
  highlighted?: boolean
  /**
   * Whether the highlighted employee is the chosen one: only then a visually hidden " (you)" is
   * added, so the highlight is not color-only. Default true.
   */
  highlightIsSelf?: boolean
  /** Smaller padding and text, for the grid's day columns (prototype `.absence.compact`). */
  compact?: boolean
  className?: string
}

/** One absent employee with the absence type and comment (prototype `.absence`). */
export function AbsenceItem({
  name,
  type,
  comment,
  highlighted = false,
  highlightIsSelf = true,
  compact = false,
  className,
}: AbsenceItemProps) {
  const commentText = comment?.trim()
  return (
    <div
      className={cx(
        'grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-0.5 rounded-xl border border-dashed border-absence/35 bg-surface',
        compact ? 'px-2 py-1.5 text-xs' : 'px-3 py-2.5',
        className,
      )}
    >
      <span className={cx('min-w-0 font-semibold', highlighted && 'text-me-highlight')}>
        {name}
        {highlighted && highlightIsSelf && <span className="sr-only"> (you)</span>}
      </span>
      <Badge tone="absence">{type}</Badge>
      {commentText && (
        <p className={cx('col-span-full m-0 text-muted', compact ? 'text-xs' : 'text-[13px]')}>
          {commentText}
        </p>
      )}
    </div>
  )
}
