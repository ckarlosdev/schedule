import { Button } from '../../atoms/Button'
import { Icon } from '../../atoms/Icon'
import { cx } from '../../atoms/internal/cx'
import { Spinner } from '../../atoms/Spinner'

export interface ErrorStateProps {
  message?: string
  /** Called when the user presses "Retry". */
  onRetry: () => void
  /** A retry is in flight: the button is disabled and shows a spinner. */
  retrying?: boolean
  className?: string
}

/**
 * Load failure with a "Retry" button (schedule-data spec, error state). The prototype has no rule for
 * it, so it mirrors `.empty-state` (dashed, centered) with the absence color as the alert accent.
 * The container is an `alert` so the failure is announced when it appears.
 */
export function ErrorState({
  message = "Couldn't load the schedule.",
  onRetry,
  retrying = false,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cx(
        'flex flex-col items-center gap-2.5 rounded-card border border-dashed border-absence/35 bg-absence-soft px-3 py-6 text-center text-[13px] text-text',
        className,
      )}
    >
      <Icon name="alert" size={20} className="text-absence" />
      <span>{message}</span>
      <Button onClick={onRetry} disabled={retrying}>
        {/* Decorative: the disabled button already tells that a retry is running, and hiding the
            spinner keeps the button's accessible name "Retry" in both states. */}
        {retrying && <Spinner size={16} aria-hidden="true" />}
        Retry
      </Button>
    </div>
  )
}
