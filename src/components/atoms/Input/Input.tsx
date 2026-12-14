import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export interface InputProps extends ComponentProps<'input'> {
  /**
   * Transparent, borderless and outline-free (prototype `.input`), for embedding in a container
   * that draws the field and its `focus-within` state, such as the SearchField molecule.
   */
  bare?: boolean
}

/** Text input. Boxed by default, with its own border and an accent focus ring. */
export function Input({ bare = false, className, ...rest }: InputProps) {
  return (
    <input
      className={cx(
        'min-w-0 font-[inherit] text-text placeholder:text-faint disabled:cursor-not-allowed disabled:opacity-50',
        bare
          ? 'flex-1 border-0 bg-transparent outline-none focus-visible:outline-none'
          : 'min-h-11 w-full rounded-xl border border-border bg-surface px-3 focus:border-accent md:min-h-10',
        className,
      )}
      {...rest}
    />
  )
}
