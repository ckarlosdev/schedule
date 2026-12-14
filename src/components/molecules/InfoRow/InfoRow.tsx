import type { ComponentProps } from 'react'
import { Icon, type IconName } from '../../atoms/Icon'
import { cx } from '../../atoms/internal/cx'

export type InfoRowSize = 'sm' | 'lg'

export interface InfoRowProps extends ComponentProps<'span'> {
  icon: IconName
  /** `sm` (job card): muted 13px text. `lg` (job detail): 14px text color, muted icon. */
  size?: InfoRowSize
}

/** Icon followed by a short piece of text, e.g. a start time (prototype `.info-row`, `.info-row.lg`). */
export function InfoRow({ icon, size = 'sm', className, children, ...rest }: InfoRowProps) {
  const large = size === 'lg'
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5',
        large ? 'text-sm text-text' : 'text-[13px] text-muted',
        className,
      )}
      {...rest}
    >
      <Icon name={icon} className={large ? 'text-muted' : undefined} />
      {children}
    </span>
  )
}
