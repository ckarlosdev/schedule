import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Divider } from './Divider'

describe('Divider', () => {
  it('is a horizontal separator by default', () => {
    render(<Divider />)
    const separator = screen.getByRole('separator')
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal')
    expect(separator).toHaveClass('h-px', 'w-full')
  })

  it('can be vertical', () => {
    render(<Divider orientation="vertical" />)
    const separator = screen.getByRole('separator')
    expect(separator).toHaveAttribute('aria-orientation', 'vertical')
    expect(separator).toHaveClass('w-px', 'self-stretch')
    expect(separator).not.toHaveClass('h-px')
  })

  it('keeps the caller className and passes native props through', () => {
    render(<Divider className="my-2" data-testid="divider" />)
    expect(screen.getByRole('separator')).toHaveClass('my-2')
    expect(screen.getByTestId('divider')).toBe(screen.getByRole('separator'))
  })
})
