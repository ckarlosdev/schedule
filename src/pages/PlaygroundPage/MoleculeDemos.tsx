import { useState } from 'react'
import { AbsenceItem } from '../../components/molecules/AbsenceItem'
import { CommentIndicator } from '../../components/molecules/CommentIndicator'
import { CrewMember } from '../../components/molecules/CrewMember'
import { CrewSummary } from '../../components/molecules/CrewSummary'
import { DateLabel } from '../../components/molecules/DateLabel'
import { DayNavigator } from '../../components/molecules/DayNavigator'
import { DayTile } from '../../components/molecules/DayTile'
import { EmptyState } from '../../components/molecules/EmptyState'
import { ErrorState } from '../../components/molecules/ErrorState'
import { FilterChip } from '../../components/molecules/FilterChip'
import { InfoRow } from '../../components/molecules/InfoRow'
import { MapLink } from '../../components/molecules/MapLink'
import { SearchField } from '../../components/molecules/SearchField'
import { SegmentedControl } from '../../components/molecules/SegmentedControl'
import { WeekNavigator } from '../../components/molecules/WeekNavigator'
import {
  addDays,
  formatDayOfMonth,
  formatMonthShort,
  formatWeekdayMonthDay,
  formatWeekdayShortMonthDay,
  relativeDayLabel,
} from '../../lib/dates'
import { Readout, Variant } from './DemoParts'

const CREW_NAMES = ['Ana R.', 'Ben T.', 'Carla M.', 'Diego S.', 'Eva L.', 'Frank O.', 'Gina P.']

/** Literal week labels for the WeekNavigator demo; real labels come from lib/dates in group 7. */
const WEEK_LABELS = ['Nov 29 – Dec 5, 2026', 'Dec 6 – 12, 2026', 'Dec 13 – 19, 2026', 'Dec 20 – 26, 2026']
const THIS_WEEK = 1

export function DateLabelDemo() {
  return (
    <>
      <Variant label="layout=stacked">
        <DateLabel weekday="Sun" day={6} />
        <DateLabel weekday="Mon" day={7} isToday />
      </Variant>
      <Variant label="layout=row">
        <DateLabel weekday="Sat" day={12} layout="row" />
        <DateLabel weekday="Mon" day={7} layout="row" isToday />
      </Variant>
    </>
  )
}

export function InfoRowDemo() {
  return (
    <>
      <Variant label="size=sm (job card)">
        <InfoRow icon="clock">7:00 AM</InfoRow>
        <InfoRow icon="users">4 people</InfoRow>
      </Variant>
      <Variant label="size=lg (job detail)">
        <InfoRow icon="calendar" size="lg">
          Monday, December 7, 2026
        </InfoRow>
        <InfoRow icon="clock" size="lg">
          Start 7:00 AM
        </InfoRow>
      </Variant>
    </>
  )
}

export function EmptyStateDemo() {
  return (
    <>
      <Variant label="block">
        <div className="grid w-full gap-3 sm:grid-cols-2">
          <EmptyState message="No jobs" />
          <EmptyState message="Not scheduled" />
        </div>
      </Variant>
      <Variant label="inline">
        <EmptyState message="No jobs" inline />
        <EmptyState message="Not scheduled" inline />
      </Variant>
    </>
  )
}

export function ErrorStateDemo() {
  const [retries, setRetries] = useState(0)
  return (
    <>
      <Variant label="default">
        <div className="flex w-full flex-col gap-2">
          <ErrorState onRetry={() => setRetries((count) => count + 1)} />
          <Readout>retries: {retries}</Readout>
        </div>
      </Variant>
      <Variant label="retrying, custom message">
        <div className="w-full">
          <ErrorState message="Couldn't load the employees." onRetry={() => {}} retrying />
        </div>
      </Variant>
    </>
  )
}

