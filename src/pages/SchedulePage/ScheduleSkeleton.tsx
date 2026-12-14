import { Skeleton } from '../../components/atoms/Skeleton'

export interface ScheduleSkeletonProps {
  /** `list`: seven phone day rows (WeekList). `grid`: seven day columns (WeekGrid). */
  variant: 'list' | 'grid'
}

const DAYS = [0, 1, 2, 3, 4, 5, 6]
const LABEL = 'Loading schedule'

/** Placeholder shaped like a `DayRow`: date, a few job chips and the chevron. */
function RowPlaceholder() {
  return (
    <div className="grid min-h-[68px] grid-cols-[56px_1fr_16px] items-center gap-3 rounded-card border border-border bg-surface p-3">
      <div className="flex flex-col items-center gap-1.5">
        <Skeleton className="h-2.5 w-7" />
        <Skeleton className="h-5 w-6" />
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-6 w-12 rounded-full" />
        <Skeleton className="h-6 w-12 rounded-full" />
      </div>
      <Skeleton className="size-3" />
    </div>
  )
}

/** Placeholder shaped like a `DayColumn`: the head and two job cards. */
function ColumnPlaceholder() {
  return (
    <div className="flex min-h-[calc(100dvh-165px)] min-w-0 flex-col rounded-card border border-border bg-surface">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Skeleton className="h-3 w-8" />
        <Skeleton className="h-5 w-6" />
      </div>
      <div className="flex flex-col gap-2 p-2">
        <Skeleton className="h-28 w-full rounded-card" />
        <Skeleton className="h-28 w-full rounded-card" />
      </div>
    </div>
  )
}

/**
 * Loading placeholder of the schedule, shaped like the content it stands in for. The shapes are
 * hidden from assistive tech; a status announces "Loading schedule" instead.
 */
export function ScheduleSkeleton({ variant }: ScheduleSkeletonProps) {
  return (
    <div role="status" aria-label={LABEL} aria-busy="true">
      <span className="sr-only">{LABEL}</span>
      {variant === 'list' ? (
        <div aria-hidden="true" className="flex flex-col gap-2">
          {DAYS.map((day) => (
            <RowPlaceholder key={day} />
          ))}
        </div>
      ) : (
        // Same columns, gap and horizontal scroll as WeekGrid.
        <div
          aria-hidden="true"
          className="grid grid-cols-[repeat(7,minmax(168px,1fr))] gap-2.5 overflow-x-auto px-0.5 pt-0.5 pb-2"
        >
          {DAYS.map((day) => (
            <ColumnPlaceholder key={day} />
          ))}
        </div>
      )}
    </div>
  )
}
