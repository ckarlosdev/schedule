import { SplitPanelLayout } from '../../components/layouts/SplitPanelLayout'
import { JobDetail } from '../../components/organisms/JobDetail'
import { WeekGrid } from '../../components/organisms/WeekGrid'
import type { ScheduleContentProps } from './types'

/**
 * Tablet/desktop schedule, from 768px (design.md Decision 7): the seven-column `WeekGrid`, with the
 * job detail in the side panel of `SplitPanelLayout`. A `day` parameter only highlights and scrolls
 * to its column. Closing the panel (Escape, overlay, Close button or Back) leaves the grid as it was.
 * The crew view (`crewView`, `onCrewViewChange`) is for the phone day view only and is ignored here.
 */
export function GridSchedule({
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
  onSelectEntry,
  onCloseEntry,
}: ScheduleContentProps) {
  return (
    <SplitPanelLayout
      open={openEntry !== undefined}
      onClose={onCloseEntry}
      panel={
        panelEntry && (
          <JobDetail entry={panelEntry} highlightEmployeeId={highlightEmployeeId} highlightIsSelf={highlightIsSelf} />
        )
      }
      panelTitle={panelTitle}
    >
      <WeekGrid
        days={days}
        today={today}
        emptyMessage={emptyMessage}
        hideEmptyWithAbsences={hideEmptyWithAbsences}
        highlightEmployeeId={highlightEmployeeId}
        highlightIsSelf={highlightIsSelf}
        highlightedDate={day}
        selectedEntryId={openEntry?.id ?? null}
        onSelectEntry={onSelectEntry}
      />
    </SplitPanelLayout>
  )
}
