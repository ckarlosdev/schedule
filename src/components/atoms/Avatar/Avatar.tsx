import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'
import { ICON_PATHS, SVG_ATTRS } from '../internal/iconPaths'

export interface AvatarProps extends Omit<ComponentProps<'span'>, 'children'> {
  /** Person's name; the avatar shows its initials. Without it the avatar shows a user icon. */
  name?: string
  /** The chosen employee's style (prototype `.avatar.is-me`). */
  highlighted?: boolean
}

/** Up to two uppercase initials: the first letters of the first and last words of the name. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] ?? ''
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? '') : ''
  return (first + last).toUpperCase()
}

/**
 * Round initials badge (prototype `.avatar`). It is decorative and hidden from assistive tech,
 * because the person's name is always shown as text next to it.
 */
export function Avatar({ name, highlighted = false, className, ...rest }: AvatarProps) {
  const initials = name ? initialsOf(name) : ''
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-grid size-[30px] shrink-0 place-items-center rounded-full text-[11px] leading-none font-bold',
        highlighted ? 'bg-me-highlight-soft text-me-highlight' : 'bg-surface-3 text-muted',
        className,
      )}
      {...rest}
    >
      {initials || (
        <svg {...SVG_ATTRS} width={16} height={16} focusable="false">
          {ICON_PATHS.user}
        </svg>
      )}
    </span>
  )
}
