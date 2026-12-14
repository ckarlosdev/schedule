import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export type IconButtonVariant = 'default' | 'ghost'
export type IconButtonSize = 'md' | 'sm'

export interface IconButtonProps extends Omit<ComponentProps<'button'>, 'aria-label'> {
  /** Accessible name, rendered as `aria-label`. Required because the button shows only an icon. */
  label: string
  variant?: IconButtonVariant
  size?: IconButtonSize
}

const SIZE_CLASS: Record<IconButtonSize, string> = {
  // Prototype `.icon-btn`: a 44px square on phones, 40px from 768px.
  md: 'size-11 rounded-[10px] border md:size-10',
  // Prototype `.filter-chip .icon-btn`: a 28px circle whose ::before extends the hit area to 44px.
  sm: "relative size-7 rounded-full before:absolute before:-inset-2 before:content-['']",
}

const VARIANT_CLASS: Record<IconButtonSize, Record<IconButtonVariant, string>> = {
  md: {
    default: 'border-border bg-surface-2',
    ghost: 'border-border bg-transparent',
  },
  sm: {
    default: 'bg-surface-2',
    ghost: 'bg-transparent',
  },
}

/** Square (`md`) or small round (`sm`) button holding an icon passed as children. */
export function IconButton({
  label,
  variant = 'default',
  size = 'md',
  type = 'button',
  className,
  ...rest
}: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      className={cx(
        'inline-grid shrink-0 cursor-pointer place-items-center',
        'enabled:hover:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-40',
        SIZE_CLASS[size],
        VARIANT_CLASS[size][variant],
        className,
      )}
      {...rest}
    />
  )
}
