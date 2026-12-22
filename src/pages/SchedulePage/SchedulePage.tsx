import { useMemo, useState } from 'react'
import { AppShell } from '../../components/layouts/AppShell'
import { ErrorState } from '../../components/molecules/ErrorState'
import { AppHeader } from '../../components/organisms/AppHeader'
import { DayPicker } from '../../components/organisms/DayPicker'
import { EmployeePicker } from '../../components/organisms/EmployeePicker'
import { useCatalogs } from '../../hooks/useCatalogs'
import { useCrewView } from '../../hooks/useCrewView'
import { useIdentity } from '../../hooks/useIdentity'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { useMode } from '../../hooks/useMode'
import { useScheduleParams } from '../../hooks/useScheduleParams'
import { useWeekData } from '../../hooks/useWeekData'
import { formatWeekRange, formatWeekdayShortMonthDay, todayIso, type IsoDate } from '../../lib/dates'
import { jobNumberLabel } from '../../lib/names'
import type { JobEntry } from '../../lib/schedule'
import { GridSchedule } from './GridSchedule'
import { PhoneSchedule } from './PhoneSchedule'
import { ScheduleSkeleton } from './ScheduleSkeleton'
import { scheduleView } from './scheduleView'

/** The layout switch (design.md Decision 7): the week grid from 768px, the drill-down below. */
const WIDE_QUERY = '(min-width: 768px)'

interface IdentityPicker {
  /** True only while the user is changing the identity from the identity menu. */
  open: boolean
  /** Identity menu "Change". */
  openToChange: () => void
  onSelect: (employeeId: number) => void
  /** "Continue without choosing": the identity becomes "Not set". */
  onSkip: () => void
  /** Dismissing (Escape, overlay, close button) only closes the picker, keeping the identity. */
  onOpenChange: (open: boolean) => void
}

/**
 * When the "Who are you?" picker is open and what its actions do (design.md Decision 1). It never
 * opens by itself, not even on a first visit: only the identity menu's "Change" opens it.
 * Dismissing it keeps the current identity.
 */
function useIdentityPicker(
  chooseEmployee: (employeeId: number) => void,
  skip: () => void,
): IdentityPicker {
  const [isChanging, setIsChanging] = useState(false)

  return {
    open: isChanging,
    openToChange: () => setIsChanging(true),
    onSelect: (employeeId) => {
      chooseEmployee(employeeId)
      setIsChanging(false)
    },
    onSkip: () => {
      skip()
      setIsChanging(false)
    },
    onOpenChange: (open) => {
      if (open) {
        return
      }
      setIsChanging(false)
    },
  }
}

interface DayPickerState {
  open: boolean
  /** The date centered when the picker opens. */
  initialDate: IsoDate
}

interface DayPickerControl extends DayPickerState {
  /** The header date: reopens the picker centered on `date` (today when it is out of range). */
  openFrom: (date: IsoDate) => void
  /**
   * A tile was chosen: closes the picker, then opens that day (a history push). Over the week
   * overview (the load-time picker), a day in another week first replaces the current entry with
   * that week's overview, so Back shows the chosen day's week; from the header date (a day open),
   * it is a plain push and Back returns to the day that was open.
   */
  onSelect: (date: IsoDate) => void
  /** Dismissing (Escape, overlay, close button) only closes the picker; the URL is unchanged. */
  onOpenChange: (open: boolean) => void
}

interface DayPickerInput {
  isWide: boolean
  day: IsoDate | null
  entry: number | null
  today: IsoDate
  /** `useScheduleParams().openDayInItsWeek`. */
  openDayInItsWeek: (date: IsoDate) => void
}

/**
 * When the "Choose a day" picker is open and what its actions do (change phone-start-day-picker,
 * design.md Decision 5). It opens by itself once per page load, on a narrow screen whose URL names
 * no day and no job: the state initializer runs only on mount, so URL changes ("Week view", Back)
 * never reopen it. A search filter does not count as a day. Widening the screen closes it, so
 * narrowing again does not bring it back.
 */
function useDayPicker({ isWide, day, entry, today, openDayInItsWeek }: DayPickerInput): DayPickerControl {
  const [state, setState] = useState<DayPickerState>(() => ({
    open: !isWide && day === null && entry === null,
    initialDate: today,
  }))
  if (isWide && state.open) {
    // Adjusting state while rendering: React re-renders right away, before committing.
    setState({ ...state, open: false })
  }

  return {
    ...state,
    openFrom: (date) => setState({ open: true, initialDate: date }),
    onSelect: (date) => {
      // Closed first, in the same batch as the navigation: the day view then moves focus to its
      // heading (from the load-time picker) or the dialog returns it to the header date.
      setState((current) => ({ ...current, open: false }))
      openDayInItsWeek(date)
    },
    onOpenChange: (open) => {
      if (open) {
        return
      }
      setState((current) => ({ ...current, open: false }))
    },
  }
}

