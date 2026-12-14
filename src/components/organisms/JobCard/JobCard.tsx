import { cx } from '../../atoms/internal/cx'
import { CrewMember } from '../../molecules/CrewMember'
import { CrewSummary } from '../../molecules/CrewSummary'
import { InfoRow } from '../../molecules/InfoRow'
import { formatTime } from '../../../lib/dates'
import { jobNumberLabel, shortName } from '../../../lib/names'
import type { JobEntry } from '../../../lib/schedule'

export type JobCardVariant = 'compact' | 'full'

export interface JobCardProps {
  entry: JobEntry
  /**
   * `compact` (phone day view): number, start time, name and a one-line crew summary.
   * `full` (grid column): number, start time, name and every crew member's full name.
   */
  variant: JobCardVariant
  /** Called with `entry.id` when the card is activated. */
  onSelect?: (entryId: number) => void
  /** The entry whose detail is open: accent border and `aria-current="true"`. */
  selected?: boolean
  /**
   * The highlighted employee (the chosen one, or the employee filter's): in place in the `full`
   * crew list, and moved to the front of the `compact` summary.
   */
  highlightEmployeeId?: number | null
  /**
   * Whether the highlighted employee is the chosen one ("you"), so names get a visually hidden
   * " (you)". False when the highlight comes from an employee filter for someone else. Default true.
   */
  highlightIsSelf?: boolean
  className?: string
}

/**
 * One scheduled job that opens its detail when activated (prototype `.job-card`, `.job-card.full`,
 * `.selected`, `.is-unknown`).
 *
 * - `compact`: the whole card is the button; every inner wrapper is a `span` (phrasing content).
 * - `full`: a button may not contain the crew `<ul>`, so the card is a container that holds the
 *   button (number, start time, name) and the crew list after it. The button's `::after` overlay
 *   stretches over the whole card, so a click anywhere on it, crew included, activates the button.
 *   The button's accessible name is its own content (number, start time, name) only: the crew list
 *   follows it and is read on its own, so screen readers do not hear the crew twice.
 */
export function JobCard({
  entry,
  variant,
  onSelect,
  selected = false,
  highlightEmployeeId = null,
  highlightIsSelf = true,
  className,
}: JobCardProps) {
  const crewProps: CrewProps = { entry, highlightEmployeeId, highlightIsSelf }

  if (variant === 'compact') {
    return (
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect?.(entry.id)}
        className={cx(cardClass(selected), 'block w-full rounded-card bg-surface p-3.5 text-left', className)}
      >
        <CardHead entry={entry} variant="compact" />
        <CompactCrew {...crewProps} />
      </button>
    )
  }

  return (
    <div
      className={cx(
        cardClass(selected),
        'relative rounded-xl bg-surface-2 p-2.5',
        // The button's own outline would only wrap its part of the card: ring the whole card instead.
        'has-[button:focus-visible]:outline-2 has-[button:focus-visible]:outline-offset-2 has-[button:focus-visible]:outline-accent',
        className,
      )}
    >
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect?.(entry.id)}
        className="block w-full cursor-pointer text-left outline-none after:absolute after:inset-0 after:rounded-xl after:content-['']"
      >
        <CardHead entry={entry} variant="full" />
      </button>
      <FullCrew {...crewProps} />
    </div>
  )
}

/** Border, hover and selected styles shared by both variants. */
function cardClass(selected: boolean): string {
  return cx(
    'cursor-pointer border transition-colors duration-150',
    selected ? 'border-accent shadow-[0_0_0_1px_var(--color-accent)]' : 'border-border hover:border-accent/50',
  )
}

/** Number, start time (prototype `.jc-top`) and job name (prototype `.jc-name`). */
function CardHead({ entry, variant }: { entry: JobEntry; variant: JobCardVariant }) {
  const full = variant === 'full'
  return (
    <span className="block">
      <span className="mb-1 flex items-center justify-between gap-2">
        <span className="font-mono text-[13px] leading-none font-bold text-accent">
          {jobNumberLabel(entry.number)}
        </span>
        <InfoRow icon="clock">{formatTime(entry.startTime)}</InfoRow>
      </span>
      <span
        className={cx(
          'block font-semibold',
          full ? 'mb-1 text-[13.5px]' : 'mb-1.5 text-[15px]',
          entry.isUnknownJob && 'text-faint italic',
        )}
      >
        {entry.name}
      </span>
    </span>
  )
}

interface CrewProps {
  entry: JobEntry
  highlightEmployeeId: number | null
  highlightIsSelf: boolean
}

/** One-line crew summary; the highlighted employee, when on the crew, comes first. */
function CompactCrew({ entry, highlightEmployeeId, highlightIsSelf }: CrewProps) {
  const chosen =
    highlightEmployeeId === null ? undefined : entry.crew.find((member) => member.id === highlightEmployeeId)
  // The highlighted member goes first so the summary never hides them inside "+N".
  const crew = chosen ? [chosen, ...entry.crew.filter((member) => member !== chosen)] : entry.crew
  return (
    <CrewSummary
      names={crew.map((member) => shortName(member.name))}
      highlightedIndex={chosen ? 0 : undefined}
      highlightIsSelf={highlightIsSelf}
    />
  )
}

/** Every crew member's full name, supervisors first (prototype `.crew-list`, `.no-crew`). */
function FullCrew({ entry, highlightEmployeeId, highlightIsSelf }: CrewProps) {
  if (entry.crew.length === 0) {
    return (
      <span className="block text-[12.5px] text-faint italic">
        No crew assigned
      </span>
    )
  }
  return (
    <ul className="m-0 mt-1.5 flex list-none flex-col gap-[3px] p-0">
      {entry.crew.map((member) => (
        <li key={member.id}>
          <CrewMember
            variant="compact"
            name={member.name}
            title={member.title ?? ''}
            isSupervisor={member.isSupervisor}
            highlighted={highlightEmployeeId !== null && member.id === highlightEmployeeId}
            highlightIsSelf={highlightIsSelf}
          />
        </li>
      ))}
    </ul>
  )
}
