import type { HTMLAttributes } from 'react'
import { cx } from '../internal/cx'

export type SurfaceLevel = 1 | 2 | 3
export type SurfaceElement = 'div' | 'section' | 'article' | 'aside' | 'header' | 'li' | 'ul'

export interface SurfaceProps extends HTMLAttributes<HTMLElement> {
  /** Background elevation: 1 = surface, 2 = surface-2, 3 = surface-3. */
  level?: SurfaceLevel
  /** Solid 1px border in the border color. */
  bordered?: boolean
  /** Dashed 1px border (prototype `.empty-state`). Takes precedence over `bordered`. */
  dashed?: boolean
  as?: SurfaceElement
}

const LEVEL_CLASS: Record<SurfaceLevel, string> = {
  1: 'bg-surface',
  2: 'bg-surface-2',
  3: 'bg-surface-3',
}

/** Rounded background panel; the base of cards, columns and empty states. */
export function Surface({
  level = 1,
  bordered = false,
  dashed = false,
  as: Element = 'div',
  className,
  ...rest
}: SurfaceProps) {
  return (
    <Element
      className={cx(
        'rounded-card',
        LEVEL_CLASS[level],
        dashed ? 'border border-dashed border-border' : bordered && 'border border-border',
        className,
      )}
      {...rest}
    />
  )
}