export function WeekNavigatorDemo() {
  const [week, setWeek] = useState(THIS_WEEK)
  const [lastAction, setLastAction] = useState('none')
  const step = (delta: number, action: string) => {
    setWeek((current) => Math.min(WEEK_LABELS.length - 1, Math.max(0, current + delta)))
    setLastAction(action)
  }
  return (
    <>
      <Variant label="interactive (fake labels, clamped to 4 weeks)">
        <div className="flex w-full max-w-md flex-col gap-2">
          <WeekNavigator
            rangeLabel={WEEK_LABELS[week] ?? ''}
            onPrevious={() => step(-1, 'previous')}
            onNext={() => step(1, 'next')}
            onToday={() => {
              setWeek(THIS_WEEK)
              setLastAction('today')
            }}
          />
          <Readout>last action: {lastAction}</Readout>
        </div>
      </Variant>
    </>
  )
}

/** A fixed start for the DayNavigator demo, so its label is predictable ("Mon, Dec 21"). */
const DEMO_DAY = '2026-12-21'

export function DayNavigatorDemo() {
  const [date, setDate] = useState(DEMO_DAY)
  const [lastAction, setLastAction] = useState('none')
  const step = (delta: number, action: string) => {
    setDate((current) => addDays(current, delta))
    setLastAction(action)
  }
  const back = () => setLastAction('week view')
  const pickDay = (action: string) => () => setLastAction(action)
  return (
    <>
      <Readout>date: {date} | last action: {lastAction}</Readout>
      <Variant label="short label (formatWeekdayShortMonthDay), interactive; the date button calls onPickDay">
        <div className="w-full max-w-md">
          <DayNavigator
            dayLabel={formatWeekdayShortMonthDay(date)}
            onBack={back}
            onPrevious={() => step(-1, 'previous day')}
            onNext={() => step(1, 'next day')}
            onPickDay={pickDay('pick day')}
          />
        </div>
      </Variant>
      <Variant label="short label in 296px (the header row's width at a 320px viewport)">
        <div className="w-[296px] shrink-0 outline-1 outline-border outline-dashed">
          <DayNavigator
            dayLabel={formatWeekdayShortMonthDay(date)}
            onBack={back}
            onPrevious={() => step(-1, 'previous day')}
            onNext={() => step(1, 'next day')}
            onPickDay={pickDay('pick day (296px)')}
          />
        </div>
      </Variant>
      <Variant label="long label in 296px: truncates with an ellipsis, never wraps">
        <div className="w-[296px] shrink-0 outline-1 outline-border outline-dashed">
          <DayNavigator
            dayLabel="Wednesday, September 30, 2026"
            onBack={back}
            onPrevious={() => setLastAction('previous day (long label)')}
            onNext={() => setLastAction('next day (long label)')}
            onPickDay={pickDay('pick day (long label)')}
          />
        </div>
      </Variant>
    </>
  )
}

/** Yesterday, Today, Tomorrow and a plain weekday around the pinned demo day. */
const DAY_TILE_DATES = [-1, 0, 1, 2].map((offset) => addDays(DEMO_DAY, offset))

/**
 * Tile widths in the DayPicker track: one third of the track minus two 12px gaps. The track is the
 * modal (92vw) minus 18px padding on each side: 258px at a 320px viewport, 309px at 375px.
 */
const DAY_TILE_WIDTHS = [
  { viewport: 320, className: 'w-[78px]' },
  { viewport: 375, className: 'w-[95px]' },
]

export function DayTileDemo() {
  const [lastTapped, setLastTapped] = useState('none')
  return (
    <>
      <Readout>today: {DEMO_DAY} | last tapped: {lastTapped}</Readout>
      {DAY_TILE_WIDTHS.map(({ viewport, className }) => (
        <Variant key={viewport} label={`tile width in the picker at a ${viewport}px viewport`}>
          {DAY_TILE_DATES.map((date) => {
            const label = relativeDayLabel(date, DEMO_DAY)
            const accessibleName = `${label}, ${formatWeekdayMonthDay(date)}`
            return (
              <div key={date} className={className}>
                <DayTile
                  label={label}
                  month={formatMonthShort(date)}
                  day={formatDayOfMonth(date)}
                  accessibleName={accessibleName}
                  isToday={date === DEMO_DAY}
                  onSelect={() => setLastTapped(`${date} (${accessibleName}, ${viewport}px)`)}
                />
              </div>
            )
          })}
        </Variant>
      ))}
    </>
  )
}

