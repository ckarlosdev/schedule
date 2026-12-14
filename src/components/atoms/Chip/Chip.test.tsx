import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Chip } from './Chip'

describe('Chip', () => {
  it('renders its content as non-interactive text', () => {
    render(<Chip>J-1042</Chip>)
    const chip = screen.getByText('J-1042')
    expect(chip.tagName).toBe('SPAN')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })

  // The highlight has no ARIA equivalent: the class is the behavior.
  it('is not highlighted by default', () => {
    render(<Chip>J-1042</Chip>)
    const chip = screen.getByText('J-1042')
    expect(chip).toHaveClass('bg-surface-3')
    expect(chip).not.toHaveClass('text-me-highlight')
  })

  it('uses the me-highlight style when `highlighted`', () => {
    render(<Chip highlighted>J-1042</Chip>)
    const chip = screen.getByText('J-1042')
    expect(chip).toHaveClass('text-me-highlight', 'bg-me-highlight-soft')
    expect(chip).not.toHaveClass('bg-surface-3')
  })

  // WCAG 1.4.1: the highlight is not shown by color alone.
  it('adds a decorative (aria-hidden) person icon when `highlighted`, keeping its text unchanged', () => {
    render(<Chip highlighted>J-1042</Chip>)
    const chip = screen.getByText('J-1042')
    const icons = chip.querySelectorAll('svg')
    expect(icons).toHaveLength(1)
    expect(icons[0]).toHaveAttribute('aria-hidden', 'true')
    expect(chip).toHaveTextContent(/^J-1042$/)
  })

  it('has no icon when not highlighted', () => {
    render(<Chip>J-1042</Chip>)
    const chip = screen.getByText('J-1042')
    expect(chip.querySelector('svg')).toBeNull()
    expect(chip).toHaveTextContent(/^J-1042$/)
  })

  it('keeps the caller className and passes native props through', () => {
    render(
      <Chip className="extra" title="Job number">
        J-1042
      </Chip>,
    )
    const chip = screen.getByText('J-1042')
    expect(chip).toHaveClass('extra')
    expect(chip).toHaveAttribute('title', 'Job number')
  })
})
