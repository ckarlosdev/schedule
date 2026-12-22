import { useCallback, useLayoutEffect, useRef } from 'react'
import { DrillDownLayout } from '../../components/layouts/DrillDownLayout'
import { DayAgenda } from '../../components/organisms/DayAgenda'
import { JobDetail } from '../../components/organisms/JobDetail'
import { WeekList } from '../../components/organisms/WeekList'
import type { IsoDate } from '../../lib/dates'
import type { ScheduleContentProps } from './types'

/**
 * Phone schedule, below 768px (design.md Decision 7): the week overview (`WeekList`) or, with a
 * `day` parameter, that day's agenda (`DayAgenda`); the job detail opens in the bottom sheet of
 * `DrillDownLayout`. An `entry` without a `day` (a shared link) opens the sheet over the week.
 *
 * The day's controls ("Week view", previous / next day) are in the app header, which the page
 * builds (change quieter-start-and-day-nav, design.md Decisions 3 and 5); the agenda keeps the swipe.
 *
 * Opening a day unmounts the week list (and going back unmounts the day), so focus is moved by hand:
 * - a day opens (click, keyboard, URL): to the day heading;
 * - the day changes: to the new heading only if focus was in the agenda (a swipe after focusing a
 *   card). The header's day chevrons are outside the agenda and stay mounted, so they keep focus;
 * - back to the week ("Week view", browser Back): to the row of the day that was open, unless focus
 *   already sits on something else that is still on the page. "Week view" unmounts with the day
 *   navigator, so focus is lost and goes to the row.
 * Nothing moves on the first render, so a page load or a shared link keeps the browser's focus.
 */
export function PhoneSchedule({
  days,
  today,
  emptyMessage,
  hideEmptyWithAbsences,
  highlightEmployeeId,
  highlightIsSelf,
  day,
  openEntry,
  panelEntry,
  panelTitle,
  onSelectDay,
  onStepDay,
  onStepWeek,
  onSelectEntry,
  onCloseEntry,
  crewView,
  onCrewViewChange,
}: ScheduleContentProps) {
  const selectedDay = day === null ? undefined : days.find((candidate) => candidate.date === day)

  // Each view (the week, or a day) starts at the top of the page: without this, opening Saturday
  // from a scrolled week list would show the day's header under the sticky app header.
  const shownDate = selectedDay?.date ?? null
  const previousDate = useRef(shownDate)

  const agendaRef = useRef<HTMLDivElement>(null)
  const headingRef = useRef<HTMLElement>(null)
  const dayRows = useRef(new Map<IsoDate, HTMLButtonElement>())
  // Set when the day is swiped while focus is inside the agenda.
  const focusWasInAgenda = useRef(false)

  const setDayRow = useCallback((date: IsoDate, element: HTMLButtonElement | null) => {
    if (element) {
      dayRows.current.set(date, element)
    } else {
      dayRows.current.delete(date)
    }
  }, [])

  // For the swipe only: the header's chevrons call the page's stepDay directly.
  const stepDay = (delta: number) => {
    // Read now: a focused job card of the old day is gone by the time the new day renders.
    focusWasInAgenda.current = agendaRef.current?.contains(document.activeElement) ?? false
    onStepDay(delta)
  }

  useLayoutEffect(() => {
    const previous = previousDate.current
    if (previous === shownDate) return
    previousDate.current = shownDate
    const scroller = document.scrollingElement
    if (scroller) scroller.scrollTop = 0

    const keepFocusInAgenda = focusWasInAgenda.current
    focusWasInAgenda.current = false
    if (shownDate !== null) {
      // Opened from the week, or moved to another day with focus in the agenda.
      if (previous === null || keepFocusInAgenda || agendaRef.current?.contains(document.activeElement)) {
        headingRef.current?.focus({ preventScroll: true })
      }
    } else if (previous !== null && focusIsLost()) {
      // The scroll above went to the top; focus() brings a lower row (e.g. Saturday) into view.
      dayRows.current.get(previous)?.focus()
    }
  }, [shownDate])

  return (
    <DrillDownLayout
      open={openEntry !== undefined}
      onClose={onCloseEntry}
      panel={
        panelEntry && (
          <JobDetail entry={panelEntry} highlightEmployeeId={highlightEmployeeId} highlightIsSelf={highlightIsSelf} />
        )
      }
      panelTitle={panelTitle}
    >
      {selectedDay ? (
        <div ref={agendaRef}>
          <DayAgenda
            day={selectedDay}
            today={today}
            emptyMessage={emptyMessage}
            hideEmptyWithAbsences={hideEmptyWithAbsences}
            highlightEmployeeId={highlightEmployeeId}
            highlightIsSelf={highlightIsSelf}
            selectedEntryId={openEntry?.id ?? null}
            onSelectEntry={onSelectEntry}
            crewView={crewView}
            onCrewViewChange={onCrewViewChange}
            onPrevious={() => stepDay(-1)}
            onNext={() => stepDay(1)}
            headingRef={headingRef}
          />
        </div>
      ) : (
        <WeekList
          days={days}
          today={today}
          emptyMessage={emptyMessage}
          hideEmptyWithAbsences={hideEmptyWithAbsences}
          highlightEmployeeId={highlightEmployeeId}
          onSelectDay={onSelectDay}
          onPrevious={() => onStepWeek(-1)}
          onNext={() => onStepWeek(1)}
          dayRowRef={setDayRow}
        />
      )}
    </DrillDownLayout>
  )
}

/** True when nothing on the page has focus, e.g. because the focused element was just removed. */
function focusIsLost(): boolean {
  const active = document.activeElement
  return active === null || active === document.body || !active.isConnected
}
