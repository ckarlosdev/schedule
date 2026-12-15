import { useId, type Ref } from 'react'
import { Badge } from '../../atoms/Badge'
import { Chip } from '../../atoms/Chip'
import { Icon } from '../../atoms/Icon'
import { cx } from '../../atoms/internal/cx'
import { DateLabel } from '../../molecules/DateLabel'
import { EmptyState } from '../../molecules/EmptyState'
import {
  formatDayOfMonth,
  formatWeekdayMonthDay,
  formatWeekdayShort,
  type IsoDate,
} from '../../../lib/dates'
import { UNPUBLISHED_DAY_MESSAGE, type Day } from '../../../lib/schedule'

export interface DayRowProps {
  day: Day
  /** Today's date, passed by the page (the component never reads the clock). */
  today: IsoDate
  /**
   * Shown when the day has no jobs: "No jobs", or "Not scheduled" in "My week" mode. Ignored on an
   * unpublished day, which shows the unpublished notice instead.
   */
  emptyMessage?: string
  /**
   * Omit the empty message when the day has no jobs but has absences, so the "N off" badge speaks for
   * the day ("My week": an absent day is not "Not scheduled"). Default false. Ignored on an
   * unpublished day.
   */
  hideEmptyWithAbsences?: boolean
  /** The highlighted employee (the chosen one, or the employee filter's): their jobs' chips. */
  highlightEmployeeId?: number | null
  /** Called with `day.date` when the row is activated. */
  onSelect: (date: IsoDate) => void
  /** The row's button, e.g. so the page can return focus to it when the day view closes. */
  ref?: Ref<HTMLButtonElement>
  className?: string
}

function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

/**
 * Accessible name of the row, e.g. "Monday, November 30, Today: 2 jobs, 2 absent",
 * "Sunday, November 29: No jobs" or, without the empty message, "Thursday, December 3: 1 absent".
 * An unpublished day reads "Thursday, December 17: Schedule not published yet". The visible chips
 * and badge (or the notice) are summarized here.
 */
function rowLabel(day: Day, isToday: boolean, emptyMessage: string | null): string {
  const date = `${formatWeekdayMonthDay(day.date)}${isToday ? ', Today' : ''}`
  if (!day.isPublished) {
    return `${date}: ${UNPUBLISHED_DAY_MESSAGE}`
  }
  const parts = [
    day.jobs.length === 0 ? emptyMessage : plural(day.jobs.length, 'job'),
    day.absences.length === 0 ? null : `${day.absences.length} absent`,
  ].filter((part): part is string => part !== null)
  return `${date}: ${parts.join(', ')}`
}

/**
 * Screen-reader counterpart of the highlighted chips, e.g. "Your jobs: 2402", or null when it would
 * add nothing: no chip is highlighted, or every chip is ("My week", an employee filter). Only the
 * chosen employee can be on some but not all of a day's jobs (an employee filter keeps only the
 * filtered employee's jobs), so the highlight is "yours" here.
 */
function highlightDescription(day: Day, highlightEmployeeId: number | null): string | null {
  if (highlightEmployeeId === null) {
    return null
  }
  const mine = day.jobs.filter((entry) => entry.crew.some((member) => member.id === highlightEmployeeId))
  if (mine.length === 0 || mine.length === day.jobs.length) {
    return null
  }
  return `${mine.length === 1 ? 'Your job' : 'Your jobs'}: ${mine.map((entry) => entry.number).join(', ')}`
}

/**
 * One day of the phone week overview (prototype `.day-row`, `.is-today`): date, a chip per job
 * number in day order (or the empty message), an "N off" absence badge and a chevron. The whole
 * row is a button that opens the day. An unpublished day shows only the unpublished notice in place
 * of the chips and badge (design.md Decision 3); it keeps the chevron, the Today style and stays
 * tappable.
 */
export function DayRow({
  day,
  today,
  emptyMessage = 'No jobs',
  hideEmptyWithAbsences = false,
  highlightEmployeeId = null,
  onSelect,
  ref,
  className,
}: DayRowProps) {
  const isToday = day.date === today
  const isPublished = day.isPublished
  const shownEmptyMessage = hideEmptyWithAbsences && day.absences.length > 0 ? null : emptyMessage
  // An unpublished day has no jobs (buildWeek), so there is never a highlight to describe.
  const description = isPublished ? highlightDescription(day, highlightEmployeeId) : null
  const descriptionId = useId()
  return (
    <button
      ref={ref}
      type="button"
      aria-label={rowLabel(day, isToday, shownEmptyMessage)}
      aria-describedby={description === null ? undefined : descriptionId}
      onClick={() => onSelect(day.date)}
      className={cx(
        'grid min-h-[68px] w-full cursor-pointer grid-cols-[56px_1fr_auto_16px] items-center gap-3 rounded-card border p-3 text-left',
        isToday
          ? 'border-today/50 bg-[linear-gradient(90deg,var(--color-today-soft),var(--color-surface)_40%)]'
          : 'border-border bg-surface hover:border-surface-3',
        className,
      )}
    >
      <DateLabel
        weekday={formatWeekdayShort(day.date)}
        day={formatDayOfMonth(day.date)}
        isToday={isToday}
      />
      <span className="flex min-w-0 flex-wrap gap-1.5">
        {!isPublished ? (
          <EmptyState inline message={UNPUBLISHED_DAY_MESSAGE} />
        ) : day.jobs.length === 0 ? (
          shownEmptyMessage !== null && <EmptyState inline message={shownEmptyMessage} />
        ) : (
          day.jobs.map((entry) => (
            <Chip
              key={entry.id}
              highlighted={
                highlightEmployeeId !== null && entry.crew.some((member) => member.id === highlightEmployeeId)
              }
            >
              {entry.number}
            </Chip>
          ))
        )}
      </span>
      {/* The empty span keeps the badge column when there is no badge (or the day is unpublished). */}
      {isPublished && day.absences.length > 0 ? <Badge tone="absence">{day.absences.length} off</Badge> : <span />}
      <Icon name="chevron-right" className="text-faint" />
      {description !== null && (
        <span id={descriptionId} className="sr-only">
          {description}
        </span>
      )}
    </button>
  )
}
