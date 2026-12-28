import { cx } from '../../atoms/internal/cx'
import { CommentIndicator } from '../../molecules/CommentIndicator'
import { CrewMember } from '../../molecules/CrewMember'
import { CrewSummary } from '../../molecules/CrewSummary'
import { InfoRow } from '../../molecules/InfoRow'
import { MapLink } from '../../molecules/MapLink'
import { formatTime } from '../../../lib/dates'
import { jobNumberLabel, shortName } from '../../../lib/names'
import type { JobEntry } from '../../../lib/schedule'

export type JobCardVariant = 'compact' | 'expanded' | 'full'

export interface JobCardProps {
  entry: JobEntry
  /**
   * `compact` (phone day view, "All names" off): number, start time, crew count, name and a one-line
   * crew summary.
   * `expanded` (phone day view, "All names" on): number, start time, crew count, name, the address as
   * a maps link and every crew member's full name and title, one per line.
   * `full` (grid column): number, start time and crew count (on their own line), name and every crew
   * member's full name.
   */
  variant: JobCardVariant
  /** Called with `entry.id` when the card is activated. */
  onSelect?: (entryId: number) => void
  /** The entry whose detail is open: accent border and `aria-current="true"`. */
  selected?: boolean
  /**
   * The highlighted employee (the chosen one, or the employee filter's): in place in the `expanded`
   * and `full` crew lists, and moved to the front of the `compact` summary.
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
 * All variants share one structure (design.md Decision 8): a container that holds the card's
 * `<button>` (number, start time, crew count, name, plus the crew summary in `compact`), then, as
 * siblings after it, the `expanded` address link, the `expanded` and `full` crew `<ul>`, and the
 * comment indicator. A button may contain neither a link, a list nor another button, hence the
 * container.
 *
 * - The button's `::after` overlay stretches over the whole card, so a click anywhere on it, crew
 *   included, activates the button. Its accessible name is its own content only (number, start
 *   time, crew count, name, e.g. "#2402 6:30 AM 5 employees Main St Renovation"; change
 *   absences-first-and-crew-count, design.md Decision 3): the crew list follows it and is read on
 *   its own, so screen readers do not hear the crew twice.
 * - Every variant shows the crew count (a people icon and the number) next to the start time.
 * - `compact` and `expanded` look alike (white card, 15px name) and show the number, the start time
 *   and the crew count on one row; `full` stacks the start time and the count under the number (see
 *   `CardHead`). The button's content order is number, start time, crew count, name in all of them.
 * - In `expanded`, the address link (`MapLink`) sits above the overlay (`relative z-10`), so
 *   activating it opens the map and never selects the card. A blank address shows no address row.
 * - When the entry has a non-blank comment, `CommentIndicator` sits in the top-right corner, after
 *   the start time, positioned above the overlay (`z-10`); the top lines reserve room for it. Being a
 *   sibling of the card button, activating it never selects the card.
 * - The whole-card focus ring follows the card's own button only (`has-[>button:focus-visible]`), so
 *   focusing the address link or the comment indicator shows their own ring, not the card's.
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
  const compact = variant === 'compact'
  const expanded = variant === 'expanded'
  const full = variant === 'full'
  const hasComment = entry.comment.trim() !== ''
  const hasAddress = entry.address.trim() !== ''

  return (
    <div
      className={cx(
        cardClass(selected),
        // `isolate` keeps the overlay and the z-index of the link and the indicator inside the card.
        'relative isolate',
        full ? 'rounded-xl bg-surface-2 p-2.5' : 'rounded-card bg-surface p-3.5',
        // The button's own outline would only wrap its part of the card: ring the whole card instead.
        'has-[>button:focus-visible]:outline-2 has-[>button:focus-visible]:outline-offset-2 has-[>button:focus-visible]:outline-accent',
        className,
      )}
    >
      <button
        type="button"
        aria-current={selected ? 'true' : undefined}
        onClick={() => onSelect?.(entry.id)}
        className={cx(
          "block w-full cursor-pointer text-left outline-none after:absolute after:inset-0 after:content-['']",
          full ? 'after:rounded-xl' : 'after:rounded-card',
        )}
      >
        <CardHead entry={entry} variant={variant} reserveCommentSpace={hasComment} />
        {compact && <CompactCrew {...crewProps} />}
      </button>
      {expanded && hasAddress && (
        // Only the link (MapLink's own span) sits above the overlay, so a tap beside the address still
        // selects the card. The link is 44px tall on phones (Link atom, `md:min-h-0`); the negative
        // margin keeps that hit area without spacing the rows apart.
        <div className="flex">
          <MapLink size="sm" address={entry.address} className="relative z-10 -my-2 min-w-0 md:my-0" />
        </div>
      )}
      {expanded && <CrewList {...crewProps} memberVariant="row" spaced={hasAddress} />}
      {full && <CrewList {...crewProps} memberVariant="compact" spaced />}
      {hasComment && (
        // The 28px button's middle lines up with the top row: number, start time and crew count in
        // `compact` and `expanded`, the number alone in `full` (its time line sits below).
        <div className={cx('absolute z-10 flex', full ? 'top-[3px] right-1' : 'top-2 right-2')}>
          <CommentIndicator comment={entry.comment} />
        </div>
      )}
    </div>
  )
}

/** Border, hover and selected styles shared by every variant. */
function cardClass(selected: boolean): string {
  return cx(
    'cursor-pointer border transition-colors duration-150',
    selected ? 'border-accent shadow-[0_0_0_1px_var(--color-accent)]' : 'border-border hover:border-accent/50',
  )
}

/**
 * Number, start time and crew count (prototype `.jc-top`), then the job name (prototype `.jc-name`).
 *
 * `compact` and `expanded` put the number on the left of one row and group the start time and the
 * crew count on its right. `full` stacks the time line under the number on every card, comment or
 * not, so grid cards line up and the time is never split ("6:30" / "AM") in a narrow column next to
 * the comment indicator; the time line wraps, so in a very narrow column the count moves under the
 * time.
 */
function CardHead({
  entry,
  variant,
  reserveCommentSpace,
}: {
  entry: JobEntry
  variant: JobCardVariant
  /** Keeps the top lines clear of the comment indicator in the card's top-right corner. */
  reserveCommentSpace: boolean
}) {
  const full = variant === 'full'
  return (
    <span className="block">
      <span
        className={cx(
          'mb-1 flex',
          full ? 'flex-col items-start gap-1' : 'items-center justify-between gap-2',
          reserveCommentSpace && 'pr-7',
        )}
      >
        <span className="font-mono text-[13px] leading-none font-bold text-accent">
          {jobNumberLabel(entry.number)}
        </span>
        {/*
         * The start time, then the crew count. `full` lets the count wrap under the time in a narrow
         * column; each part keeps `whitespace-nowrap`, so the time is never split.
         */}
        <span
          className={cx('flex items-center', full ? 'flex-wrap gap-x-2.5 gap-y-1' : 'shrink-0 gap-3')}
        >
          <InfoRow icon="clock" className="whitespace-nowrap">
            {formatTime(entry.startTime)}
          </InfoRow>
          <CrewCount count={entry.crew.length} />
        </span>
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

/**
 * The number of crew members, with a people icon (change absences-first-and-crew-count, design.md
 * Decision 3). Only the number shows; a visually hidden " employee" (exactly one) or " employees"
 * (zero or more than one) follows it, so assistive technology reads "5 employees", "1 employee" or
 * "0 employees". The space sits inside the hidden span, next to the word it introduces.
 */
function CrewCount({ count }: { count: number }) {
  return (
    <InfoRow icon="users" className="whitespace-nowrap">
      {count}
      <span className="sr-only"> {count === 1 ? 'employee' : 'employees'}</span>
    </InfoRow>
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

/**
 * Every crew member's full name, supervisors first, in `entry.crew` order (prototype `.crew-list`,
 * `.no-crew`), with the highlighted employee in place.
 *
 * `compact` members (`full` card): name and a "Sup" badge. `row` members (`expanded` card): name and
 * title badge, one line each.
 */
function CrewList({
  entry,
  highlightEmployeeId,
  highlightIsSelf,
  memberVariant,
  spaced,
}: CrewProps & {
  memberVariant: 'compact' | 'row'
  /**
   * Adds a top margin: always before the `full` list, and in `expanded` after the address row, so the
   * crew follows the name directly when there is no address.
   */
  spaced: boolean
}) {
  const row = memberVariant === 'row'
  if (entry.crew.length === 0) {
    return (
      <span className={cx('block text-faint italic', row ? 'text-[13px]' : 'text-[12.5px]', row && spaced && 'mt-1.5')}>
        No crew assigned
      </span>
    )
  }
  return (
    <ul className={cx('m-0 flex list-none flex-col p-0', row ? 'gap-1' : 'gap-[3px]', spaced && 'mt-1.5')}>
      {entry.crew.map((member) => (
        <li key={member.id}>
          <CrewMember
            variant={memberVariant}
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
