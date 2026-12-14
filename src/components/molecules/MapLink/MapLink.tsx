import { Icon } from '../../atoms/Icon'
import { cx } from '../../atoms/internal/cx'
import { Link } from '../../atoms/Link'

export type MapLinkSize = 'sm' | 'lg'

export interface MapLinkProps {
  /** Job address. Nothing is rendered when it is empty or only whitespace. */
  address: string
  /** Same sizes as InfoRow (which a molecule may not import): `lg` for the job detail. */
  size?: MapLinkSize
  className?: string
}

/** Google Maps search URL for an address (design.md Decision 11). */
function mapsSearchUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`
}

/**
 * Pin icon and the address as an external link to Google Maps (prototype `.info-row.lg.map-link`).
 */
export function MapLink({ address, size = 'lg', className }: MapLinkProps) {
  if (!address.trim()) return null
  const large = size === 'lg'
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5',
        large ? 'text-sm text-text' : 'text-[13px] text-muted',
        className,
      )}
    >
      <Icon name="pin" className={large ? 'text-muted' : undefined} />
      <Link external href={mapsSearchUrl(address)}>
        {address}
      </Link>
    </span>
  )
}
