import { useEffect, useRef } from 'react'
import { cx } from '../../atoms/internal/cx'
import { DayColumn } from '../DayColumn'
import type { IsoDate } from '../../../lib/dates'
import type { Day } from '../../../lib/schedule'

export interface WeekGridProps {
  /** The seven days of the displayed week, Sunday to Saturday. */
  days: Day[]
  /** Today's date, passed by the page (the component never reads the clock). */
  today: IsoDate
  /** Shown on days without jobs: "No jobs", or "Not scheduled" in "My week" mode. */
  emptyMessage?: string
  /**
   * Omit the empty message when the day has no jobs but has absences, so the absences speak for the
   * day ("My week": an absent day is not "Not scheduled"). Default false.
   */
  hideEmptyWithAbsences?: boolean
  /** The highlighted employee (the chosen one, or the employee filter's), in the crews and absences. */
  highlightEmployeeId?: number | null
  /**
   * Whether the highlighted employee is the chosen one ("you"), so names get a visually hidden
   * " (you)". False when the highlight comes from an employee filter for someone else. Default true.
   */
  highlightIsSelf?: boolean
  /** The selected day (`day` URL parameter): its column is highlighted and scrolled into view. */
  highlightedDate?: IsoDate | null
  /** The entry whose detail is open; its card is marked as selected. */
  selectedEntryId?: number | null
  /** Called with the entry ID when a job card is activated. */
  onSelectEntry: (entryId: number) => void
  className?: string
}

/** Room left beside a column scrolled into view, so its 1px ring is not cut off. */
const SCROLL_MARGIN = 4

/**
 * Scrolls the grid horizontally, and only the grid, so that `column` is fully visible ("nearest"
 * alignment). `Element.scrollIntoView` is avoided on purpose: it would also scroll the page
 * vertically when the column is taller than the viewport. Offsets are relative to the grid, which
 * is `position: relative`. Without layout (jsdom) every offset is 0 and nothing happens.
 */
function scrollColumnIntoView(grid: HTMLElement, column: HTMLElement): void {
  const start = column.offsetLeft - SCROLL_MARGIN
  const end = column.offsetLeft + column.offsetWidth + SCROLL_MARGIN
  const viewStart = grid.scrollLeft
  const viewEnd = viewStart + grid.clientWidth
  if (start < viewStart) {
    grid.scrollLeft = Math.max(0, start)
  } else if (end > viewEnd) {
    grid.scrollLeft = Math.min(start, end - grid.clientWidth)
  }
}

/**
 * Tablet/desktop week (prototype `.week-grid`): seven `DayColumn`s, Sunday to Saturday, at least
 * 168px wide each; the grid scrolls horizontally when they do not fit. When `highlightedDate`
 * changes, that column is highlighted and scrolled into view.
 */
export function WeekGrid({
  days,
  today,
  emptyMessage,
  hideEmptyWithAbsences,
  highlightEmployeeId,
  highlightIsSelf,
  highlightedDate = null,
  selectedEntryId,
  onSelectEntry,
  className,
}: WeekGridProps) {
  const gridRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const grid = gridRef.current
    if (!grid || !highlightedDate) return
    const column = grid.querySelector<HTMLElement>(`[data-date="${highlightedDate}"]`)
    if (column) scrollColumnIntoView(grid, column)
  }, [highlightedDate])

  return (
    <div
      ref={gridRef}
      className={cx(
        // The 2px padding keeps the highlighted column's ring inside the scroll container.
        'relative grid grid-cols-[repeat(7,minmax(168px,1fr))] gap-2.5 overflow-x-auto px-0.5 pt-0.5 pb-2',
        className,
      )}
    >
      {days.map((day) => (
        <DayColumn
          key={day.date}
          day={day}
          today={today}
          emptyMessage={emptyMessage}
          hideEmptyWithAbsences={hideEmptyWithAbsences}
          highlightEmployeeId={highlightEmployeeId}
          highlightIsSelf={highlightIsSelf}
          highlighted={day.date === highlightedDate}
          selectedEntryId={selectedEntryId}
          onSelectEntry={onSelectEntry}
        />
      ))}
    </div>
  )
}
