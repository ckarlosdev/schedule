import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Badge, type BadgeTone } from './Badge'

describe('Badge', () => {
  it('renders its content', () => {
    render(<Badge>Today</Badge>)
    expect(screen.getByText('Today')).toBeInTheDocument()
  })

  it('uses the neutral tone by default', () => {
    render(<Badge>Label</Badge>)
    expect(screen.getByText('Label')).toHaveClass('bg-surface-3', 'text-muted')
  })

  // The tone is purely visual (the badge text carries the meaning), so the class is the behavior.
  it.each<[BadgeTone, string, string]>([
    ['neutral', 'bg-surface-3', 'text-muted'],
    ['today', 'bg-today-soft', 'text-today'],
    ['absence', 'bg-absence-soft', 'text-absence'],
    ['supervisor', 'bg-supervisor-soft', 'text-supervisor'],
  ])('%s tone uses its own colors', (tone, bg, text) => {
    render(<Badge tone={tone}>Label</Badge>)
    expect(screen.getByText('Label')).toHaveClass(bg, text)
  })

  it('applies only the colors of the chosen tone', () => {
    render(<Badge tone="absence">Absent</Badge>)
    const badge = screen.getByText('Absent')
    expect(badge).not.toHaveClass('text-today')
    expect(badge).not.toHaveClass('text-supervisor')
    expect(badge).not.toHaveClass('text-muted')
  })

  it('keeps the caller className and passes native props through', () => {
    render(
      <Badge className="extra" aria-label="Supervisor">
        Sup
      </Badge>,
    )
    const badge = screen.getByText('Sup')
    expect(badge).toHaveClass('extra')
    expect(badge).toHaveAttribute('aria-label', 'Supervisor')
  })
})
