import type { IsoDate } from '../../lib/dates'
import type { CrewView, Day, JobEntry } from '../../lib/schedule'

/** Props shared by `PhoneSchedule` and `GridSchedule`, so `SchedulePage` wires both the same way. */
export interface ScheduleContentProps {
  /** The seven days to display (already filtered). */
  days: Day[]
  today: IsoDate
  /** Shown on days without jobs. */
  emptyMessage: string
  /** Omit the empty message on days with absences ("My week"). */
  hideEmptyWithAbsences: boolean
  /** The employee highlighted in crews, chips and absences. */
  highlightEmployeeId: number | null
  /** Whether the highlighted employee is the chosen one (" (you)"). */
  highlightIsSelf: boolean
  /** The `day` URL parameter: the phone day view, or the highlighted grid column. */
  day: IsoDate | null
  /** The open entry; the detail panel is open while it is defined. */
  openEntry: JobEntry | undefined
  /** The entry rendered in the panel: the open one, or the last one while the panel animates closed. */
  panelEntry: JobEntry | undefined
  /** Accessible name of the detail panel, e.g. "#2402 Riverside Plaza". */
  panelTitle: string
  /** Push: opens a day (phone). */
  onSelectDay: (date: IsoDate) => void
  /** Replace: moves the open day by `delta` days (phone swipe; the header's chevrons use the page's). */
  onStepDay: (delta: number) => void
  /** Replace: moves the week by `delta` weeks (phone swipe). */
  onStepWeek: (delta: number) => void
  /** Push: opens an entry's detail. */
  onSelectEntry: (entryId: number) => void
  /** Closes the detail panel. */
  onCloseEntry: () => void
  /** "All names" or the "+N" summary: phone day view only; the grid ignores it. */
  crewView: CrewView
  /** Remembers the crew view (the day view's "All names" switch): phone day view only; the grid ignores it. */
  onCrewViewChange: (view: CrewView) => void
}
