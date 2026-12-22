import { useRef } from 'react'
import type { Employee, Job } from '../../../api/types'
import hmbLogo from '../../../assets/hmbLogo.png'
import { cx } from '../../atoms/internal/cx'
import { DayNavigator } from '../../molecules/DayNavigator'
import { FilterChip } from '../../molecules/FilterChip'
import { SegmentedControl, type SegmentedControlOption } from '../../molecules/SegmentedControl'
import { WeekNavigator } from '../../molecules/WeekNavigator'
import type { Mode } from '../../../lib/schedule'
import { IdentityMenu } from '../IdentityMenu'
import { ScheduleSearch, type SearchSelection } from '../ScheduleSearch'

/** The day navigator's label and actions (see `AppHeaderProps.dayNav`). */
export interface AppHeaderDayNav {
  /** The open day, already formatted (e.g. "Mon, Dec 21"). */
  label: string
  /** "Week view": back to the week overview. */
  onBack: () => void
  onPrevious: () => void
  onNext: () => void
  /** The day label was activated: the page opens the day picker. */
  onPickDay: () => void
}

export interface AppHeaderProps {
  /** The displayed week, already formatted (e.g. "Dec 6 – 12, 2026"). */
  rangeLabel: string
  onPreviousWeek: () => void
  onNextWeek: () => void
  onToday: () => void
  /**
   * When set, the navigation row shows the day navigator ("Week view", previous / next day and
   * this label, which opens the day picker) in place of the week navigator. The page sets it only on phones with a day open.
   */
  dayNav?: AppHeaderDayNav | null
  /** Catalogs for the search suggestions. */
  jobs: readonly Job[]
  employees: readonly Employee[]
  onSearchSelect: (selection: SearchSelection) => void
  /** The chosen employee's full name, or null. The mode switch is shown only when it is set. */
  employeeName: string | null
  onChangeIdentity: () => void
  onClearIdentity: () => void
  mode: Mode
  onModeChange: (mode: Mode) => void
  /** The active search filter's label (e.g. "Job 2402"), or null when no filter is active. */
  filterLabel: string | null
  onClearFilter: () => void
  className?: string
}

const MODE_OPTIONS: SegmentedControlOption<Mode>[] = [
  { value: 'mine', label: 'My week' },
  { value: 'everyone', label: 'Everyone' },
]

/*
 * Grid areas (prototype `.app-header`). Rows for the mode switch and the filter exist only when
 * those parts are shown, so a missing part leaves no empty row and no extra gap. The class strings
 * are written out in full so Tailwind can find them.
 */
const PHONE_AREAS = {
  segFilter:
    "[grid-template-areas:'brand_identity'_'nav_nav'_'search_search'_'seg_seg'_'filter_filter']",
  seg: "[grid-template-areas:'brand_identity'_'nav_nav'_'search_search'_'seg_seg']",
  filter: "[grid-template-areas:'brand_identity'_'nav_nav'_'search_search'_'filter_filter']",
  none: "[grid-template-areas:'brand_identity'_'nav_nav'_'search_search']",
} as const

/*
 * From 768px to 1279px the prototype's single row (about 1020px with the mode switch) does not fit,
 * so the search and the mode switch move to a second row. The single row starts at 1280px.
 */
const MEDIUM_AREAS = {
  segFilter:
    "md:[grid-template-areas:'brand_nav_identity'_'search_search_seg'_'filter_filter_filter']",
  seg: "md:[grid-template-areas:'brand_nav_identity'_'search_search_seg']",
  filter: "md:[grid-template-areas:'brand_nav_identity'_'search_search_search'_'filter_filter_filter']",
  none: "md:[grid-template-areas:'brand_nav_identity'_'search_search_search']",
} as const

const WIDE_AREAS = {
  filter:
    "xl:[grid-template-areas:'brand_nav_search_seg_identity'_'filter_filter_filter_filter_filter']",
  none: "xl:[grid-template-areas:'brand_nav_search_seg_identity']",
} as const

/** The area set's key for the parts that are shown. */
function areasKey(hasSeg: boolean, hasFilter: boolean): keyof typeof PHONE_AREAS {
  if (hasSeg && hasFilter) return 'segFilter'
  if (hasSeg) return 'seg'
  if (hasFilter) return 'filter'
  return 'none'
}

