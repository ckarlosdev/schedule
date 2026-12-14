import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { MouseEvent } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Link } from './Link'

describe('Link', () => {
  it('renders a link named by its content with the given href', () => {
    render(<Link href="/schedule">Schedule</Link>)
    expect(screen.getByRole('link', { name: 'Schedule' })).toHaveAttribute('href', '/schedule')
  })

  it('internal links have neither target nor rel', () => {
    render(<Link href="/schedule">Schedule</Link>)
    const link = screen.getByRole('link', { name: 'Schedule' })
    expect(link).not.toHaveAttribute('target')
    expect(link).not.toHaveAttribute('rel')
  })

  it('external links open in a new tab with rel="noopener noreferrer"', () => {
    render(
      <Link href="https://www.google.com/maps/search/?api=1&query=1%20Main%20St" external>
        Open in Maps
      </Link>,
    )
    const link = screen.getByRole('link', { name: 'Open in Maps' })
    expect(link).toHaveAttribute('href', 'https://www.google.com/maps/search/?api=1&query=1%20Main%20St')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('caller-supplied target/rel cannot weaken an external link', () => {
    render(
      <Link href="https://example.com" external target="_self" rel="opener">
        Example
      </Link>,
    )
    const link = screen.getByRole('link', { name: 'Example' })
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('does not forward `external` to the DOM', () => {
    render(
      <Link href="https://example.com" external>
        Example
      </Link>,
    )
    expect(screen.getByRole('link', { name: 'Example' })).not.toHaveAttribute('external')
  })

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn((event: MouseEvent) => event.preventDefault())
    render(
      <Link href="/schedule" onClick={onClick}>
        Schedule
      </Link>,
    )

    await user.click(screen.getByRole('link', { name: 'Schedule' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('keeps the caller className and accepts an aria-label', () => {
    render(
      <Link href="/x" className="extra" aria-label="Go to X">
        X
      </Link>,
    )
    expect(screen.getByRole('link', { name: 'Go to X' })).toHaveClass('extra')
  })
})
