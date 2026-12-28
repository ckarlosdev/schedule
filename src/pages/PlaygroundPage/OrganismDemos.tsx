import { useMemo, useState, type ReactNode } from 'react'
import { Button } from '../../components/atoms/Button'
import { Icon } from '../../components/atoms/Icon'
import { AbsenceList } from '../../components/organisms/AbsenceList'
import { AppHeader } from '../../components/organisms/AppHeader'
import { DayAgenda } from '../../components/organisms/DayAgenda'
import { DayColumn } from '../../components/organisms/DayColumn'
import { DayPicker } from '../../components/organisms/DayPicker'
import { DayRow } from '../../components/organisms/DayRow'
import { EmployeePicker } from '../../components/organisms/EmployeePicker'
import { IdentityMenu } from '../../components/organisms/IdentityMenu'
import { JobCard } from '../../components/organisms/JobCard'
import { JobDetail } from '../../components/organisms/JobDetail'
import { ScheduleSearch, type SearchSelection } from '../../components/organisms/ScheduleSearch'
import { WeekGrid } from '../../components/organisms/WeekGrid'
import { WeekList } from '../../components/organisms/WeekList'
import { buildWeek, indexEmployees, indexJobs } from '../../lib/buildWeek'
import {
  addDays,
  addWeeks,
  formatWeekRange,
  formatWeekdayShort,
  formatWeekdayShortMonthDay,
  todayIso,
  weekStartOf,
  type IsoDate,
} from '../../lib/dates'
import { filterByEmployee } from '../../lib/filters'
import { UNPUBLISHED_DAY_MESSAGE, type CrewView, type Day, type JobEntry, type Mode } from '../../lib/schedule'
import { FIXTURE_REFS, UNKNOWN_EMPLOYEE_ID, fixture } from '../../mocks/fixture'
import { Readout, Variant } from './DemoParts'

// ---------------------------------------------------------------------------------------------
// Fixture data: the mock-mode fixture (relative to today), joined with buildWeek like the app does.
// ---------------------------------------------------------------------------------------------

const TODAY = todayIso()
const THIS_WEEK = weekStartOf(TODAY)
const JOBS_BY_ID = indexJobs(fixture.jobs)
const EMPLOYEES_BY_ID = indexEmployees(fixture.employees)
/** The fixture's published dates, as mock mode serves them (next week's Thu-Sat are not). */
const PUBLISHED_DATES: ReadonlySet<IsoDate> = new Set(fixture.publishedDays.map((day) => day.date))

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

const WEEK = weekOf(THIS_WEEK)
const ENTRIES = WEEK.flatMap((day) => day.jobs)

/** Maria Lopez: on two crews this week and absent on Thursday. */
const MARIA = FIXTURE_REFS.myScheduleEmployeeId
const MY_WEEK = filterByEmployee(WEEK, MARIA)

const SPECIAL = {
  mariaJob: ENTRIES.find((entry) => entry.crew.some((member) => member.id === MARIA) && entry.comment !== ''),
  longComment: ENTRIES.find((entry) => entry.comment.includes('\n')),
  emptyComment: ENTRIES.find((entry) => entry.comment.trim() === '' && entry.crew.length > 0 && !entry.isUnknownJob),
  noCrew: ENTRIES.find((entry) => entry.crew.length === 0),
  oneCrew: ENTRIES.find((entry) => entry.crew.length === 1),
  emptyAddress: ENTRIES.find((entry) => entry.jobsId === FIXTURE_REFS.emptyAddressJobsId),
  unknownJob: ENTRIES.find((entry) => entry.isUnknownJob),
  unknownEmployee: ENTRIES.find((entry) => entry.crew.some((member) => member.id === UNKNOWN_EMPLOYEE_ID)),
  bigCrew: ENTRIES.reduce<JobEntry | undefined>(
    (biggest, entry) => (!biggest || entry.crew.length > biggest.crew.length ? entry : biggest),
    undefined,
  ),
}

/**
 * Demo-only entry: the big crew with Maria as its last member, so without the compact card's
 * reorder she would fall inside "+N". Negative ID so it never clashes with a fixture entry.
 */
const MARIA_MEMBER = SPECIAL.mariaJob?.crew.find((member) => member.id === MARIA)
const MARIA_IN_BIG_CREW: JobEntry | undefined =
  SPECIAL.bigCrew && MARIA_MEMBER
    ? {
        ...SPECIAL.bigCrew,
        id: -SPECIAL.bigCrew.id,
        crew: [...SPECIAL.bigCrew.crew.filter((member) => member.id !== MARIA), MARIA_MEMBER],
      }
    : undefined