/**
 * The app's top bar (prototype `.app-header` layout): the HM Brandt Demolition logo as the brand, the
 * identity pill, week navigation (or the day navigator, when `dayNav` is set), search, the
 * "My week" / "Everyone" switch (only with a chosen employee) and the active filter chip (only when
 * a filter is active). One column pair on phones; two rows (plus the filter row) from 768px; one
 * row (plus the filter row) from 1280px. The day navigator takes the week navigator's grid area,
 * so no other part moves (change quieter-start-and-day-nav, design.md Decision 3).
 *
 * It owns the translucent, blurred background and the bottom border; the AppShell layout makes it
 * sticky. The logo is imported from `src/assets/`: any component level may import static files
 * (change brand-light-theme-published-days, design.md Decision 7).
 */
export function AppHeader({
  rangeLabel,
  onPreviousWeek,
  onNextWeek,
  onToday,
  dayNav = null,
  jobs,
  employees,
  onSearchSelect,
  employeeName,
  onChangeIdentity,
  onClearIdentity,
  mode,
  onModeChange,
  filterLabel,
  onClearFilter,
  className,
}: AppHeaderProps) {
  const hasSeg = employeeName !== null
  const hasFilter = filterLabel !== null
  const headerRef = useRef<HTMLElement>(null)

  // "Clear filter" removes itself, which would drop keyboard focus to the page body: move it to
  // the search field, where a new filter starts.
  function handleClearFilter() {
    onClearFilter()
    headerRef.current?.querySelector<HTMLInputElement>('[role="combobox"]')?.focus()
  }

  return (
    <header
      ref={headerRef}
      className={cx(
        'grid grid-cols-[1fr_auto] gap-2.5 px-3 py-2.5',
        PHONE_AREAS[areasKey(hasSeg, hasFilter)],
        'md:grid-cols-[auto_1fr_auto] md:items-center md:gap-x-4 md:px-5 md:py-3',
        MEDIUM_AREAS[areasKey(hasSeg, hasFilter)],
        'xl:grid-cols-[auto_auto_minmax(200px,1fr)_auto_auto]',
        hasFilter ? WIDE_AREAS.filter : WIDE_AREAS.none,
        'border-b border-border bg-surface/85 backdrop-blur-[12px]',
        className,
      )}
    >
      {/*
       * Prototype `.brand`. The company logo is the page's level-one heading; with the visually
       * hidden " Schedule" its accessible name is "HM Brandt Demolition Schedule". The intrinsic
       * width and height reserve the space while the image loads; `w-auto` keeps the aspect ratio.
       */}
      <h1 className="m-0 flex items-center [grid-area:brand]">
        <img
          src={hmbLogo}
          alt="HM Brandt Demolition"
          width={767}
          height={251}
          className="block h-8 w-auto max-w-none shrink-0 md:h-9"
        />
        {/* The separating space is its own text node: a leading space inside the span is
            trimmed by some accessible-name implementations, gluing "Demolition" and "Schedule". */}
        {' '}
        <span className="sr-only">Schedule</span>
      </h1>

      <IdentityMenu
        employeeName={employeeName}
        onChange={onChangeIdentity}
        onClear={onClearIdentity}
        className="min-w-0 justify-self-end [grid-area:identity]"
      />

      {dayNav ? (
        <DayNavigator
          dayLabel={dayNav.label}
          onBack={dayNav.onBack}
          onPrevious={dayNav.onPrevious}
          onNext={dayNav.onNext}
          onPickDay={dayNav.onPickDay}
          // min-w-0 lets the grid item shrink below its content, so the day label truncates.
          className="min-w-0 [grid-area:nav]"
        />
      ) : (
        <WeekNavigator
          rangeLabel={rangeLabel}
          onPrevious={onPreviousWeek}
          onNext={onNextWeek}
          onToday={onToday}
          // Prototype `.app-header .week-nav .range{min-width:170px}` from 768px.
          className="[grid-area:nav] md:[&>span]:min-w-[170px]"
        />
      )}

      <ScheduleSearch
        jobs={jobs}
        employees={employees}
        onSelect={onSearchSelect}
        className="[grid-area:search]"
      />

      {hasSeg && (
        <SegmentedControl
          label="Schedule mode"
          options={MODE_OPTIONS}
          value={mode}
          onChange={onModeChange}
          className="[grid-area:seg]"
        />
      )}

      {hasFilter && (
        // Prototype `.filters`.
        <div className="flex flex-wrap gap-2 [grid-area:filter]">
          <FilterChip label={filterLabel} onClear={handleClearFilter} />
        </div>
      )}
    </header>
  )
}
