import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MapLink } from './MapLink'

const ADDRESS = '1200 Main St #4, Smith & Sons, Austin, TX'

describe('MapLink', () => {
  // Scenario: Opening the address in maps (design.md Decision 11).
  it('Opening the address in maps: links to the Google Maps search with the encoded address', () => {
    render(<MapLink address={ADDRESS} />)
    const link = screen.getByRole('link', { name: ADDRESS })
    expect(link).toHaveAttribute(
      'href',
      'https://www.google.com/maps/search/?api=1&query=1200%20Main%20St%20%234%2C%20Smith%20%26%20Sons%2C%20Austin%2C%20TX',
    )
    expect(link).toHaveAttribute(
      'href',
      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ADDRESS)}`,
    )
  })

  it('keeps the whole address in the query parameter', () => {
    render(<MapLink address={ADDRESS} />)
    const url = new URL(screen.getByRole('link', { name: ADDRESS }).getAttribute('href')!)
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/search/')
    expect(url.searchParams.get('api')).toBe('1')
    expect(url.searchParams.get('query')).toBe(ADDRESS)
    expect(url.hash).toBe('')
  })

  it('opens in a new tab with rel="noopener noreferrer"', () => {
    render(<MapLink address={ADDRESS} size="sm" />)
    const link = screen.getByRole('link', { name: ADDRESS })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it.each([
    ['empty', ''],
    ['whitespace-only', '  \t '],
  ])('renders nothing for an %s address', (_, address) => {
    const { container } = render(<MapLink address={address} />)
    expect(container).toBeEmptyDOMElement()
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
