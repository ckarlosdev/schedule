import { Button } from '../../atoms/Button'
import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { cx } from '../../atoms/internal/cx'

export interface DayNavigatorProps {
  /** The open day, already formatted by the caller (e.g. "Mon, Dec 21"). */
  dayLabel: string
  /** "Week view": back to the week overview. */
  onBack: () => void
  onPrevious: () => void
  onNext: () => void
  className?: string
}

/**
 * The phone day view's controls in the header row (change quieter-start-and-day-nav, design.md
 * Decision 3): "Week view" / previous day / day label / next day, with no "Today". The "Week view"
 * button shows its text so it does not read as a chevron; its accessible name, "Back to week view",
 * contains that text. The day label is a polite live region, so the new day is announced after
 * pressing a chevron, and it truncates with an ellipsis rather than wrapping on narrow phones.
 */
export function DayNavigator({ dayLabel, onBack, onPrevious, onNext, className }: DayNavigatorProps) {
  return (
    <nav aria-label="Day navigation" className={cx('flex items-center gap-1.5', className)}>
      <Button
        aria-label="Back to week view"
        onClick={onBack}
        // Tighter than the Button atom's px-3.5 / gap-2 so "Mon, Dec 21" fits at 320px. The atom's
        // cx only joins classes, so the important modifier makes these win over the atom's own.
        className="shrink-0 gap-1! px-2! whitespace-nowrap"
      >
        <Icon name="calendar" />
        Week view
      </Button>
      <IconButton label="Previous day" onClick={onPrevious}>
        <Icon name="chevron-left" />
      </IconButton>
      <span aria-live="polite" className="min-w-0 flex-1 truncate text-center font-bold">
        {dayLabel}
      </span>
      <IconButton label="Next day" onClick={onNext}>
        <Icon name="chevron-right" />
      </IconButton>
    </nav>
  )
}
