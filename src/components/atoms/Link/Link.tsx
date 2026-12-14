import type { ComponentProps } from 'react'
import { cx } from '../internal/cx'

export interface LinkProps extends Omit<ComponentProps<'a'>, 'href'> {
  href: string
  /** Opens in a new tab with `rel="noopener noreferrer"`. */
  external?: boolean
}

/**
 * Text link (prototype `.link`). Atoms cannot use the router, so internal links are a plain `<a>`;
 * pages that need client-side navigation handle it themselves. At least 44px tall on phones.
 */
export function Link({ href, external = false, className, ...rest }: LinkProps) {
  const externalProps = external ? { target: '_blank', rel: 'noopener noreferrer' } : {}
  return (
    <a
      href={href}
      className={cx(
        'inline-flex min-h-11 items-center gap-1.5 text-accent underline underline-offset-3 md:min-h-0',
        className,
      )}
      {...rest}
      {...externalProps}
    />
  )
}
