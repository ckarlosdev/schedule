import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { InfoRow } from './InfoRow'

describe('InfoRow', () => {
  it.each(['sm', 'lg'] as const)('renders its text content (%s)', (size) => {
    render(
      <InfoRow icon="clock" size={size}>
        7:00 AM
      </InfoRow>,
    )
    expect(screen.getByText('7:00 AM')).toBeInTheDocument()
  })

  it('keeps the icon decorative, so only the text is exposed', () => {
    const { container } = render(<InfoRow icon="clock">7:00 AM</InfoRow>)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})
