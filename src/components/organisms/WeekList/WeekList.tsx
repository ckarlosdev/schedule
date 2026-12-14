import { useSwipeable } from 'react-swipeable'
import { cx } from '../../atoms/internal/cx'
import { DayRow } from '../DayRow'
import type { IsoDate } from '../../../lib/dates'
import type { Day } from '../../../lib/schedule'

export interface WeekListProps {
  /** The seven days of the displayed week, Sunday to Saturday. */
  days: Day[]
  /** Today's date, passed by the page (the component never reads the clock). */
  today: IsoDate
  /** Shown on days without jobs: "No jobs", or "Not scheduled" in "My week" mode. */
  emptyMessage?: string
  /**
   * Omit the empty message when the day has no jobs but has absences, so the "N off" badge speaks for
   * the day ("My week": an absent day is not "Not scheduled"). Default false.
   */
  hideEmptyWithAbsences?: boolean
  /** The chosen employee: chips of the jobs they are on are highlighted. */
  highlightEmployeeId?: number | null
  /** Called with the date of the activated day. */
  onSelectDay: (date: IsoDate) => void
  /** Swipe right: the previous week. */
  onPrevious: () => void
  /** Swipe left: the next week. */
  onNext: () => void
  /**
   * Called with each day's date and its `DayRow` button (null when it unmounts), e.g. so the page
   * can return focus to the row of the day that was open.
   */
  dayRowRef?: (date: IsoDate, element: HTMLButtonElement | null) => void
  className?: string
}

/**
 * Phone week overview (prototype `.week-list`): a `DayRow` per day. A horizontal touch swipe changes
 * the week; it needs at least 50px, ignores the mouse and never blocks vertical scrolling.
 */
export function WeekList({
  days,
  today,
  emptyMessage,
  hideEmptyWithAbsences,
  highlightEmployeeId,
  onSelectDay,
  onPrevious,
  onNext,
  dayRowRef,
  className,
}: WeekListProps) {
  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => onNext(),
    onSwipedRight: () => onPrevious(),
    delta: 50,
    trackTouch: true,
    trackMouse: false,
    preventScrollOnSwipe: false,
  })

  return (
    <ul
      {...swipeHandlers}
      aria-label="Days of the week"
      className={cx('m-0 flex list-none flex-col gap-2 p-0', className)}
    >
      {days.map((day) => (
        <li key={day.date}>
          <DayRow
            day={day}
            today={today}
            emptyMessage={emptyMessage}
            hideEmptyWithAbsences={hideEmptyWithAbsences}
            highlightEmployeeId={highlightEmployeeId}
            onSelect={onSelectDay}
            ref={dayRowRef && ((element: HTMLButtonElement | null) => dayRowRef(day.date, element))}
          />
        </li>
      ))}
    </ul>
  )
}
