import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CrewMember } from './CrewMember'

/** The element that holds the name as its own text (the sr-only " (you)" is a child of it). */
function nameElement(name: string) {
  return screen.getByText(name)
}

describe('CrewMember', () => {
  describe('detail variant (default)', () => {
    it('shows the name and the title badge', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} />)
      expect(nameElement('Ana Ruiz')).toBeInTheDocument()
      expect(screen.getByText('Foreman')).toBeInTheDocument()
    })

    it.each([
      ['empty', ''],
      ['whitespace-only', '   '],
    ])('shows "—" for an %s title', (_, title) => {
      render(<CrewMember name="Ana Ruiz" title={title} isSupervisor={false} />)
      expect(screen.getByText('—')).toBeInTheDocument()
    })

    it('keeps the avatar decorative', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} />)
      expect(screen.getByText('AR')).toHaveAttribute('aria-hidden', 'true')
    })
  })

  describe('compact variant', () => {
    it('shows the name and no title', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} variant="compact" />)
      expect(nameElement('Ana Ruiz')).toBeInTheDocument()
      expect(screen.queryByText('Foreman')).not.toBeInTheDocument()
    })

    it('shows a "Sup" badge for supervisors, announced as "Supervisor"', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor variant="compact" />)
      expect(screen.getByText('Sup')).toHaveAttribute('aria-hidden', 'true')
      expect(screen.getByText('Supervisor')).toHaveClass('sr-only')
    })

    it('shows no "Sup" badge for non-supervisors', () => {
      render(<CrewMember name="Ana Ruiz" title="Laborer" isSupervisor={false} variant="compact" />)
      expect(screen.queryByText('Sup')).not.toBeInTheDocument()
      expect(screen.queryByText('Supervisor')).not.toBeInTheDocument()
    })
  })

  // my-schedule: the chosen employee is highlighted, and not by color alone.
  describe.each(['detail', 'compact'] as const)('highlighting (%s)', (variant) => {
    it('adds a visually hidden " (you)" inside the name when highlighted', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} variant={variant} highlighted />)
      const name = nameElement('Ana Ruiz')
      expect(name).toHaveTextContent(/^Ana Ruiz \(you\)$/)
      const you = screen.getByText(/\(you\)/)
      expect(you).toHaveClass('sr-only')
      expect(name).toContainElement(you)
      // The highlight color: no ARIA equivalent, so the class is the behavior.
      expect(name.className + ' ' + name.parentElement!.className).toMatch(/text-me-highlight/)
    })

    // Employee filter for someone else: highlighted, but not "you".
    it('keeps the highlight color but adds no " (you)" when highlightIsSelf is false', () => {
      render(
        <CrewMember
          name="Ana Ruiz"
          title="Foreman"
          isSupervisor={false}
          variant={variant}
          highlighted
          highlightIsSelf={false}
        />,
      )
      const name = nameElement('Ana Ruiz')
      expect(name).toHaveTextContent(/^Ana Ruiz$/)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(name.className + ' ' + name.parentElement!.className).toMatch(/text-me-highlight/)
    })

    it('adds no " (you)" when not highlighted, even with highlightIsSelf', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} variant={variant} highlightIsSelf />)
      expect(nameElement('Ana Ruiz')).toHaveTextContent(/^Ana Ruiz$/)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })

    it('has no " (you)" and no highlight color when not highlighted', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} variant={variant} />)
      const name = nameElement('Ana Ruiz')
      expect(name).toHaveTextContent(/^Ana Ruiz$/)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(name.className + ' ' + name.parentElement!.className).not.toMatch(/text-me-highlight/)
    })
  })
})
