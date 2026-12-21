import { cx } from '../internal/cx'

export interface SwitchProps {
  /** Whether the switch is on. */
  checked: boolean
  /** Called with the new state when the switch is activated (click, tap, Space or Enter). */
  onCheckedChange: (checked: boolean) => void
  /** Visible label, left of the track; it is also the switch's accessible name. */
  label: string
  className?: string
}

/**
 * On/off switch (no prototype rule; change day-view-all-names-and-comments, design.md Decision 1): a
 * `<button role="switch">` with `aria-checked`, its visible label on the left and a CSS-drawn track
 * and thumb on the right. Being a button, Space and Enter toggle it natively, and the global
 * :focus-visible ring shows on keyboard focus.
 *
 * The track is accent red when on, and `surface-3` with a `faint` border when off, so its edge still
 * reads against light backgrounds (non-text contrast). The thumb slides with `motion-safe:` only.
 *
 * The hit area is 44px tall (`min-h-11`), and a matching negative vertical margin keeps the switch
 * from making the line it sits on any taller than its 20px track.
 */
export function Switch({ checked, onCheckedChange, label, className }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onCheckedChange(!checked)}
      className={cx(
        '-my-3 inline-flex min-h-11 shrink-0 cursor-pointer touch-manipulation items-center gap-2 rounded-md text-[13px] text-muted select-none',
        className,
      )}
    >
      <span>{label}</span>
      <span
        aria-hidden="true"
        className={cx(
          'inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-150',
          checked ? 'border-accent bg-accent' : 'border-faint bg-surface-3',
        )}
      >
        <span
          className={cx(
            'size-4 rounded-full bg-surface shadow-[0_1px_2px_var(--color-shadow)] motion-safe:transition-transform motion-safe:duration-150',
            checked ? 'translate-x-4' : 'translate-x-0.5',
          )}
        />
      </span>
    </button>
  )
}
