import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EmptyState } from './EmptyState'

describe('EmptyState', () => {
  // Scenarios: No jobs (schedule-browsing) and Not scheduled (my-schedule).
  it.each(['No jobs', 'Not scheduled'])('renders the custom message "%s" in the block variant', (message) => {
    const { container } = render(<EmptyState message={message} />)
    expect(screen.getByText(message)).toBeInTheDocument()
    // The block variant shows a decorative icon above the message.
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it.each(['No jobs', 'Not scheduled'])('renders the custom message "%s" in the inline variant', (message) => {
    const { container } = render(<EmptyState message={message} inline />)
    expect(screen.getByText(message)).toBeInTheDocument()
    // Inline is plain text with no icon.
    expect(container.querySelector('svg')).not.toBeInTheDocument()
    expect(container).toHaveTextContent(new RegExp(`^${message}$`))
  })
})
