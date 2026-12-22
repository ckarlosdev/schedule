import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { cx } from '../../atoms/internal/cx'
import { Popover } from '../../atoms/Popover'

export interface CommentIndicatorProps {
  /** The schedule comment. Nothing is rendered when it is empty or only whitespace. */
  comment: string
  /** Extra classes for the button. */
  className?: string
}

/**
 * Red comment button with a pulsing halo that opens a popover with the full comment, line breaks
 * kept (design.md Decision 7).
 *
 * The halo pulses only with `motion-safe:`; when the device asks for reduced motion it is not drawn
 * at all, so the icon is plain red and still.
 */
export function CommentIndicator({ comment, className }: CommentIndicatorProps) {
  const text = comment.trim()
  if (!text) return null
  return (
    <Popover
      label="Comment"
      trigger={
        <IconButton label="Show comment" size="sm" variant="ghost" className={cx('text-accent', className)}>
          <span
            aria-hidden="true"
            className={cx(
              'pointer-events-none absolute inset-0 rounded-full bg-accent/30',
              'motion-safe:animate-comment-pulse motion-reduce:hidden',
            )}
          />
          <Icon name="comment" className="relative" />
        </IconButton>
      }
    >
      <p className="m-0 break-words whitespace-pre-line">{text}</p>
    </Popover>
  )
}
