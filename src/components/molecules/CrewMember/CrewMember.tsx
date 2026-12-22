import { Avatar } from '../../atoms/Avatar'
import { Badge } from '../../atoms/Badge'
import { cx } from '../../atoms/internal/cx'

export type CrewMemberVariant = 'detail' | 'compact' | 'row'

export interface CrewMemberProps {
  /** Full name to show. */
  name: string
  /** Job title, shown as a badge in the `detail` and `row` variants ("—" when empty). */
  title: string
  isSupervisor: boolean
  /** The highlighted employee: the chosen employee ("you"), or the employee filter's. */
  highlighted?: boolean
  /**
   * Whether the highlighted employee is the chosen one: only then a visually hidden " (you)" is
   * added, so the highlight is not color-only. Default true.
   */
  highlightIsSelf?: boolean
  /**
   * `detail` (JobDetail): avatar, name and title badge (prototype `.crew-member`).
   * `compact` (full JobCard): name and a "Sup" badge for supervisors (prototype `.crew-list li`).
   * `row` (expanded JobCard, phone day view): one line with the name and the title badge, no avatar
   * (change day-view-all-names-and-comments, design.md Decision 3).
   */
  variant?: CrewMemberVariant
  className?: string
}

/** Visually hidden marker for the chosen employee. */
function YouMarker() {
  return <span className="sr-only"> (you)</span>
}

/**
 * One crew member of a job. It renders a `div`; the organisms wrap it in an `<li>` when they list
 * the crew.
 */
export function CrewMember({
  name,
  title,
  isSupervisor,
  highlighted = false,
  highlightIsSelf = true,
  variant = 'detail',
  className,
}: CrewMemberProps) {
  if (variant === 'compact') {
    return (
      <div
        className={cx(
          'flex items-center justify-between gap-1.5 text-[12.5px]',
          highlighted ? 'font-semibold text-me-highlight' : 'text-muted',
          className,
        )}
      >
        <span>
          {name}
          {highlighted && highlightIsSelf && <YouMarker />}
        </span>
        {isSupervisor && (
          // Important modifiers: prototype `.crew-list .badge` shrinks the badge, and cx does not
          // merge conflicting utilities, so a plain override would depend on CSS order.
          <Badge tone="supervisor" className="px-1.5! py-px! text-[10px]!">
            <span aria-hidden="true">Sup</span>
            <span className="sr-only">Supervisor</span>
          </Badge>
        )}
      </div>
    )
  }

  const titleText = title.trim() || '—'

  if (variant === 'row') {
    // One line per person: the name never wraps and ends in "…" when it does not fit. The badge keeps
    // its natural width up to 45% of the row, and a longer title also ends in "…". Ellipsis does not
    // work on the inline-flex badge itself, so the title sits in an inner truncating span. The full
    // texts stay in the DOM for assistive technology.
    return (
      <div
        className={cx(
          'flex items-center gap-2 text-[13px]',
          highlighted ? 'font-semibold text-me-highlight' : 'text-text',
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          {name}
          {highlighted && highlightIsSelf && <YouMarker />}
        </span>
        <Badge tone={isSupervisor ? 'supervisor' : 'neutral'} className="max-w-[45%] shrink-0">
          <span className="min-w-0 truncate">{titleText}</span>
        </Badge>
      </div>
    )
  }

  return (
    <div
      className={cx(
        'flex items-center gap-2.5 rounded-[10px] border px-2.5 py-2',
        highlighted ? 'border-me-highlight/35 bg-me-highlight-soft' : 'border-transparent bg-surface-2',
        className,
      )}
    >
      <Avatar name={name} highlighted={highlighted} />
      <span className={cx('min-w-0 flex-1', highlighted && 'font-semibold text-me-highlight')}>
        {name}
        {highlighted && highlightIsSelf && <YouMarker />}
      </span>
      <Badge tone={isSupervisor ? 'supervisor' : 'neutral'}>{titleText}</Badge>
    </div>
  )
}