/**
 * Demo-only crew-count cases the fixture lacks (its one-member job has no comment, its crewless job
 * has one): the same entries with the comment swapped. IDs offset far below the other demo entries.
 */
const ONE_CREW_WITH_COMMENT: JobEntry | undefined = SPECIAL.oneCrew && {
  ...SPECIAL.oneCrew,
  id: -100_000 - SPECIAL.oneCrew.id,
  comment: 'Pick up the keys at the office first.',
}
const NO_CREW_NO_COMMENT: JobEntry | undefined = SPECIAL.noCrew && {
  ...SPECIAL.noCrew,
  id: -200_000 - SPECIAL.noCrew.id,
  comment: '',
}

const SUNDAY = WEEK[0]
const MONDAY = WEEK[1]
const TODAY_DAY = WEEK.find((day) => day.date === TODAY)
const MARIA_ABSENCE_DAY = WEEK.find((day) => day.absences.some((absence) => absence.employeeId === MARIA))
/** This week's first published day with both jobs and absences (the fixture's Monday has two absences). */
const JOBS_AND_ABSENCES_DAY = WEEK.find((day) => day.isPublished && day.jobs.length > 0 && day.absences.length > 0)

/** Next week: partially published (its Thursday, Friday and Saturday are not, design.md Decision 4). */
const NEXT_WEEK_START = addWeeks(THIS_WEEK, 1)
const NEXT_WEEK = weekOf(NEXT_WEEK_START)
const MY_NEXT_WEEK = filterByEmployee(NEXT_WEEK, MARIA)
/** Next week's Thursday: the first unpublished fixture date (it has schedules and absences). */
const UNPUBLISHED_DATE: IsoDate = FIXTURE_REFS.unpublishedDates(TODAY)[0] ?? addDays(NEXT_WEEK_START, 4)
const UNPUBLISHED_DAY = NEXT_WEEK.find((day) => day.date === UNPUBLISHED_DATE)
const MY_UNPUBLISHED_DAY = MY_NEXT_WEEK.find((day) => day.date === UNPUBLISHED_DATE)
/** The first published fixture day (previous week to next week) with absences and no jobs. */
const ABSENCES_NO_JOBS_DAY = [...weekOf(addWeeks(THIS_WEEK, -1)), ...WEEK, ...NEXT_WEEK].find(
  (day) => day.isPublished && day.jobs.length === 0 && day.absences.length > 0,
)

// ---------------------------------------------------------------------------------------------
// Demo helpers
// ---------------------------------------------------------------------------------------------

/** Placeholder when the fixture lacks a case (it should never show). */
function Missing({ what }: { what: string }) {
  return <Readout>fixture has no {what}</Readout>
}

/** A phone-width frame (360px) for the phone organisms. */
function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="w-full max-w-[360px] rounded-card border border-dashed border-border bg-bg p-3">
      {children}
    </div>
  )
}

/** Toggle shared by the interactive demos: "My week" for Maria with "Not scheduled". */
function MyWeekToggle({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-[13px] text-muted md:min-h-8">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      My week (Maria Lopez): filter, highlight and "Not scheduled"
    </label>
  )
}

// ---------------------------------------------------------------------------------------------
// Demos
// ---------------------------------------------------------------------------------------------

/** Array filter for demo lists: drops missing fixture cases and repeats (one case can cover two). */
function isNewEntry(entry: JobEntry | undefined, index: number, all: (JobEntry | undefined)[]): entry is JobEntry {
  return entry !== undefined && all.findIndex((other) => other?.id === entry.id) === index
}

