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

  // change day-view-all-names-and-comments, design.md Decision 3: the expanded JobCard's crew rows.
  describe('row variant', () => {
    /** The title badge: the pill around the title text (the text sits in an inner truncating span). */
    function badgeOf(title: string): HTMLElement {
      const text = screen.getByText(title)
      const badge = text.closest('.rounded-full')
      if (!(badge instanceof HTMLElement)) throw new Error(`no badge around "${title}"`)
      return badge
    }

    it('shows the full name and the title in a badge, on one row', () => {
      render(<CrewMember name="Ana Ruiz" title="Carpenter" isSupervisor={false} variant="row" />)
      const name = nameElement('Ana Ruiz')
      expect(name).toHaveTextContent(/^Ana Ruiz$/)
      expect(screen.getByText('Carpenter')).toBeInTheDocument()
      const badge = badgeOf('Carpenter')
      expect(badge).not.toContainElement(name)
      // Name first, then the badge, in the same row.
      expect(name.parentElement).toContainElement(badge)
      expect(name.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it.each([
      ['empty', ''],
      ['whitespace-only', '   '],
    ])('shows "—" in the badge for an %s title', (_, title) => {
      render(<CrewMember name="Ana Ruiz" title={title} isSupervisor={false} variant="row" />)
      expect(screen.getByText('—')).toBeInTheDocument()
      expect(badgeOf('—')).toHaveTextContent(/^—$/)
    })

    it('trims the title shown in the badge', () => {
      render(<CrewMember name="Ana Ruiz" title="  Foreman  " isSupervisor variant="row" />)
      expect(badgeOf('Foreman')).toHaveTextContent(/^Foreman$/)
    })

    // The badge tone has no ARIA equivalent: the class is the behavior.
    it('uses the supervisor tone for a supervisor\'s title badge', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor variant="row" />)
      const badge = badgeOf('Foreman')
      expect(badge).toHaveClass('bg-supervisor-soft', 'text-supervisor')
      expect(badge).not.toHaveClass('bg-surface-3')
    })

    it('uses the neutral tone for a non-supervisor\'s title badge', () => {
      render(<CrewMember name="Ana Ruiz" title="Laborer" isSupervisor={false} variant="row" />)
      const badge = badgeOf('Laborer')
      expect(badge).toHaveClass('bg-surface-3', 'text-muted')
      expect(badge).not.toHaveClass('bg-supervisor-soft')
    })

    it('shows the title, not the compact "Sup" badge, for supervisors', () => {
      render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor variant="row" />)
      expect(screen.queryByText('Sup')).not.toBeInTheDocument()
      expect(screen.getByText('Foreman')).toBeInTheDocument()
    })

    it('has no avatar (no initials)', () => {
      const { container } = render(<CrewMember name="Ana Ruiz" title="Foreman" isSupervisor={false} variant="row" />)
      expect(screen.queryByText('AR')).not.toBeInTheDocument()
      expect(container.querySelector('[aria-hidden="true"]')).toBeNull()
      expect(container).toHaveTextContent(/^Ana RuizForeman$/)
    })

    // A long name never wraps: it ends in "…" (CSS only), and the full text stays in the DOM.
    it('keeps a long name and a long title whole in the DOM, truncated by CSS on one line', () => {
      const longName = 'Maximiliano Alejandro Fernández-Castellanos'
      const longTitle = 'Senior Finish Carpentry Lead Installer'
      render(<CrewMember name={longName} title={longTitle} isSupervisor={false} variant="row" />)
      const name = nameElement(longName)
      expect(name).toHaveTextContent(new RegExp(`^${longName}$`))
      expect(name).toHaveClass('truncate', 'min-w-0')
      const title = screen.getByText(longTitle)
      expect(title).toHaveTextContent(new RegExp(`^${longTitle}$`))
      expect(title).toHaveClass('truncate')
    })
  })

  // my-schedule: the chosen employee is highlighted, and not by color alone.
  describe.each(['detail', 'compact', 'row'] as const)('highlighting (%s)', (variant) => {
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