type Mode = 'mine' | 'everyone'

const MODE_OPTIONS: { value: Mode; label: string }[] = [
  { value: 'mine', label: 'My week' },
  { value: 'everyone', label: 'Everyone' },
]

export function SegmentedControlDemo() {
  const [mode, setMode] = useState<Mode>('mine')
  return (
    <Variant label="Tab in, then use the arrow keys, Home and End">
      <div className="flex w-full max-w-sm flex-col gap-2">
        <SegmentedControl label="Schedule mode" options={MODE_OPTIONS} value={mode} onChange={setMode} />
        <Readout>value: {mode}</Readout>
      </div>
    </Variant>
  )
}

export function SearchFieldDemo() {
  const [query, setQuery] = useState('')
  return (
    <Variant label="default input">
      <div className="flex w-full max-w-md flex-col gap-2">
        <SearchField
          label="Search job or employee"
          placeholder="Search job or employee"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <Readout>value: {JSON.stringify(query)}</Readout>
      </div>
    </Variant>
  )
}

export function FilterChipDemo() {
  const [cleared, setCleared] = useState(0)
  return (
    <>
      <Variant label="job / employee">
        <FilterChip label="Job 2402" onClear={() => setCleared((count) => count + 1)} />
        <FilterChip label="Maria Fernanda Gonzalez" onClear={() => setCleared((count) => count + 1)} />
      </Variant>
      <Readout>cleared: {cleared}</Readout>
    </>
  )
}

export function CrewMemberDemo() {
  return (
    <>
      <Variant label="variant=detail (JobDetail)">
        <div className="flex w-full max-w-md flex-col gap-1.5">
          <CrewMember name="Ana Rodriguez" title="Supervisor" isSupervisor />
          <CrewMember name="Ben Torres" title="Carpenter" isSupervisor={false} />
          <CrewMember name="Carla Mendez" title="Laborer" isSupervisor={false} highlighted />
          <CrewMember name="Diego Silva" title="" isSupervisor={false} />
        </div>
      </Variant>
      <Variant label="variant=compact (full JobCard crew list)">
        <ul className="m-0 flex w-full max-w-60 list-none flex-col gap-[3px] rounded-xl bg-surface-2 p-3">
          <li>
            <CrewMember variant="compact" name="Ana Rodriguez" title="Supervisor" isSupervisor />
          </li>
          <li>
            <CrewMember variant="compact" name="Ben Torres" title="Carpenter" isSupervisor={false} />
          </li>
          <li>
            <CrewMember
              variant="compact"
              name="Carla Mendez"
              title="Laborer"
              isSupervisor={false}
              highlighted
            />
          </li>
        </ul>
      </Variant>
      <Variant label="variant=row (expanded JobCard crew list, 313px: the card's inner width at 375px): supervisor, normal, empty title (—), highlighted (you), very long name and title (both end in …)">
        {/* The dashed outline marks the 313px content width; it is not part of the component. */}
        <ul className="m-0 flex w-full max-w-[313px] list-none flex-col gap-1 p-0 outline-1 outline-offset-4 outline-border outline-dashed">
          <li>
            <CrewMember variant="row" name="Ana Rodriguez" title="Supervisor" isSupervisor />
          </li>
          <li>
            <CrewMember variant="row" name="Ben Torres" title="Carpenter" isSupervisor={false} />
          </li>
          <li>
            <CrewMember variant="row" name="Diego Silva" title="   " isSupervisor={false} />
          </li>
          <li>
            <CrewMember variant="row" name="Carla Mendez" title="Laborer" isSupervisor={false} highlighted />
          </li>
          <li>
            <CrewMember
              variant="row"
              name="Maximiliano Bartholomew Fitzgerald-Montgomery"
              title="Senior Finish Carpentry and Cabinet Installation Lead"
              isSupervisor={false}
            />
          </li>
          <li>
            <CrewMember
              variant="row"
              name="Alexandria Konstantinopoulou-Vanderberg"
              title="Short"
              isSupervisor
            />
          </li>
        </ul>
      </Variant>
    </>
  )
}

