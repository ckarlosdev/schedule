import { Button } from '../../atoms/Button'
import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { cx } from '../../atoms/internal/cx'

export interface WeekNavigatorProps {
  /** The week's range, already formatted by the caller (e.g. "Dec 6 – 12, 2026"). */
  rangeLabel: string
  onPrevious: () => void
  onNext: () => void
  onToday: () => void
  className?: string
}

/**
 * Previous week / range label / next week / "Today" (prototype `.week-nav`). The range label is a
 * polite live region, so the new week is announced after pressing a button.
 */
export function WeekNavigator({
  rangeLabel,
  onPrevious,
  onNext,
  onToday,
  className,
}: WeekNavigatorProps) {
  return (
    <nav aria-label="Week navigation" className={cx('flex items-center gap-1.5', className)}>
      <IconButton label="Previous week" onClick={onPrevious}>
        <Icon name="chevron-left" />
      </IconButton>
      <span aria-live="polite" className="flex-1 text-center font-bold whitespace-nowrap">
        {rangeLabel}
      </span>
      <IconButton label="Next week" onClick={onNext}>
        <Icon name="chevron-right" />
      </IconButton>
      <Button variant="ghost" onClick={onToday}>
        Today
      </Button>
    </nav>
  )
}
