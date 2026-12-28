import { cx } from '../../atoms/internal/cx'
import { DateLabel } from '../../molecules/DateLabel'
import { EmptyState } from '../../molecules/EmptyState'
import { AbsenceList } from '../AbsenceList'
import { JobCard } from '../JobCard'
import {
  formatDayOfMonth,
  formatWeekdayMonthDay,
  formatWeekdayShort,
  type IsoDate,
} from '../../../lib/dates'
import { UNPUBLISHED_DAY_MESSAGE, type Day } from '../../../lib/schedule'

export interface DayColumnProps {
  day: Day
  /** Today's date, passed by the page (the component never reads the clock). */
  today: IsoDate
  /**
   * Shown when the day has no jobs: "No jobs", or "Not scheduled" in "My week" mode. Ignored on an
   * unpublished day, which shows the unpublished notice instead.
   */
  emptyMessage?: string
  /**
   * Omit the empty message when the day has no jobs but has absences, so the absences speak for the
   * day ("My week": an absent day is not "Not scheduled"). Default false. Ignored on an unpublished
   * day.
   */
  hideEmptyWithAbsences?: boolean
  /** The highlighted employee (the chosen one, or the employee filter's), in the crews and absences. */
  highlightEmployeeId?: number | null
  /**
   * Whether the highlighted employee is the chosen one ("you"), so names get a visually hidden
   * " (you)". False when the highlight comes from an employee filter for someone else. Default true.
   */
  highlightIsSelf?: boolean
  /** The selected day (`day` URL parameter): an accent ring, distinct from the today style. */
  highlighted?: boolean
  /** The entry whose detail is open; its card is marked as selected. */
  selectedEntryId?: number | null
  /** Called with the entry ID when a job card is activated. */
  onSelectEntry: (entryId: number) => void
  className?: string
}

/**
 * One day of the tablet/desktop grid (prototype `.day-col`, `.is-today`): a head with the date and
 * the job count, the day's absences right under it (change absences-first-and-crew-count, design.md
 * Decision 2), then a full `JobCard` per job (or the empty message). The section is named by its
 * date, e.g. "Monday, November 30". An unpublished day shows only the unpublished notice in its
 * body, with no count in the head and no absences (design.md Decision 3); the Today and
 * selected-day styles are unchanged.
 */
export function DayColumn({
  day,
  today,
  emptyMessage = 'No jobs',
  hideEmptyWithAbsences = false,
  highlightEmployeeId = null,
  highlightIsSelf = true,
  highlighted = false,
  selectedEntryId = null,
  onSelectEntry,
  className,
}: DayColumnProps) {
  const isToday = day.date === today
  const isPublished = day.isPublished
  // An unpublished day has no jobs or absences (buildWeek); the checks below keep that explicit.
  const jobCount = isPublished ? day.jobs.length : 0
  const showAbsences = isPublished && day.absences.length > 0
  const showEmpty = jobCount === 0 && !(hideEmptyWithAbsences && day.absences.length > 0)

  return (
    <section
      aria-label={formatWeekdayMonthDay(day.date)}
      data-date={day.date}
      data-highlighted={highlighted ? 'true' : undefined}
      className={cx(
        // `relative` contains the absolutely positioned sr-only text, which would otherwise widen
        // the page when the column sits in a horizontally scrolled container.
        // Min height (prototype: 100vh - 150px): it covers the page and grid padding (52px) plus the
        // header with its filter row, which is two rows plus the filter row (163px) up to 1279px and
        // one row plus the filter row (113px) from 1280px, so a light week does not make the page
        // scroll; dvh follows the visible viewport on tablets with collapsing toolbars.
        'relative flex min-h-[calc(100dvh-215px)] min-w-0 flex-col rounded-card border bg-surface xl:min-h-[calc(100dvh-165px)]',
        isToday && 'shadow-[inset_0_3px_0_var(--color-today)]',
        highlighted ? 'border-accent ring-1 ring-accent' : isToday ? 'border-today/55' : 'border-border',
        className,
      )}
    >
      {/* Prototype `.col-head`. */}
      <div className="flex items-center justify-between gap-1.5 border-b border-border px-3 py-2.5">
        <DateLabel
          layout="row"
          weekday={formatWeekdayShort(day.date)}
          day={formatDayOfMonth(day.date)}
          isToday={isToday}
        />
        <span className="text-xs text-faint">
          {jobCount > 0 && (
            <>
              {jobCount}
              <span className="sr-only"> {jobCount === 1 ? 'job' : 'jobs'}</span>
            </>
          )}
        </span>
      </div>

      {showAbsences && (
        // Prototype `.col-abs`, moved under the date head (change absences-first-and-crew-count,
        // design.md Decision 2): the bottom border closes the column's top section.
        <div className="border-b border-border p-2">
          <AbsenceList
            absences={day.absences}
            compact
            highlightEmployeeId={highlightEmployeeId}
            highlightIsSelf={highlightIsSelf}
          />
        </div>
      )}

      {/* Prototype `.col-body`; `flex-1` keeps the column's minimum height filled. */}
      <div className="flex flex-1 flex-col p-2">
        {!isPublished ? (
          <EmptyState icon="clock" message={UNPUBLISHED_DAY_MESSAGE} />
        ) : (
          showEmpty && <EmptyState message={emptyMessage} />
        )}
        {jobCount > 0 && (
          <ul aria-label="Jobs" className="m-0 flex list-none flex-col gap-2 p-0">
            {day.jobs.map((entry) => (
              <li key={entry.id}>
                <JobCard
                  entry={entry}
                  variant="full"
                  selected={selectedEntryId !== null && entry.id === selectedEntryId}
                  highlightEmployeeId={highlightEmployeeId}
                  highlightIsSelf={highlightIsSelf}
                  onSelect={onSelectEntry}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
