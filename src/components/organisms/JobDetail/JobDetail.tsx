import type { ReactNode } from 'react'
import { cx } from '../../atoms/internal/cx'
import { Text } from '../../atoms/Text'
import { CrewMember } from '../../molecules/CrewMember'
import { EmptyState } from '../../molecules/EmptyState'
import { InfoRow } from '../../molecules/InfoRow'
import { MapLink } from '../../molecules/MapLink'
import { formatFullDate, formatTime } from '../../../lib/dates'
import { jobNumberLabel } from '../../../lib/names'
import type { JobEntry } from '../../../lib/schedule'

export interface JobDetailProps {
  entry: JobEntry
  /** The highlighted employee (the chosen one, or the employee filter's), in the crew. */
  highlightEmployeeId?: number | null
  /**
   * Whether the highlighted employee is the chosen one ("you"), so names get a visually hidden
   * " (you)". False when the highlight comes from an employee filter for someone else. Default true.
   */
  highlightIsSelf?: boolean
  className?: string
}

/** Section heading inside the detail body (prototype `.section-title`). */
function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <Text variant="caption" as="h3" className="mx-0.5 mt-5 mb-2.5">
      {children}
    </Text>
  )
}

/**
 * Full detail of one schedule entry (prototype `.detail-head` + `.detail-body`): number and name,
 * date, start time, maps link, the comment (when not blank) and the crew (supervisors first, as
 * buildWeek sorts it).
 *
 * Content only: the page puts it inside a `Sheet` (phone) or a side `Dialog` (768px+) with
 * `hideTitle`, since the `h2` here is the visible heading. The header leaves room on the right for
 * the container's close button.
 */
export function JobDetail({ entry, highlightEmployeeId = null, highlightIsSelf = true, className }: JobDetailProps) {
  const crewCount = entry.crew.length
  const comment = entry.comment.trim()

  return (
    <div className={cx('flex flex-col', className)}>
      {/* Prototype `.detail-head`. A div: a <header> here would become a second banner landmark. */}
      <div className="border-b border-border px-4 pt-1.5 pr-16 pb-3.5 md:pt-4">
        <span className="font-mono text-[13px] leading-none font-bold text-accent">
          {jobNumberLabel(entry.number)}
        </span>
        <h2
          className={cx(
            'm-0 mt-1 text-[19px] leading-tight font-bold',
            entry.isUnknownJob && 'text-faint italic',
          )}
        >
          {entry.name}
        </h2>
      </div>

      <div className="flex flex-col gap-1.5 p-4">
        {/* Prototype `.info-list`. */}
        <div className="mb-1.5 flex flex-col items-start gap-3">
          <InfoRow icon="calendar" size="lg">
            {formatFullDate(entry.date)}
          </InfoRow>
          <InfoRow icon="clock" size="lg">
            Start {formatTime(entry.startTime)}
          </InfoRow>
          <MapLink address={entry.address} size="lg" className="max-w-full break-words" />
        </div>

        {/* Right after the address, before the crew, on light red so it stands out (Decision 9). */}
        {comment && (
          <>
            <SectionTitle>Comment</SectionTitle>
            <p className="m-0 rounded-lg border-l-[3px] border-accent bg-accent-soft px-3 py-2.5 break-words whitespace-pre-line">
              {comment}
            </p>
          </>
        )}

        <SectionTitle>Crew ({crewCount})</SectionTitle>
        {crewCount === 0 ? (
          <EmptyState message="No crew assigned" />
        ) : (
          <ul aria-label="Crew" className="m-0 flex list-none flex-col gap-1.5 p-0">
            {entry.crew.map((member) => (
              <li key={member.id}>
                <CrewMember
                  variant="detail"
                  name={member.name}
                  title={member.title ?? ''}
                  isSupervisor={member.isSupervisor}
                  highlighted={highlightEmployeeId !== null && member.id === highlightEmployeeId}
                  highlightIsSelf={highlightIsSelf}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
