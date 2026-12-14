import type { ComponentProps } from 'react'
import { Badge } from '../../atoms/Badge'
import { cx } from '../../atoms/internal/cx'

export type DateLabelLayout = 'stacked' | 'row'

export interface DateLabelProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** Short weekday, already formatted by the caller (e.g. "Mon"). It is shown in uppercase. */
  weekday: string
  /** Day of the month (e.g. 14). */
  day: string | number
  /** Uses the `today` color and appends a "Today" badge. */
  isToday?: boolean
  /** `stacked` (phone DayRow) puts the weekday above the number; `row` (grid column head) inline. */
  layout?: DateLabelLayout
}

/** Weekday + day number, with a "Today" badge for the current day (prototype `.date-label`, `.row`). */
export function DateLabel({
  weekday,
  day,
  isToday = false,
  layout = 'stacked',
  className,
  ...rest
}: DateLabelProps) {
  const row = layout === 'row'
  return (
    <span
      className={cx(
        'flex leading-[1.1]',
        row ? 'flex-row items-baseline gap-1.5' : 'flex-col items-center gap-0.5',
        className,
      )}
      {...rest}
    >
      <span
        className={cx(
          'text-[11px] leading-none font-bold tracking-[0.08em]',
          isToday ? 'text-today' : 'text-muted',
        )}
      >
        {weekday.toUpperCase()}
      </span>
      <span className={cx('font-bold', row ? 'text-base' : 'text-xl', isToday && 'text-today')}>
        {day}
      </span>
      {isToday && <Badge tone="today">Today</Badge>}
    </span>
  )
}
