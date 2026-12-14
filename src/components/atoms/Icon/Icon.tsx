import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'
import { ICON_PATHS, SVG_ATTRS, type IconName } from '../internal/iconPaths'

export type { IconName }

export interface IconProps extends Omit<ComponentProps<'svg'>, 'children'> {
  name: IconName
  /** Width and height in px. */
  size?: number
  /** Accessible name. Without it the icon is decorative and hidden from assistive tech. */
  label?: string
}

/** Stroke icon from the prototype's set. Inherits the text color. */
export function Icon({ name, size = 16, label, className, ...rest }: IconProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true }
  return (
    <svg
      {...SVG_ATTRS}
      width={size}
      height={size}
      focusable="false"
      className={cx('shrink-0', className)}
      {...a11y}
      {...rest}
    >
      {ICON_PATHS[name]}
    </svg>
  )
}
