import type { ComponentProps } from 'react'
import { Icon } from '../Icon'
import { cx } from '../internal/cx'

export interface ChipProps extends ComponentProps<'span'> {
  /** The chosen employee's style (prototype `.chip.is-me`). */
  highlighted?: boolean
}

/**
 * Non-interactive mono-font tag, e.g. a job number (prototype `.chip`). The highlighted style adds a
 * decorative person icon, so the highlight is not shown by color alone (WCAG 1.4.1); the owner
 * states its meaning to assistive tech.
 */
export function Chip({ highlighted = false, className, children, ...rest }: ChipProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-lg border px-2 py-1.5 font-mono text-xs leading-none font-semibold',
        highlighted
          ? 'gap-1 border-me-highlight/45 bg-me-highlight-soft text-me-highlight'
          : 'border-border bg-surface-3',
        className,
      )}
      {...rest}
    >
      {highlighted && <Icon name="user" size={11} className="-ml-0.5" />}
      {children}
    </span>
  )
}
