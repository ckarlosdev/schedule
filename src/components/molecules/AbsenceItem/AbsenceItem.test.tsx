import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AbsenceItem } from './AbsenceItem'

describe('AbsenceItem', () => {
  it.each([false, true])('shows the name and the absence type (compact: %s)', (compact) => {
    render(<AbsenceItem name="Ana Ruiz" type="Vacation" compact={compact} />)
    expect(screen.getByText('Ana Ruiz')).toBeInTheDocument()
    expect(screen.getByText('Vacation')).toBeInTheDocument()
  })

  it('shows a non-empty comment', () => {
    render(<AbsenceItem name="Ana Ruiz" type="Vacation" comment="Back on Monday" />)
    expect(screen.getByText('Back on Monday')).toBeInTheDocument()
  })

  // Scenario: Empty comment -> the comment section is not shown.
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['empty', ''],
    ['whitespace-only', '   \n\t '],
  ])('Empty comment: renders no comment section for a %s comment', (_, comment) => {
    const { container } = render(<AbsenceItem name="Ana Ruiz" type="Vacation" comment={comment} />)
    expect(container.querySelector('p')).not.toBeInTheDocument()
    expect(container).toHaveTextContent(/^Ana RuizVacation$/)
  })

  it('adds a visually hidden " (you)" when highlighted', () => {
    render(<AbsenceItem name="Ana Ruiz" type="Vacation" highlighted />)
    const name = screen.getByText('Ana Ruiz')
    expect(name).toHaveTextContent(/^Ana Ruiz \(you\)$/)
    const you = screen.getByText(/\(you\)/)
    expect(you).toHaveClass('sr-only')
    expect(name).toContainElement(you)
    // The highlight color has no ARIA equivalent: the class is the behavior.
    expect(name).toHaveClass('text-me-highlight')
  })

  // Employee filter for someone else: highlighted, but not "you".
  it('keeps the highlight but adds no " (you)" when highlightIsSelf is false', () => {
    render(<AbsenceItem name="Ana Ruiz" type="Vacation" highlighted highlightIsSelf={false} />)
    const name = screen.getByText('Ana Ruiz')
    expect(name).toHaveTextContent(/^Ana Ruiz$/)
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    expect(name).toHaveClass('text-me-highlight')
  })

  it('adds no " (you)" when not highlighted, even with highlightIsSelf', () => {
    render(<AbsenceItem name="Ana Ruiz" type="Vacation" highlightIsSelf />)
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    expect(screen.getByText('Ana Ruiz')).not.toHaveClass('text-me-highlight')
  })

  it('has no " (you)" when not highlighted', () => {
    render(<AbsenceItem name="Ana Ruiz" type="Vacation" />)
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    expect(screen.getByText('Ana Ruiz')).not.toHaveClass('text-me-highlight')
  })
})