export function JobCardDemo() {
  const [selected, setSelected] = useState<number | null>(null)
  const compact = [
    SPECIAL.mariaJob,
    SPECIAL.longComment,
    SPECIAL.emptyComment,
    MARIA_IN_BIG_CREW,
    SPECIAL.bigCrew,
    SPECIAL.oneCrew,
    ONE_CREW_WITH_COMMENT,
    SPECIAL.noCrew,
    NO_CREW_NO_COMMENT,
    SPECIAL.unknownJob,
  ].filter(isNewEntry)
  const expanded = [
    SPECIAL.mariaJob,
    SPECIAL.longComment,
    SPECIAL.emptyAddress,
    SPECIAL.oneCrew,
    ONE_CREW_WITH_COMMENT,
    SPECIAL.noCrew,
    NO_CREW_NO_COMMENT,
    SPECIAL.bigCrew,
    SPECIAL.unknownJob,
  ].filter(isNewEntry)
  const full = [
    SPECIAL.mariaJob,
    SPECIAL.longComment,
    SPECIAL.emptyComment,
    SPECIAL.bigCrew,
    SPECIAL.oneCrew,
    ONE_CREW_WITH_COMMENT,
    SPECIAL.noCrew,
    NO_CREW_NO_COMMENT,
    SPECIAL.unknownJob,
    SPECIAL.unknownEmployee,
  ].filter(isNewEntry)
  /** Narrow-column cases: several, one and no crew members, each with a comment. */
  const narrow = [SPECIAL.mariaJob, SPECIAL.longComment, ONE_CREW_WITH_COMMENT, SPECIAL.noCrew].filter(isNewEntry)
  return (
    <>
      <Readout>
        last onSelect: {selected ?? 'none'} (the selected card gets the accent border). Highlighted employee: Maria
        Lopez. Cards with a comment show the red comment icon top right: it opens the comment, not the card. On
        expanded cards the address opens Google Maps in a new tab without selecting the card. Every card shows the
        crew count (people icon and number) after the start time; screen readers hear "N employees" ("1 employee").
        The 1-member job with a comment and the crewless job without one are demo-only copies of fixture jobs.
      </Readout>
      <Variant label="variant=compact (phone day view, 360px): Maria's job (comment), long multi-line comment, no comment, big crew with Maria last (she moves first), big crew (+N), 1 crew member (no comment, comment), no crew (comment, no comment), unknown job">
        <div className="flex w-full max-w-[360px] flex-col gap-2.5">
          {compact.map((entry) => (
            <JobCard
              key={entry.id}
              entry={entry}
              variant="compact"
              selected={entry.id === selected}
              highlightEmployeeId={MARIA}
              onSelect={setSelected}
            />
          ))}
        </div>
      </Variant>
      <Variant label="variant=expanded (phone day view with All names on, 360px): Maria's job (comment, highlighted in place), long multi-line comment, no address (no address row), 1 crew member (no comment, comment), no crew (comment, no comment), big crew, unknown job">
        <div className="flex w-full max-w-[360px] flex-col gap-2.5">
          {expanded.map((entry) => (
            <JobCard
              key={entry.id}
              entry={entry}
              variant="expanded"
              selected={entry.id === selected}
              highlightEmployeeId={MARIA}
              onSelect={setSelected}
            />
          ))}
        </div>
      </Variant>
      <Variant label="variant=full (grid column, 180px): Maria highlighted (comment), long multi-line comment, no comment, big crew, 1 crew member (no comment, comment), no crew (comment, no comment), unknown job, unknown employee">
        <div className="flex flex-wrap items-start gap-2">
          {full.map((entry) => (
            <div key={entry.id} className="w-[180px]">
              <JobCard
                entry={entry}
                variant="full"
                selected={entry.id === selected}
                highlightEmployeeId={MARIA}
                onSelect={setSelected}
              />
            </div>
          ))}
        </div>
      </Variant>
      <Variant label="variant=full in a narrow column (130px, like the grid around 1024px) with a comment: several, 1 and no crew members; the count may wrap under the time, the time never splits">
        <div className="flex flex-wrap items-start gap-2">
          {narrow.map((entry) => (
            <div key={entry.id} className="w-[130px]">
              <JobCard
                entry={entry}
                variant="full"
                selected={entry.id === selected}
                highlightEmployeeId={MARIA}
                onSelect={setSelected}
              />
            </div>
          ))}
        </div>
      </Variant>
    </>
  )
}

export function AbsenceListDemo() {
  return (
    <>
      <Variant label="normal (Monday)">
        <div className="w-full max-w-[360px]">
          {MONDAY ? <AbsenceList absences={MONDAY.absences} /> : <Missing what="Monday" />}
        </div>
      </Variant>
      <Variant label="compact (grid column, 180px) and highlighted employee (Maria's day off)">
        {MARIA_ABSENCE_DAY ? (
          <>
            <div className="w-[180px]">
              <AbsenceList absences={MARIA_ABSENCE_DAY.absences} compact highlightEmployeeId={MARIA} />
            </div>
            <div className="w-full max-w-[360px]">
              <AbsenceList absences={MARIA_ABSENCE_DAY.absences} highlightEmployeeId={MARIA} />
            </div>
          </>
        ) : (
          <Missing what="absence for Maria" />
        )}
      </Variant>
      <Variant label="empty list">
        <AbsenceList absences={[]} />
        <Readout>(renders nothing)</Readout>
      </Variant>
    </>
  )
}

