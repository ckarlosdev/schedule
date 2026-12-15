import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '../../components/atoms/Button'
import { AppShell } from '../../components/layouts/AppShell'
import { DrillDownLayout } from '../../components/layouts/DrillDownLayout'
import { SplitPanelLayout } from '../../components/layouts/SplitPanelLayout'
import { AppHeader } from '../../components/organisms/AppHeader'
import { JobDetail } from '../../components/organisms/JobDetail'
import { WeekList } from '../../components/organisms/WeekList'
import { buildWeek, indexEmployees, indexJobs } from '../../lib/buildWeek'
import { addWeeks, formatWeekRange, todayIso, weekStartOf, type IsoDate } from '../../lib/dates'
import { jobNumberLabel } from '../../lib/names'
import type { Day, JobEntry, Mode } from '../../lib/schedule'
import { FIXTURE_REFS, fixture } from '../../mocks/fixture'
import { PlaceholderText, Readout, Variant } from './DemoParts'

// ---------------------------------------------------------------------------------------------
// Fixture data: the mock-mode fixture (relative to today), joined with buildWeek like the app does.
// ---------------------------------------------------------------------------------------------

const TODAY = todayIso()
const THIS_WEEK = weekStartOf(TODAY)
const JOBS_BY_ID = indexJobs(fixture.jobs)
const EMPLOYEES_BY_ID = indexEmployees(fixture.employees)
/** The fixture's published dates, as mock mode serves them (next week's Thu-Sat are not). */
const PUBLISHED_DATES: ReadonlySet<IsoDate> = new Set(fixture.publishedDays.map((day) => day.date))
const MARIA = FIXTURE_REFS.myScheduleEmployeeId

function weekOf(weekStart: IsoDate): Day[] {
  return buildWeek(
    fixture.schedules,
    fixture.absences,
    PUBLISHED_DATES,
    JOBS_BY_ID,
    EMPLOYEES_BY_ID,
    weekStartOf(weekStart),
  )
}

const ENTRIES = weekOf(THIS_WEEK).flatMap((day) => day.jobs)

/** An entry with a crew and a multi-line comment, so the panel content is long enough to scroll. */
const LONG_ENTRY: JobEntry | undefined =
  ENTRIES.find((entry) => entry.crew.length > 0 && entry.comment.includes('\n')) ??
  ENTRIES.reduce<JobEntry | undefined>(
    (biggest, entry) => (!biggest || entry.crew.length > biggest.crew.length ? entry : biggest),
    undefined,
  )

/** What the page will pass as `panelTitle`: the job number and name. */
function panelTitleOf(entry: JobEntry): string {
  return `${jobNumberLabel(entry.number)} ${entry.name}`
}

// ---------------------------------------------------------------------------------------------
// Demo helpers
// ---------------------------------------------------------------------------------------------

/** A phone-width frame (360px) for the phone content. */
function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="w-full max-w-[360px] rounded-card border border-dashed border-border bg-bg p-3">
      {children}
    </div>
  )
}

/** Open/close controls and state read-out shared by the two drill-down demos. */
function useDrillDemo() {
  const [open, setOpen] = useState(false)
  const [closeCount, setCloseCount] = useState(0)
  return {
    open,
    closeCount,
    openPanel: () => setOpen(true),
    onClose: () => {
      setOpen(false)
      setCloseCount((count) => count + 1)
    },
  }
}

// ---------------------------------------------------------------------------------------------
// Demos
// ---------------------------------------------------------------------------------------------

export function AppShellDemo() {
  const [weekStart, setWeekStart] = useState(THIS_WEEK)
  const [mode, setMode] = useState<Mode>('everyone')
  const [lastAction, setLastAction] = useState('none')
  const days = useMemo(() => weekOf(weekStart), [weekStart])
  const step = (amount: number, action: string) => {
    setWeekStart((current) => addWeeks(current, amount))
    setLastAction(action)
  }

  return (
    <>
      <Readout>
        week: {formatWeekRange(weekStart)} | last action: {lastAction}. Scroll inside the dashed frame: the header
        stays on top. The frame is the scroll container here; in the app it is the page.
      </Readout>
      <Readout>
        Playground only: this demo renders a second &lt;main&gt; inside the playground&apos;s own. The app has only
        the AppShell one.
      </Readout>
      <div className="h-[640px] w-full overflow-auto rounded-card border border-dashed border-border bg-bg">
        <AppShell
          header={
            <AppHeader
              rangeLabel={formatWeekRange(weekStart)}
              onPreviousWeek={() => step(-1, 'previous week')}
              onNextWeek={() => step(1, 'next week')}
              onToday={() => {
                setWeekStart(THIS_WEEK)
                setLastAction('today')
              }}
              jobs={fixture.jobs}
              employees={fixture.employees}
              onSearchSelect={(selection) => setLastAction(`search ${selection.type} ${selection.id}`)}
              employeeName={null}
              onChangeIdentity={() => setLastAction('change identity')}
              onClearIdentity={() => setLastAction('clear identity')}
              mode={mode}
              onModeChange={(next) => {
                setMode(next)
                setLastAction(`mode ${next}`)
              }}
              filterLabel={null}
              onClearFilter={() => setLastAction('clear filter')}
            />
          }
        >
          <WeekList
            days={days}
            today={TODAY}
            highlightEmployeeId={MARIA}
            onSelectDay={(date) => setLastAction(`select ${date}`)}
            onPrevious={() => step(-1, 'swipe previous')}
            onNext={() => step(1, 'swipe next')}
          />
        </AppShell>
      </div>
    </>
  )
}

export function DrillDownLayoutDemo() {
  const { open, closeCount, openPanel, onClose } = useDrillDemo()
  const days = weekOf(THIS_WEEK)

  if (!LONG_ENTRY) return <Readout>fixture has no entry with a crew</Readout>
  return (
    <>
      <Variant label="opens a bottom Sheet with JobDetail (crew + long comment); on close, focus returns to this button">
        <Button onClick={openPanel}>Open job detail (sheet)</Button>
      </Variant>
      <Readout>
        open: {String(open)} | onClose calls: {closeCount}
      </Readout>
      <PhoneFrame>
        <DrillDownLayout
          open={open}
          onClose={onClose}
          panel={<JobDetail entry={LONG_ENTRY} highlightEmployeeId={MARIA} />}
          panelTitle={panelTitleOf(LONG_ENTRY)}
        >
          <WeekList days={days} today={TODAY} onSelectDay={openPanel} onPrevious={() => {}} onNext={() => {}} />
        </DrillDownLayout>
      </PhoneFrame>
    </>
  )
}

export function SplitPanelLayoutDemo() {
  const { open, closeCount, openPanel, onClose } = useDrillDemo()

  if (!LONG_ENTRY) return <Readout>fixture has no entry with a crew</Readout>
  return (
    <>
      <Variant label="opens a side Dialog with JobDetail (crew + long comment); on close, focus returns to this button">
        <Button onClick={openPanel}>Open job detail (side panel)</Button>
      </Variant>
      <Readout>
        open: {String(open)} | onClose calls: {closeCount}
      </Readout>
      <SplitPanelLayout
        open={open}
        onClose={onClose}
        panel={<JobDetail entry={LONG_ENTRY} highlightEmployeeId={MARIA} />}
        panelTitle={panelTitleOf(LONG_ENTRY)}
      >
        <div className="rounded-card border border-dashed border-border bg-bg p-3">
          <PlaceholderText paragraphs={2} />
        </div>
      </SplitPanelLayout>
    </>
  )
}
