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
  /** The day label was activated: the caller opens the day picker. */
  onPickDay: () => void
  className?: string
}

/**
 * The phone day view's controls in the header row (change quieter-start-and-day-nav, design.md
 * Decision 3): "Week view" / previous day / day label / next day, with no "Today". The "Week view"
 * button shows its text so it does not read as a chevron; its accessible name, "Back to week view",
 * contains that text.
 *
 * The day label is a ghost button that opens the day picker (change phone-start-day-picker, design.md
 * Decision 6): a small down chevron follows the text, `aria-haspopup="dialog"` tells it opens a
 * dialog, and its accessible name is "Choose a day, Mon, Dec 21". The text sits in a polite live
 * region, so the new day is still announced after pressing a chevron, and it truncates with an
 * ellipsis rather than wrapping on narrow phones.
 */
export function DayNavigator({ dayLabel, onBack, onPrevious, onNext, onPickDay, className }: DayNavigatorProps) {
  return (
    // Below 360px (e.g. 320px phones) the gaps tighten and the calendar icon hides, so the date and
    // its chevron still fit without truncating; "Week view" keeps its text.
    <nav aria-label="Day navigation" className={cx('flex items-center gap-1.5 max-[360px]:gap-1', className)}>
      <Button
        aria-label="Back to week view"
        onClick={onBack}
        // Tighter than the Button atom's px-3.5 / gap-2 so "Mon, Dec 21" fits at 320px. The atom's
        // cx only joins classes, so the important modifier makes these win over the atom's own.
        className="shrink-0 gap-1! px-2! whitespace-nowrap"
      >
        <Icon name="calendar" className="max-[360px]:hidden" />
        Week view
      </Button>
      <IconButton label="Previous day" onClick={onPrevious}>
        <Icon name="chevron-left" />
      </IconButton>
      <Button
        variant="ghost"
        aria-haspopup="dialog"
        aria-label={`Choose a day, ${dayLabel}`}
        onClick={onPickDay}
        // flex-1 takes the row's free width and min-w-0 lets it shrink below its content, so the
        // text truncates; the tight padding and gap leave the text as much room as possible.
        className="min-w-0 flex-1 gap-0.5! px-0.5! whitespace-nowrap"
      >
        <span aria-live="polite" className="min-w-0 truncate font-bold">
          {dayLabel}
        </span>
        <Icon name="chevron-down" size={12} />
      </Button>
      <IconButton label="Next day" onClick={onNext}>
        <Icon name="chevron-right" />
      </IconButton>
    </nav>
  )
}
