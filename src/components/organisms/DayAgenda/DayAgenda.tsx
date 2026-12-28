import { useId, type Ref } from 'react'
import { useSwipeable } from 'react-swipeable'
import { Badge } from '../../atoms/Badge'
import { cx } from '../../atoms/internal/cx'
import { Switch } from '../../atoms/Switch'
import { Text } from '../../atoms/Text'
import { EmptyState } from '../../molecules/EmptyState'
import { AbsenceList } from '../AbsenceList'
import { JobCard } from '../JobCard'
import { formatFullDate, type IsoDate } from '../../../lib/dates'
import { UNPUBLISHED_DAY_MESSAGE, type CrewView, type Day } from '../../../lib/schedule'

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
  /**
   * The cards' crew view (design.md Decision 4): `all` shows `expanded` cards (address and every crew
   * member's name and title), `summary` shows `compact` cards (one-line crew summary). Default `all`.
   */
  crewView?: CrewView
  /**
   * Called by the "All names" switch with the new view. The switch is shown on published days only,
   * and only when this callback is given, so it never renders without an effect.
   */
  onCrewViewChange?: (view: CrewView) => void
  /** Swipe right (the previous-day button lives in the app header). */
  onPrevious: () => void
  /** Swipe left (the next-day button lives in the app header). */
  onNext: () => void
  /**
   * The day heading (the summary line, named by the visually hidden full date). It is focusable from
   * script (`tabIndex={-1}`, not in the tab order), so the page can move focus to it when a day opens
   * or changes.
   */
  headingRef?: Ref<HTMLElement>
  className?: string
}

/**
 * Phone day view (prototype `.agenda`): a summary line, the day's absences, then a `JobCard` per job
 * (or the empty message). The absences come right after the summary line, so the people who are out
 * are seen first (change absences-first-and-crew-count, design.md Decision 1); in "My week"
 * (`hideEmptyWithAbsences`) an absent day shows its absences alone.
 *
 * The date and the navigation controls are in the app header (change quieter-start-and-day-nav,
 * design.md Decision 4), so the summary line is the day heading: a visually hidden full date
 * ("Monday, December 21, 2026"), the "Today" badge when it applies and the job count ("3 jobs") on
 * published days. A horizontal touch swipe changes the day; it needs at least 50px, ignores the
 * mouse and never blocks vertical scrolling. An unpublished day shows only the unpublished notice,
 * without the job count or absences (change brand-light-theme-published-days, design.md
 * Decision 3); the swipe works as on any other day.
 *
 * On published days the summary line is a row: the heading on the left and the "All names" switch
 * on the right (change day-view-all-names-and-comments, design.md Decision 4). The switch sits
 * outside the `h2`, so the heading's accessible name does not change. `crewView` picks the
 * `expanded` (`all`) or `compact` (`summary`) card variant.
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
  crewView = 'all',
  onCrewViewChange,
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
  // Whether the summary line shows anything besides the hidden date (not on an unpublished day
  // that is not today).
  const hasSummary = isToday || isPublished
  // The "All names" switch: published days only, and only with a handler to call.
  const changeCrewView = isPublished ? onCrewViewChange : undefined
  const cardVariant = crewView === 'all' ? 'expanded' : 'compact'

  return (
    <section {...swipeHandlers} aria-labelledby={headingId} className={className}>
      {/*
       * Prototype `.agenda-head`, reduced to the summary line. The spaces between the parts are
       * their own text nodes, so the accessible name reads "Monday, December 21, 2026 Today 3 jobs"
       * (a space inside the sr-only span may be trimmed); the flex gap spaces them on screen and the
       * dot is decorative. The global :focus-visible ring (accent outline) shows when focus arrives
       * by keyboard. The "All names" switch follows the heading in the same row, outside it.
       */}
      <div className={cx('flex items-center justify-between gap-2', hasSummary && 'mb-3.5')}>
        <Text
          variant="muted"
          as="h2"
          id={headingId}
          ref={headingRef}
          tabIndex={-1}
          className="flex min-w-0 flex-1 items-center gap-1.5 rounded-sm font-semibold"
        >
          <span className="sr-only">{formatFullDate(day.date)}</span>
          {isToday && (
            <>
              {' '}
              <Badge tone="today">Today</Badge>
            </>
          )}
          {isToday && isPublished && <span aria-hidden="true">·</span>}
          {isPublished && (
            <>
              {' '}
              <span>{`${jobCount} ${jobCount === 1 ? 'job' : 'jobs'}`}</span>
            </>
          )}
        </Text>
        {changeCrewView && (
          <Switch
            label="All names"
            checked={crewView === 'all'}
            onCheckedChange={(on) => changeCrewView(on ? 'all' : 'summary')}
          />
        )}
      </div>

      {!isPublished ? (
        <EmptyState icon="clock" message={UNPUBLISHED_DAY_MESSAGE} />
      ) : (
        <>
          {/*
           * People who are out come first (change absences-first-and-crew-count, design.md Decision 1).
           * The bottom margin spaces them from the job list or the empty message, and only then, so a
           * day with absences alone ends without trailing space. An empty list renders nothing.
           */}
          <AbsenceList
            absences={day.absences}
            highlightEmployeeId={highlightEmployeeId}
            highlightIsSelf={highlightIsSelf}
            className={jobCount > 0 || showEmpty ? 'mb-5' : undefined}
          />

          {showEmpty && <EmptyState message={emptyMessage} />}
          {jobCount > 0 && (
            <ul aria-label="Jobs" className="m-0 flex list-none flex-col gap-2.5 p-0">
              {day.jobs.map((entry) => (
                <li key={entry.id}>
                  <JobCard
                    entry={entry}
                    variant={cardVariant}
                    selected={selectedEntryId !== null && entry.id === selectedEntryId}
                    highlightEmployeeId={highlightEmployeeId}
                    highlightIsSelf={highlightIsSelf}
                    onSelect={onSelectEntry}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}
