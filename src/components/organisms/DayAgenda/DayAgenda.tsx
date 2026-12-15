import { useId, type Ref } from 'react'
import { useSwipeable } from 'react-swipeable'
import { Badge } from '../../atoms/Badge'
import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { Text } from '../../atoms/Text'
import { EmptyState } from '../../molecules/EmptyState'
import { AbsenceList } from '../AbsenceList'
import { JobCard } from '../JobCard'
import { formatMonthDayYear, formatWeekdayLong, type IsoDate } from '../../../lib/dates'
import { UNPUBLISHED_DAY_MESSAGE, type Day } from '../../../lib/schedule'

export interface DayAgendaProps {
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
  /** The entry whose detail is open; its card is marked as selected. */
  selectedEntryId?: number | null
  /** Called with the entry ID when a job card is activated. */
  onSelectEntry: (entryId: number) => void
  /** "Back to week". */
  onBack: () => void
  /** "Previous day" button or swipe right. */
  onPrevious: () => void
  /** "Next day" button or swipe left. */
  onNext: () => void
  /**
   * The day heading (weekday title). It is focusable from script (`tabIndex={-1}`, not in the tab
   * order), so the page can move focus to it when a day opens or changes.
   */
  headingRef?: Ref<HTMLElement>
  className?: string
}

/**
 * Phone day view (prototype `.agenda`): back / title / previous and next day, a compact `JobCard`
 * per job (or the empty message) and the day's absences. A horizontal touch swipe changes the day;
 * it needs at least 50px, ignores the mouse and never blocks vertical scrolling. An unpublished day
 * shows only the unpublished notice, and its subtitle only the date, without the job count
 * (design.md Decision 3); the header controls and the swipe work as on any other day.
 */
export function DayAgenda({
  day,
  today,
  emptyMessage = 'No jobs',
  hideEmptyWithAbsences = false,
  highlightEmployeeId = null,
  highlightIsSelf = true,
  selectedEntryId = null,
  onSelectEntry,
  onBack,
  onPrevious,
  onNext,
  headingRef,
  className,
}: DayAgendaProps) {
  const headingId = useId()
  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => onNext(),
    onSwipedRight: () => onPrevious(),
    delta: 50,
    trackTouch: true,
    trackMouse: false,
    preventScrollOnSwipe: false,
  })
  const isToday = day.date === today
  const isPublished = day.isPublished
  const jobCount = day.jobs.length
  const showEmpty = jobCount === 0 && !(hideEmptyWithAbsences && day.absences.length > 0)

  return (
    <section {...swipeHandlers} aria-labelledby={headingId} className={className}>
      {/* Prototype `.agenda-head`. */}
      <div className="mb-3.5 flex items-center gap-2">
        <IconButton label="Back to week" onClick={onBack}>
          <Icon name="chevron-left" />
        </IconButton>
        <div className="min-w-0 flex-1">
          <Text
            variant="title"
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            // The global :focus-visible ring (accent outline) shows when focus arrives by keyboard.
            className="flex items-center gap-2 rounded-sm"
          >
            {formatWeekdayLong(day.date)}
            {isToday && <Badge tone="today">Today</Badge>}
          </Text>
          <Text variant="muted" className="mt-0.5">
            {formatMonthDayYear(day.date)}
            {isPublished && ` · ${jobCount} ${jobCount === 1 ? 'job' : 'jobs'}`}
          </Text>
        </div>
        <IconButton label="Previous day" onClick={onPrevious}>
          <Icon name="chevron-left" />
        </IconButton>
        <IconButton label="Next day" onClick={onNext}>
          <Icon name="chevron-right" />
        </IconButton>
      </div>

      {!isPublished ? (
        <EmptyState icon="clock" message={UNPUBLISHED_DAY_MESSAGE} />
      ) : (
        <>
          {showEmpty && <EmptyState message={emptyMessage} />}
          {jobCount > 0 && (
            <ul aria-label="Jobs" className="m-0 flex list-none flex-col gap-2.5 p-0">
              {day.jobs.map((entry) => (
                <li key={entry.id}>
                  <JobCard
                    entry={entry}
                    variant="compact"
                    selected={selectedEntryId !== null && entry.id === selectedEntryId}
                    highlightEmployeeId={highlightEmployeeId}
                    highlightIsSelf={highlightIsSelf}
                    onSelect={onSelectEntry}
                  />
                </li>
              ))}
            </ul>
          )}

          <AbsenceList
            absences={day.absences}
            highlightEmployeeId={highlightEmployeeId}
            highlightIsSelf={highlightIsSelf}
            // Without jobs or an empty message above, the absences follow the day heading directly.
            className={jobCount > 0 || showEmpty ? 'mt-5' : undefined}
          />
        </>
      )}
    </section>
  )
}
