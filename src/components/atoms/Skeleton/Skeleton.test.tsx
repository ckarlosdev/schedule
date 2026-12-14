import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Skeleton } from './Skeleton'

describe('Skeleton', () => {
  it('is hidden from assistive tech', () => {
    render(<Skeleton data-testid="skeleton" />)
    expect(screen.getByTestId('skeleton')).toHaveAttribute('aria-hidden', 'true')
  })

  it('exposes nothing to the accessibility tree', () => {
    const { container } = render(<Skeleton />)
    expect(container.firstElementChild).not.toHaveAttribute('role')
    expect(container.firstElementChild).toBeEmptyDOMElement()
  })

  it('is sized by the caller className', () => {
    render(<Skeleton data-testid="skeleton" className="h-16 w-full" />)
    expect(screen.getByTestId('skeleton')).toHaveClass('h-16', 'w-full')
  })

  it('pulses only when motion is allowed', () => {
    render(<Skeleton data-testid="skeleton" />)
    const skeleton = screen.getByTestId('skeleton')
    expect(skeleton).toHaveClass('motion-safe:animate-pulse')
    expect(skeleton).not.toHaveClass('animate-pulse')
  })
})