/**
 * Keeps the last open entry while the detail panel animates closed, so its content does not vanish
 * mid-animation. Returns the open entry when there is one.
 */
function usePanelEntry(openEntry: JobEntry | undefined): JobEntry | undefined {
  const [lastEntry, setLastEntry] = useState(openEntry)
  if (openEntry !== undefined && openEntry !== lastEntry) {
    // Adjusting state while rendering: React re-renders right away, before committing.
    setLastEntry(openEntry)
  }
  return openEntry ?? lastEntry
}

/**
 * The schedule (route `/`). The only component that reads the URL, the device preferences and the
 * data; everything below it is presentational. The header stays on screen in every state, so the
 * week can be changed while loading or after an error.
 */
export function SchedulePage() {
  const params = useScheduleParams()
  const { week, day, entry, searchFilter } = params
  const { days, isLoading, error, refetch } = useWeekData(week)
  const { jobs, employees } = useCatalogs()
  const { identity, employee, chooseEmployee, skip } = useIdentity()
  const { mode, setMode } = useMode()
  const [crewView, setCrewView] = useCrewView()
  const picker = useIdentityPicker(chooseEmployee, skip)
  const isWide = useMediaQuery(WIDE_QUERY)
  const today = todayIso()
  const dayPicker = useDayPicker({ isWide, day, entry, today, openDayInItsWeek: params.openDayInItsWeek })

  const view = useMemo(
    () => scheduleView({ days, mode, identity, employee, searchFilter, entryId: entry, jobs, employees }),
    [days, mode, identity, employee, searchFilter, entry, jobs, employees],
  )
  const panelEntry = usePanelEntry(view.openEntry)

  // On phones with a day open, the header shows the day navigator instead of the week's (change
  // quieter-start-and-day-nav, design.md Decision 3). `day` always lies inside `week`, so this also
  // holds while loading or after an error. The chevrons call stepDay directly: focus stays on them,
  // as they remain mounted (Decision 5). The date reopens the day picker on the open day (change
  // phone-start-day-picker, Decision 5).
  const dayNav =
    !isWide && day !== null
      ? {
          label: formatWeekdayShortMonthDay(day),
          onBack: params.closeDay,
          onPrevious: () => params.stepDay(-1),
          onNext: () => params.stepDay(1),
          onPickDay: () => dayPicker.openFrom(day),
        }
      : null

  const header = (
    <AppHeader
      rangeLabel={formatWeekRange(week)}
      onPreviousWeek={() => params.stepWeek(-1)}
      onNextWeek={() => params.stepWeek(1)}
      onToday={params.goToToday}
      dayNav={dayNav}
      jobs={jobs}
      employees={employees}
      onSearchSelect={params.setSearchFilter}
      employeeName={view.employeeName}
      onChangeIdentity={picker.openToChange}
      // "Clear" goes back to "Not set" and "Everyone".
      onClearIdentity={skip}
      mode={mode}
      onModeChange={setMode}
      filterLabel={view.filterLabel}
      onClearFilter={params.clearSearchFilter}
    />
  )

  let content
  if (error) {
    content = <ErrorState message="Couldn't load the schedule." onRetry={refetch} />
  } else if (isLoading || !view.visibleDays) {
    content = <ScheduleSkeleton variant={isWide ? 'grid' : 'list'} />
  } else {
    const Schedule = isWide ? GridSchedule : PhoneSchedule
    content = (
      <Schedule
        days={view.visibleDays}
        today={today}
        emptyMessage={view.emptyMessage}
        hideEmptyWithAbsences={view.hideEmptyWithAbsences}
        highlightEmployeeId={view.highlightEmployeeId}
        highlightIsSelf={view.highlightIsSelf}
        day={day}
        openEntry={view.openEntry}
        panelEntry={panelEntry}
        panelTitle={panelEntry ? `${jobNumberLabel(panelEntry.number)} ${panelEntry.name}` : ''}
        onSelectDay={params.openDay}
        onStepDay={params.stepDay}
        onStepWeek={params.stepWeek}
        onSelectEntry={params.openEntry}
        onCloseEntry={params.closeEntry}
        crewView={crewView}
        onCrewViewChange={setCrewView}
      />
    )
  }

  return (
    <>
      <AppShell header={header}>{content}</AppShell>
      <EmployeePicker
        open={picker.open}
        onOpenChange={picker.onOpenChange}
        employees={employees}
        selectedEmployeeId={identity !== null && 'employeeId' in identity ? identity.employeeId : null}
        onSelect={picker.onSelect}
        onSkip={picker.onSkip}
      />
      {/* Phones only: from 768px the week grid has no day picker (design.md Decision 5). */}
      {!isWide && (
        <DayPicker
          open={dayPicker.open}
          onOpenChange={dayPicker.onOpenChange}
          today={today}
          initialDate={dayPicker.initialDate}
          onSelect={dayPicker.onSelect}
        />
      )}
    </>
  )
}
