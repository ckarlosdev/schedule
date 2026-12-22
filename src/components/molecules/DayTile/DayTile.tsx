import type { Ref } from 'react'
import { cx } from '../../atoms/internal/cx'
import { Text } from '../../atoms/Text'

export interface DayTileProps {
  /** Label above the box, already formatted by the caller ("Yesterday", "Today", "Wednesday"). */
  label: string
  /** Short month, already formatted (e.g. "Dec"). It is shown in uppercase. */
  month: string
  /** Day of the month, already formatted (e.g. "21"). */
  day: string
  /** The button's accessible name: the label plus the full date ("Today, Monday, December 21"). */
  accessibleName: string
  /** Highlights the tile with the teal "today" colors. */
  isToday?: boolean
  onSelect: () => void
  /** The rendered button, e.g. to center it in a scroll track or to focus it. */
  ref?: Ref<HTMLButtonElement>
  className?: string
}

/**
 * One date in the day picker (change phone-start-day-picker, design.md Decision 1): a button with
 * the label above a rounded box that holds the short month and the large day number. Today's tile
 * uses the teal "today" tokens, as the "Today" badge and `DateLabel` do; the others use `surface-2`.
 * Every text arrives formatted, because molecules may not import `lib/`. The accessible name repeats
 * the full date, so the weekday is read for "Yesterday", "Today" and "Tomorrow" too.
 */
export function DayTile({
  label,
  month,
  day,
  accessibleName,
  isToday = false,
  onSelect,
  ref,
  className,
}: DayTileProps) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={accessibleName}
      aria-current={isToday ? 'date' : undefined}
      onClick={onSelect}
      className={cx(
        'group flex w-full cursor-pointer flex-col items-center gap-1.5 rounded-card p-1',
        // Inset focus ring: the tile sits in a scroll track that would clip an outer outline.
        'focus-visible:-outline-offset-2',
        className,
      )}
    >
      <Text
        as="span"
        variant="muted"
        // The important modifier wins over the variant's text-muted (cx only joins classes).
        className={cx('max-w-full truncate leading-tight font-semibold', isToday && 'text-today!')}
      >
        {label}
      </Text>
      <span
        className={cx(
          'flex w-full flex-col items-center gap-1 rounded-card border py-2.5',
          isToday ? 'border-today bg-today-soft' : 'border-border bg-surface-2 group-hover:bg-surface-3',
        )}
      >
        <Text as="span" variant="muted" className="text-[11px] leading-none font-bold tracking-[0.08em] uppercase">
          {month}
        </Text>
        <span className={cx('text-[30px] leading-none font-bold', isToday ? 'text-today' : 'text-text')}>
          {day}
        </span>
      </span>
    </button>
  )
}
