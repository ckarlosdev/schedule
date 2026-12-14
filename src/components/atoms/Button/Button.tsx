import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export type ButtonVariant = 'default' | 'ghost'

export interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
}

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  default: 'bg-surface-2',
  ghost: 'bg-transparent',
}

/** Text button (prototype `.btn` / `.btn-ghost`). 44px tall on phones, 40px from 768px. */
export function Button({ variant = 'default', type = 'button', className, ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-border px-3.5 font-semibold md:min-h-10',
        'enabled:hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40',
        VARIANT_CLASS[variant],
        className,
      )}
      {...rest}
    />
  )
}