/** JobDetail inside a 420px box, like the side panel, with a stand-in for the container's close button. */
function DetailBox({ label, entry }: { label: string; entry: JobEntry | undefined }) {
  return (
    <Variant label={label}>
      {entry ? (
        <div className="relative w-full max-w-[420px] rounded-card border border-border bg-surface">
          <span
            aria-hidden="true"
            title="Stand-in for the Sheet/Dialog close button"
            className="absolute top-3 right-3 inline-grid size-11 place-items-center rounded-[10px] border border-dashed border-border text-faint md:size-10"
          >
            <Icon name="close" />
          </span>
          <JobDetail entry={entry} highlightEmployeeId={MARIA} />
        </div>
      ) : (
        <Missing what={label} />
      )}
    </Variant>
  )
}

export function JobDetailDemo() {
  return (
    <>
      <Readout>
        Content only: the Sheet / side Dialog container comes in group 9. The dashed square marks where its close
        button sits. Highlighted employee: Maria Lopez.
      </Readout>
      <DetailBox label="full detail, Maria highlighted" entry={SPECIAL.mariaJob} />
      <DetailBox label="long multi-line comment" entry={SPECIAL.longComment} />
      <DetailBox label="empty comment (no Comment section)" entry={SPECIAL.emptyComment} />
      <DetailBox label='no crew ("No crew assigned", Crew (0))' entry={SPECIAL.noCrew} />
      <DetailBox label="empty address (no map link): job 2418" entry={SPECIAL.emptyAddress} />
      <DetailBox label="unknown job (no address)" entry={SPECIAL.unknownJob} />
      <DetailBox label='unknown employee ("Employee #9998", title "—")' entry={SPECIAL.unknownEmployee} />
      <DetailBox label="big crew" entry={SPECIAL.bigCrew} />
    </>
  )
}

export function DayRowDemo() {
  const [selected, setSelected] = useState<IsoDate | null>(null)
  const mySunday = MY_WEEK[0]
  return (
    <>
      <Readout>last onSelect: {selected ?? 'none'}</Readout>
      <PhoneFrame>
        <div className="flex flex-col gap-4">
          <Variant label="today (Maria's chip highlighted)">
            {TODAY_DAY ? (
              <DayRow day={TODAY_DAY} today={TODAY} highlightEmployeeId={MARIA} onSelect={setSelected} />
            ) : (
              <Missing what="today in the current week" />
            )}
          </Variant>
          <Variant label="Monday, not today, Maria highlighted">
            {MONDAY && (
              <DayRow day={MONDAY} today={addDays(TODAY, 30)} highlightEmployeeId={MARIA} onSelect={setSelected} />
            )}
          </Variant>
          <Variant label='empty Sunday ("No jobs")'>
            {SUNDAY && <DayRow day={SUNDAY} today={TODAY} onSelect={setSelected} />}
          </Variant>
          <Variant label='"Not scheduled" (My week, empty day)'>
            {mySunday && (
              <DayRow
                day={mySunday}
                today={TODAY}
                emptyMessage="Not scheduled"
                highlightEmployeeId={MARIA}
                onSelect={setSelected}
              />
            )}
          </Variant>
          <Variant label={`unpublished (next Thursday, ${UNPUBLISHED_DATE}): notice only, no chips or "N off"; name ends ": ${UNPUBLISHED_DAY_MESSAGE}"`}>
            {UNPUBLISHED_DAY ? (
              <DayRow day={UNPUBLISHED_DAY} today={TODAY} highlightEmployeeId={MARIA} onSelect={setSelected} />
            ) : (
              <Missing what="unpublished day" />
            )}
          </Variant>
          <Variant label='unpublished + today (today passed as that date): Today style and ", Today" kept'>
            {UNPUBLISHED_DAY ? (
              <DayRow day={UNPUBLISHED_DAY} today={UNPUBLISHED_DATE} highlightEmployeeId={MARIA} onSelect={setSelected} />
            ) : (
              <Missing what="unpublished day" />
            )}
          </Variant>
          <Variant label='unpublished in My week ("Not scheduled" and hideEmptyWithAbsences passed, both ignored)'>
            {MY_UNPUBLISHED_DAY ? (
              <DayRow
                day={MY_UNPUBLISHED_DAY}
                today={TODAY}
                emptyMessage="Not scheduled"
                hideEmptyWithAbsences
                highlightEmployeeId={MARIA}
                onSelect={setSelected}
              />
            ) : (
              <Missing what="unpublished day in My week" />
            )}
          </Variant>
        </div>
      </PhoneFrame>
    </>
  )
}

