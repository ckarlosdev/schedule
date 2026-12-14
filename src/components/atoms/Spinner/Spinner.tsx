import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export interface SpinnerProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** Text announced to assistive tech (visually hidden). */
  label?: string
  /** Width and height in px. */
  size?: number
}

/**
 * Spinning loading indicator with a `status` role. The `status` role does not take its name from
 * its content, so `aria-label` names it; the visually hidden text is what the live region announces.
 */
export function Spinner({ label = 'Loading', size = 20, className, ...rest }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cx('inline-flex items-center text-muted', className)}
      {...rest}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        aria-hidden="true"
        focusable="false"
        className="shrink-0 motion-safe:animate-spin"
      >
        <circle cx="12" cy="12" r="9" opacity={0.25} />
        <path d="M21 12a9 9 0 0 0-9-9" />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  )
}
