import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export type BadgeTone = 'neutral' | 'today' | 'absence' | 'supervisor'

export interface BadgeProps extends ComponentProps<'span'> {
  tone?: BadgeTone
}

const TONE_CLASS: Record<BadgeTone, string> = {
  neutral: 'bg-surface-3 text-muted',
  today: 'bg-today-soft text-today',
  absence: 'bg-absence-soft text-absence',
  supervisor: 'bg-supervisor-soft text-supervisor',
}

/** Small pill label (prototype `.badge`, `.badge-today`, `.badge-abs`, `.badge-sup`). */
export function Badge({ tone = 'neutral', className, ...rest }: BadgeProps) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2 py-[3px] text-[11px] leading-[1.2] font-semibold whitespace-nowrap',
        TONE_CLASS[tone],
        className,
      )}
      {...rest}
    />
  )
}