export function WeekListDemo() {
  const [weekStart, setWeekStart] = useState(THIS_WEEK)
  const [myWeek, setMyWeek] = useState(false)
  const [lastAction, setLastAction] = useState('none')
  const days = useMemo(() => {
    const week = weekOf(weekStart)
    return myWeek ? filterByEmployee(week, MARIA) : week
  }, [weekStart, myWeek])

  return (
    <>
      <MyWeekToggle checked={myWeek} onChange={setMyWeek} />
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            setWeekStart(NEXT_WEEK_START)
            setLastAction('jump to next week')
          }}
        >
          Partially published week (next week)
        </Button>
      </div>
      <Readout>
        week: {formatWeekRange(weekStart)} | last action: {lastAction} (swipe with touch emulation in DevTools; the
        fixture covers the previous, current and next week; next week's Thu-Sat are unpublished)
      </Readout>
      <PhoneFrame>
        <WeekList
          days={days}
          today={TODAY}
          emptyMessage={myWeek ? 'Not scheduled' : 'No jobs'}
          highlightEmployeeId={MARIA}
          onSelectDay={(date) => setLastAction(`select ${date}`)}
          onPrevious={() => {
            setWeekStart((current) => addWeeks(current, -1))
            setLastAction('previous')
          }}
          onNext={() => {
            setWeekStart((current) => addWeeks(current, 1))
            setLastAction('next')
          }}
        />
      </PhoneFrame>
    </>
  )
}

export function DayAgendaDemo() {
  const [date, setDate] = useState(TODAY)
  const [myWeek, setMyWeek] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const [lastAction, setLastAction] = useState('none')
  const [crewView, setCrewView] = useState<CrewView>('all')
  const day = useMemo(() => {
    const week = weekOf(weekStartOf(date))
    const shown = myWeek ? filterByEmployee(week, MARIA) : week
    return shown.find((candidate) => candidate.date === date)
  }, [date, myWeek])

  const step = (amount: number, action: string) => {
    setDate((current) => addDays(current, amount))
    setLastAction(action)
  }

  return (
    <>
      <MyWeekToggle checked={myWeek} onChange={setMyWeek} />
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => setDate(TODAY)}>Today</Button>
        <Button onClick={() => setDate(THIS_WEEK)}>Empty day (Sunday)</Button>
        {JOBS_AND_ABSENCES_DAY && (
          <Button onClick={() => setDate(JOBS_AND_ABSENCES_DAY.date)}>
            Jobs and absences ({formatWeekdayShort(JOBS_AND_ABSENCES_DAY.date)})
          </Button>
        )}
        {ABSENCES_NO_JOBS_DAY && (
          <Button onClick={() => setDate(ABSENCES_NO_JOBS_DAY.date)}>
            Absences, no jobs ({formatWeekdayShortMonthDay(ABSENCES_NO_JOBS_DAY.date)})
          </Button>
        )}
        {MARIA_ABSENCE_DAY && (
          <Button onClick={() => setDate(MARIA_ABSENCE_DAY.date)}>Maria's day off (try My week)</Button>
        )}
        {SPECIAL.mariaJob && (
          <Button onClick={() => setDate(SPECIAL.mariaJob?.date ?? TODAY)}>Maria's job day</Button>
        )}
        {SPECIAL.unknownJob && <Button onClick={() => setDate(SPECIAL.unknownJob?.date ?? TODAY)}>Unknown job day</Button>}
        <Button onClick={() => setDate(UNPUBLISHED_DATE)}>Unpublished day (next Thursday)</Button>
      </div>
      <Readout>
        date: {date} | crew view: {crewView} | selected entry: {selected ?? 'none'} | last action: {lastAction}
      </Readout>
      <PhoneFrame>
        {day ? (
          <DayAgenda
            day={day}
            today={TODAY}
            emptyMessage={myWeek ? 'Not scheduled' : 'No jobs'}
            // As the page does in "My week": an absent day shows its absences, not "Not scheduled".
            hideEmptyWithAbsences={myWeek}
            highlightEmployeeId={MARIA}
            selectedEntryId={selected}
            onSelectEntry={(entryId) => {
              setSelected(entryId)
              setLastAction(`select entry ${entryId}`)
            }}
            crewView={crewView}
            onCrewViewChange={(view) => {
              setCrewView(view)
              setLastAction(`crew view ${view}`)
            }}
            onPrevious={() => step(-1, 'previous')}
            onNext={() => step(1, 'next')}
          />
        ) : (
          <Missing what={`day ${date}`} />
        )}
      </PhoneFrame>
    </>
  )
}

