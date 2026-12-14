import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export type SkeletonProps = Omit<ComponentProps<'div'>, 'children'>

/**
 * Loading placeholder block, sized through `className` (e.g. `h-16 w-full`). Hidden from assistive
 * tech: pair it with a `Spinner` or other status text that announces the loading state.
 */
export function Skeleton({ className, ...rest }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cx('rounded-lg bg-surface-3 motion-safe:animate-pulse', className)}
      {...rest}
    />
  )
}