export function CrewSummaryDemo() {
  return (
    <>
      <Variant label="0 names">
        <CrewSummary names={[]} />
      </Variant>
      <Variant label="2 names">
        <CrewSummary names={CREW_NAMES.slice(0, 2)} />
      </Variant>
      <Variant label="3 names (max, no +N)">
        <CrewSummary names={CREW_NAMES.slice(0, 3)} />
      </Variant>
      <Variant label="7 names (+4)">
        <CrewSummary names={CREW_NAMES} />
      </Variant>
      <Variant label="highlightedIndex=0, 7 names (+4): how the compact JobCard shows you">
        <CrewSummary names={CREW_NAMES} highlightedIndex={0} />
      </Variant>
      <Variant label="highlightedIndex=1, 2 names (middle-of-list highlight)">
        <CrewSummary names={CREW_NAMES.slice(0, 2)} highlightedIndex={1} />
      </Variant>
      <Variant label="highlightedIndex=5, 7 names (inside +N: no visible highlight)">
        <CrewSummary names={CREW_NAMES} highlightedIndex={5} />
      </Variant>
    </>
  )
}

export function AbsenceItemDemo() {
  return (
    <>
      <Variant label="default">
        <div className="flex w-full max-w-md flex-col gap-2">
          <AbsenceItem name="Ben Torres" type="Vacation" comment="Back on Monday" />
          <AbsenceItem name="Diego Silva" type="Sick" comment="   " />
          <AbsenceItem name="Carla Mendez" type="Personal" comment="Doctor appointment" highlighted />
        </div>
      </Variant>
      <Variant label="compact (grid day column)">
        <div className="flex w-full max-w-48 flex-col gap-2">
          <AbsenceItem name="Ben Torres" type="Vacation" comment="Back on Monday" compact />
          <AbsenceItem name="Carla Mendez" type="Personal" comment={null} highlighted compact />
        </div>
      </Variant>
    </>
  )
}

const MAP_ADDRESS = '123 Main St #4 & Oak Ave, Springfield'

export function MapLinkDemo() {
  return (
    <>
      <Variant label="size=lg">
        <MapLink address={MAP_ADDRESS} />
      </Variant>
      <Variant label="size=sm">
        <MapLink address={MAP_ADDRESS} size="sm" />
      </Variant>
      <Variant label='address="   " (renders nothing)'>
        <MapLink address="   " />
        <Readout>(nothing above this line)</Readout>
      </Variant>
    </>
  )
}

const LONG_COMMENT = Array.from(
  { length: 10 },
  (_, index) => `Step ${index + 1}: check the punch list with the supervisor before leaving the site.`,
).join('\n')

export function CommentIndicatorDemo() {
  return (
    <>
      <Variant label='comment="   " (renders nothing)'>
        <CommentIndicator comment="   " />
        <Readout>(nothing before this text)</Readout>
      </Variant>
      <Variant label="short">
        <CommentIndicator comment="Demo the kitchen cabinets. Dumpster arrives at 10 AM." />
      </Variant>
      <Variant label="multi-line (line breaks kept)">
        <CommentIndicator comment={'Gate code 4821.\nPark on the street.\nCall Ana when you arrive.'} />
      </Variant>
      <Variant label="long (scrolls inside the popover); at the right edge">
        <div className="flex w-full justify-end">
          <CommentIndicator comment={LONG_COMMENT} />
        </div>
      </Variant>
    </>
  )
}