interface DayColumnVariant {
  label: string
  day: Day | undefined
  highlighted: boolean
  emptyMessage?: string
  /** Defaults to the real today. */
  today?: IsoDate
}

export function DayColumnDemo() {
  const [selected, setSelected] = useState<number | null>(null)
  const tuesday = WEEK[2]
  const variants: DayColumnVariant[] = [
    { label: 'today', day: TODAY_DAY, highlighted: false },
    { label: 'jobs and absences (absences first)', day: JOBS_AND_ABSENCES_DAY, highlighted: false },
    { label: 'absences, no jobs', day: ABSENCES_NO_JOBS_DAY, highlighted: false },
    { label: 'highlighted (selected day)', day: tuesday, highlighted: true },
    { label: 'empty Sunday', day: SUNDAY, highlighted: false },
    { label: 'Not scheduled', day: MY_WEEK[0], highlighted: false, emptyMessage: 'Not scheduled' },
    { label: 'unpublished (next Thursday)', day: UNPUBLISHED_DAY, highlighted: false },
    { label: 'unpublished + today', day: UNPUBLISHED_DAY, highlighted: false, today: UNPUBLISHED_DATE },
  ]
  return (
    <>
      <Readout>last onSelectEntry: {selected ?? 'none'}. Highlighted employee: Maria Lopez.</Readout>
      <div className="flex items-start gap-2.5 overflow-x-auto pb-2">
        {variants.map(({ label, day, highlighted, emptyMessage, today = TODAY }) => (
          <div key={label} className="flex w-[190px] shrink-0 flex-col gap-1 p-0.5">
            <span className="font-mono text-xs text-faint">{label}</span>
            {day ? (
              <DayColumn
                day={day}
                today={today}
                emptyMessage={emptyMessage}
                highlightEmployeeId={MARIA}
                highlighted={highlighted}
                selectedEntryId={selected}
                onSelectEntry={setSelected}
              />
            ) : (
              <Missing what={label} />
            )}
          </div>
        ))}
      </div>
    </>
  )
}

export function WeekGridDemo() {
  const [highlightedDate, setHighlightedDate] = useState<IsoDate | null>(null)
  const [selected, setSelected] = useState<number | null>(null)
  const [myWeek, setMyWeek] = useState(false)
  const [nextWeek, setNextWeek] = useState(false)
  const week = nextWeek ? NEXT_WEEK : WEEK
  const days = nextWeek ? (myWeek ? MY_NEXT_WEEK : NEXT_WEEK) : myWeek ? MY_WEEK : WEEK

  const showWeek = (next: boolean) => {
    setNextWeek(next)
    setHighlightedDate(null)
  }

  return (
    <>
      <MyWeekToggle checked={myWeek} onChange={setMyWeek} />
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Week">
        <Button
          aria-pressed={!nextWeek}
          className={!nextWeek ? 'border-accent text-accent' : undefined}
          onClick={() => showWeek(false)}
        >
          This week
        </Button>
        <Button
          aria-pressed={nextWeek}
          className={nextWeek ? 'border-accent text-accent' : undefined}
          onClick={() => showWeek(true)}
        >
          Next week (partially published)
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Highlighted day">
        <Button aria-pressed={highlightedDate === null} onClick={() => setHighlightedDate(null)}>
          None
        </Button>
        {week.map((day) => (
          <Button
            key={day.date}
            aria-pressed={highlightedDate === day.date}
            className={highlightedDate === day.date ? 'border-accent text-accent' : undefined}
            onClick={() => setHighlightedDate(day.date)}
          >
            {formatWeekdayShort(day.date)}
          </Button>
        ))}
      </div>
      <Readout>
        highlightedDate: {highlightedDate ?? 'none'} | last onSelectEntry: {selected ?? 'none'} (narrow the window to
        see the column scroll into view)
      </Readout>
      <WeekGrid
        days={days}
        today={TODAY}
        emptyMessage={myWeek ? 'Not scheduled' : 'No jobs'}
        highlightEmployeeId={MARIA}
        highlightedDate={highlightedDate}
        selectedEntryId={selected}
        onSelectEntry={setSelected}
      />
    </>
  )
}

// ---------------------------------------------------------------------------------------------
// Header, identity and search (group 8): fixture catalogs and local state stand in for the page.
// ---------------------------------------------------------------------------------------------

const MARIA_NAME = (() => {
  const employee = EMPLOYEES_BY_ID.get(MARIA)
  return employee ? `${employee.firstName} ${employee.lastName}` : 'Maria Lopez'
})()

