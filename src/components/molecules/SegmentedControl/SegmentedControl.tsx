import { useRef, type KeyboardEvent } from 'react'
import { cx } from '../../atoms/internal/cx'

export interface SegmentedControlOption<T extends string> {
  value: T
  label: string
}

export interface SegmentedControlProps<T extends string> {
  /** Accessible name of the group (e.g. "Schedule mode"). */
  label: string
  options: SegmentedControlOption<T>[]
  value: T
  onChange: (value: T) => void
  className?: string
}

/** Index of the option a key moves to, or null when the key does not navigate. Wraps around. */
function targetIndex(key: string, current: number, count: number): number | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowDown':
      return (current + 1) % count
    case 'ArrowLeft':
    case 'ArrowUp':
      return (current - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}

/**
 * Single-choice group of buttons (prototype `.seg`), exposed as a `radiogroup` of `radio` buttons
 * with `aria-checked`. Roving tabindex: only the checked option is in the tab order, and the arrow,
 * Home and End keys select and focus another option.
 *
 * The buttons are 38px tall on phones and 34px from 768px, as in the prototype. A `::before` extends
 * each hit area 3px up and down over the container padding, to 44px and 40px.
 */
export function SegmentedControl<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
}: SegmentedControlProps<T>) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const checkedIndex = options.findIndex((option) => option.value === value)
  // With no match, the first option stays reachable with Tab.
  const tabbableIndex = checkedIndex === -1 ? 0 : checkedIndex

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = targetIndex(event.key, index, options.length)
    const option = next === null ? undefined : options[next]
    if (next === null || !option) return
    event.preventDefault()
    onChange(option.value)
    buttons.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cx('flex rounded-xl border border-border bg-surface-2 p-[3px]', className)}
    >
      {options.map((option, index) => {
        const checked = option.value === value
        return (
          <button
            key={option.value}
            ref={(element) => {
              buttons.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={index === tabbableIndex ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className={cx(
              "relative min-h-[38px] flex-1 cursor-pointer rounded-[9px] px-3.5 font-semibold whitespace-nowrap before:absolute before:inset-x-0 before:-inset-y-[3px] before:content-[''] md:min-h-[34px]",
              checked
                ? 'bg-surface text-text shadow-[0_1px_2px_var(--color-shadow)]'
                : 'bg-transparent text-muted hover:text-text',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
