import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Spinner } from './Spinner'

describe('Spinner', () => {
  it('is a status named "Loading" by default', () => {
    render(<Spinner />)
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument()
  })

  it('announces "Loading" as its text content', () => {
    render(<Spinner />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading')
  })

  it('uses a custom label', () => {
    render(<Spinner label="Loading schedule" />)
    expect(screen.getByRole('status', { name: 'Loading schedule' })).toHaveTextContent(
      'Loading schedule',
    )
    expect(screen.queryByRole('status', { name: 'Loading' })).not.toBeInTheDocument()
  })

  it('keeps the label visually hidden and the graphic decorative', () => {
    render(<Spinner />)
    const status = screen.getByRole('status')
    expect(screen.getByText('Loading')).toHaveClass('sr-only')
    const svg = status.querySelector('svg')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('defaults to 20px and accepts a custom size', () => {
    const { rerender } = render(<Spinner />)
    const svg = screen.getByRole('status').querySelector('svg')
    expect(svg).toHaveAttribute('width', '20')

    rerender(<Spinner size={32} />)
    expect(svg).toHaveAttribute('width', '32')
    expect(svg).toHaveAttribute('height', '32')
  })

  it('spins only when motion is allowed', () => {
    render(<Spinner />)
    const svg = screen.getByRole('status').querySelector('svg')
    expect(svg).toHaveClass('motion-safe:animate-spin')
    expect(svg).not.toHaveClass('animate-spin')
  })

  it('keeps the caller className', () => {
    render(<Spinner className="extra" />)
    expect(screen.getByRole('status')).toHaveClass('extra')
  })
})