/** What the page will show in the filter chip: "Job 2402" or the employee's full name. */
function selectionLabel(selection: SearchSelection): string {
  if (selection.type === 'job') {
    const job = JOBS_BY_ID.get(selection.id)
    return job ? `Job ${job.number}` : `Job #${selection.id}`
  }
  const employee = EMPLOYEES_BY_ID.get(selection.id)
  return employee ? `${employee.firstName} ${employee.lastName}` : `Employee #${selection.id}`
}

/** A labelled checkbox for the demo controls. */
function DemoToggle({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="inline-flex min-h-11 items-center gap-2 text-[13px] text-muted md:min-h-8">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  )
}

export function ScheduleSearchDemo() {
  const [selection, setSelection] = useState<SearchSelection | null>(null)
  return (
    <>
      <Readout>
        last onSelect:{' '}
        {selection ? `${selection.type} ${selection.id} (${selectionLabel(selection)})` : 'none'}. Try "240",
        "smith", "austin b", "zzz" (No matches); ↑ ↓ Enter, Escape, click outside.
      </Readout>
      {/* Bottom padding leaves room for the absolute suggestion list. */}
      <div className="w-full max-w-md pb-72">
        <ScheduleSearch jobs={fixture.jobs} employees={fixture.employees} onSelect={setSelection} />
      </div>
    </>
  )
}

export function EmployeePickerDemo() {
  const [open, setOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(MARIA)
  const [outcome, setOutcome] = useState('none')
  const selectedName = selectedId === null ? 'none' : selectionLabel({ type: 'employee', id: selectedId })

  return (
    <>
      <Variant label="opened by the page; Escape, the overlay or the close button call onOpenChange(false)">
        <Button onClick={() => setOpen(true)}>Open “Who are you?”</Button>
        <Button variant="ghost" onClick={() => setSelectedId(null)}>
          Reset highlighted employee
        </Button>
      </Variant>
      <Readout>
        highlighted (selectedEmployeeId): {selectedName} | last outcome: {outcome}
      </Readout>
      <EmployeePicker
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setOutcome('dismissed (onOpenChange false)')
        }}
        employees={fixture.employees}
        selectedEmployeeId={selectedId}
        onSelect={(employeeId) => {
          setSelectedId(employeeId)
          setOutcome(`selected ${employeeId} (${selectionLabel({ type: 'employee', id: employeeId })})`)
          setOpen(false)
        }}
        onSkip={() => {
          setOutcome('skipped')
          setOpen(false)
        }}
      />
    </>
  )
}

/** Pinned so the demo matches the spec scenarios (Monday, December 21, 2026; range Nov 23 - Jan 18). */
const PICKER_TODAY = '2026-12-21'

const PICKER_OPENERS: { label: string; initialDate: IsoDate }[] = [
  { label: 'Open on today', initialDate: PICKER_TODAY },
  { label: 'Open on Wed, Dec 23', initialDate: '2026-12-23' },
  { label: 'Open on Feb 10, 2027 (out of range: falls back to today)', initialDate: '2027-02-10' },
]

export function DayPickerDemo() {
  const [open, setOpen] = useState(false)
  const [initialDate, setInitialDate] = useState<IsoDate>(PICKER_TODAY)
  const [outcome, setOutcome] = useState('none')

  return (
    <>
      <Variant label={`today pinned to ${PICKER_TODAY}; Escape, the overlay or the close button call onOpenChange(false)`}>
        {PICKER_OPENERS.map((opener) => (
          <Button
            key={opener.initialDate}
            onClick={() => {
              setInitialDate(opener.initialDate)
              setOpen(true)
            }}
          >
            {opener.label}
          </Button>
        ))}
      </Variant>
      <Readout>
        initialDate: {initialDate} | last outcome: {outcome}
      </Readout>
      <DayPicker
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setOutcome('dismissed (onOpenChange false)')
        }}
        today={PICKER_TODAY}
        initialDate={initialDate}
        onSelect={(date) => {
          setOutcome(`selected ${date}`)
          setOpen(false)
        }}
      />
    </>
  )
}

export function IdentityMenuDemo() {
  const [lastAction, setLastAction] = useState('none')
  return (
    <>
      <Readout>last action: {lastAction}</Readout>
      <Variant label={`set (${MARIA_NAME}): Change and Clear`}>
        <IdentityMenu
          employeeName={MARIA_NAME}
          onChange={() => setLastAction('change (set)')}
          onClear={() => setLastAction('clear (set)')}
        />
      </Variant>
      <Variant label='unset ("Not set"): Change only'>
        <IdentityMenu
          employeeName={null}
          onChange={() => setLastAction('change (unset)')}
          onClear={() => setLastAction('clear (unset)')}
        />
      </Variant>
      {/* Room for the open panel. */}
      <div aria-hidden="true" className="h-24" />
    </>
  )
}

