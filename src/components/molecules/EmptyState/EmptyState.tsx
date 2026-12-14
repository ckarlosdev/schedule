import { Icon, type IconName } from '../../atoms/Icon'
import { cx } from '../../atoms/internal/cx'

export interface EmptyStateProps {
  /** The text to show, e.g. "No jobs" or "Not scheduled". */
  message: string
  /** Icon above the message in the block variant. Ignored when `inline`. */
  icon?: IconName
  /** Plain faint text with no icon or border, for use inside a row. */
  inline?: boolean
  className?: string
}

/**
 * Placeholder for an empty list. The block variant is prototype `.empty-state` (dashed border,
 * centered icon and message); `inline` is prototype `.empty-inline`.
 */
export function EmptyState({ message, icon = 'inbox', inline = false, className }: EmptyStateProps) {
  if (inline) {
    return <span className={cx('text-[13px] text-faint', className)}>{message}</span>
  }
  return (
    <div
      className={cx(
        'flex flex-col items-center gap-1.5 rounded-card border border-dashed border-border px-3 py-6 text-center text-[13px] text-faint',
        className,
      )}
    >
      <Icon name={icon} />
      <span>{message}</span>
    </div>
  )
}
