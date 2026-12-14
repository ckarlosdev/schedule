import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export type DividerOrientation = 'horizontal' | 'vertical'

export interface DividerProps extends Omit<ComponentProps<'div'>, 'children'> {
  orientation?: DividerOrientation
}

/** 1px separator line in the border color. A vertical divider stretches to its flex row's height. */
export function Divider({ orientation = 'horizontal', className, ...rest }: DividerProps) {
  return (
    <div
      role="separator"
      aria-orientation={orientation}
      className={cx(
        'shrink-0 bg-border',
        orientation === 'horizontal' ? 'h-px w-full' : 'w-px self-stretch',
        className,
      )}
      {...rest}
    />
  )
}