export function AppHeaderDemo() {
  const [weekStart, setWeekStart] = useState(THIS_WEEK)
  const [employeeChosen, setEmployeeChosen] = useState(true)
  const [mode, setMode] = useState<Mode>('mine')
  const [filterLabel, setFilterLabel] = useState<string | null>(null)
  // The open day when "Day open" is checked (the page passes dayNav only on phones with a day open).
  const [openDay, setOpenDay] = useState<IsoDate | null>(null)
  const [lastAction, setLastAction] = useState('none')
  // The header date opens the day picker, as on the page (change phone-start-day-picker).
  const [pickerOpen, setPickerOpen] = useState(false)

  /** Like the page: the displayed week follows the open day. */
  const showDay = (next: IsoDate, action: string) => {
    setOpenDay(next)
    setWeekStart(weekStartOf(next))
    setLastAction(action)
  }

  const stepDay = (delta: number, action: string) => {
    if (openDay === null) return
    showDay(addDays(openDay, delta), action)
  }

  const dayNav =
    openDay === null
      ? null
      : {
          label: formatWeekdayShortMonthDay(openDay),
          onBack: () => {
            setOpenDay(null)
            setLastAction('week view')
          },
          onPrevious: () => stepDay(-1, 'previous day'),
          onNext: () => stepDay(1, 'next day'),
          onPickDay: () => {
            setPickerOpen(true)
            setLastAction('pick day (picker open)')
          },
        }

  return (
    <>
      <div className="flex flex-wrap gap-x-4">
        <DemoToggle
          label="Day open (dayNav)"
          checked={openDay !== null}
          onChange={(checked) => {
            const next = checked ? TODAY : null
            setOpenDay(next)
            if (next !== null) setWeekStart(weekStartOf(next))
          }}
        />
        <DemoToggle label={`Employee chosen (${MARIA_NAME})`} checked={employeeChosen} onChange={setEmployeeChosen} />
        <DemoToggle
          label='Filter active ("Job 2402")'
          checked={filterLabel !== null}
          onChange={(checked) => setFilterLabel(checked ? 'Job 2402' : null)}
        />
      </div>
      <Readout>
        week: {weekStart} | day: {openDay ?? 'none'} | mode: {mode} | filter: {filterLabel ?? 'none'} | last action: {lastAction}
      </Readout>
      <Readout>
        Check the arrangement at 360px and 1280px (DevTools device toolbar): the layout follows the viewport, not
        this box.
      </Readout>
      {/* Bottom padding leaves room for the suggestion list and the identity panel. */}
      <div className="pb-72">
        <div className="rounded-card border border-dashed border-border bg-bg">
          <AppHeader
            rangeLabel={formatWeekRange(weekStart)}
            onPreviousWeek={() => {
              setWeekStart((current) => addWeeks(current, -1))
              setLastAction('previous week')
            }}
            onNextWeek={() => {
              setWeekStart((current) => addWeeks(current, 1))
              setLastAction('next week')
            }}
            onToday={() => {
              setWeekStart(THIS_WEEK)
              setLastAction('today')
            }}
            dayNav={dayNav}
            jobs={fixture.jobs}
            employees={fixture.employees}
            onSearchSelect={(selection) => {
              setFilterLabel(selectionLabel(selection))
              setLastAction(`search ${selection.type} ${selection.id}`)
            }}
            employeeName={employeeChosen ? MARIA_NAME : null}
            onChangeIdentity={() => setLastAction('change identity (the page opens the picker)')}
            onClearIdentity={() => {
              setEmployeeChosen(false)
              setLastAction('clear identity')
            }}
            mode={mode}
            onModeChange={(next) => {
              setMode(next)
              setLastAction(`mode ${next}`)
            }}
            filterLabel={filterLabel}
            onClearFilter={() => {
              setFilterLabel(null)
              setLastAction('clear filter')
            }}
          />
        </div>
      </div>
      <DayPicker
        open={pickerOpen}
        onOpenChange={(next) => {
          setPickerOpen(next)
          if (!next) setLastAction('day picker dismissed')
        }}
        today={TODAY}
        initialDate={openDay}
        onSelect={(date) => {
          setPickerOpen(false)
          showDay(date, `picked ${date}`)
        }}
      />
    </>
  )
}
