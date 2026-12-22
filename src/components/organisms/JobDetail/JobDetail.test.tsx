import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { crew, makeEntry } from '../../../test/scheduleData'
import { JobDetail } from './JobDetail'

/** Job 2402 on Monday, Nov 30, 2026, as buildWeek resolves it: supervisors first, then by name. */
const ENTRY = makeEntry({
  id: 101,
  number: '2402',
  name: 'Henderson Remodel',
  address: '1200 Oak St, Springfield, IL',
  date: '2026-11-30',
  startTime: '08:30:00',
  comment: 'Bring the tile saw.\nGate code 4512.',
  crew: [
    crew(1, 'Austin Brandt', { title: 'Foreman', isSupervisor: true }),
    crew(2, 'Ben Tran', { title: 'Carpenter' }),
    crew(3, 'Cara Mendez', { title: 'Laborer' }),
  ],
})

const MAPS_URL = 'https://www.google.com/maps/search/?api=1&query='

describe('JobDetail', () => {
  describe('Full job detail', () => {
    it('shows the job number and the name as the h2 heading', () => {
      render(<JobDetail entry={ENTRY} />)
      expect(screen.getByRole('heading', { level: 2, name: 'Henderson Remodel' })).toBeInTheDocument()
      expect(screen.getByText('#2402')).toBeInTheDocument()
    })

    it('shows the full date and the 12-hour start time', () => {
      render(<JobDetail entry={ENTRY} />)
      expect(screen.getByText('Monday, November 30, 2026')).toBeInTheDocument()
      expect(screen.getByText('Start 8:30 AM')).toBeInTheDocument()
    })

    it('shows the address as a link', () => {
      render(<JobDetail entry={ENTRY} />)
      expect(screen.getByRole('link', { name: '1200 Oak St, Springfield, IL' })).toBeInTheDocument()
    })

    it('shows the crew count and every member with their title, supervisors first, in the given order', () => {
      render(<JobDetail entry={ENTRY} />)
      expect(screen.getByRole('heading', { level: 3, name: 'Crew (3)' })).toBeInTheDocument()
      const items = within(screen.getByRole('list', { name: 'Crew' })).getAllByRole('listitem')
      expect(items).toHaveLength(3)
      const expected = [
        ['Austin Brandt', 'Foreman'],
        ['Ben Tran', 'Carpenter'],
        ['Cara Mendez', 'Laborer'],
      ] as const
      expected.forEach(([name, title], index) => {
        expect(within(items[index]!).getByText(name)).toBeInTheDocument()
        expect(within(items[index]!).getByText(title)).toBeInTheDocument()
      })
    })

    it('shows "—" as the title of a crew member missing from the catalog', () => {
      const entry = makeEntry({ id: 1, crew: [crew(12, 'Employee #12', { title: null })] })
      render(<JobDetail entry={entry} />)
      const item = within(screen.getByRole('list', { name: 'Crew' })).getByRole('listitem')
      expect(within(item).getByText('Employee #12')).toBeInTheDocument()
      expect(within(item).getByText('—')).toBeInTheDocument()
    })

    it('shows the schedule comment under a "Comment" heading, line breaks kept', () => {
      render(<JobDetail entry={ENTRY} />)
      expect(screen.getByRole('heading', { level: 3, name: 'Comment' })).toBeInTheDocument()
      const comment = screen.getByText('Bring the tile saw. Gate code 4512.')
      expect(comment.textContent).toBe('Bring the tile saw.\nGate code 4512.')
      expect(comment).toHaveClass('whitespace-pre-line')
    })

    // Change day-view-all-names-and-comments, design.md Decision 9.
    it('shows the comment right after the address and before the crew', () => {
      render(<JobDetail entry={ENTRY} />)
      const address = screen.getByRole('link', { name: '1200 Oak St, Springfield, IL' })
      const commentHeading = screen.getByRole('heading', { level: 3, name: 'Comment' })
      const comment = screen.getByText('Bring the tile saw. Gate code 4512.')
      const crewHeading = screen.getByRole('heading', { level: 3, name: 'Crew (3)' })
      const crewList = screen.getByRole('list', { name: 'Crew' })

      const follows = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
      expect(follows(screen.getByText('Monday, November 30, 2026'), address)).toBe(true)
      expect(follows(screen.getByText('Start 8:30 AM'), address)).toBe(true)
      expect(follows(address, commentHeading)).toBe(true)
      expect(follows(commentHeading, comment)).toBe(true)
      expect(follows(comment, crewHeading)).toBe(true)
      expect(follows(crewHeading, crewList)).toBe(true)

      // Right after the address: the headings in the body are Comment, then Crew, nothing between.
      expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
        'Comment',
        'Crew (3)',
      ])
    })

    it('keeps the comment right after the info list when the job has no address', () => {
      render(<JobDetail entry={{ ...ENTRY, address: '' }} />)
      const commentHeading = screen.getByRole('heading', { level: 3, name: 'Comment' })
      const crewHeading = screen.getByRole('heading', { level: 3, name: 'Crew (3)' })
      expect(screen.getByText('Start 8:30 AM').compareDocumentPosition(commentHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      expect(commentHeading.compareDocumentPosition(crewHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    // The background color has no ARIA equivalent: the token class is the behavior.
    it('shows the comment on a light red background (accent-soft) with the red left border', () => {
      render(<JobDetail entry={ENTRY} />)
      const comment = screen.getByText('Bring the tile saw. Gate code 4512.')
      expect(comment).toHaveClass('bg-accent-soft', 'border-accent', 'border-l-[3px]')
      expect(comment).not.toHaveClass('bg-surface-2')
    })

    it('shows an unknown job number as "#9999", never "##9999"', () => {
      render(
        <JobDetail
          entry={makeEntry({ id: 9, number: '#9999', name: 'Unknown job', address: '', isUnknownJob: true })}
        />,
      )
      expect(screen.getByText('#9999')).toBeInTheDocument()
      expect(screen.queryByText('##9999')).not.toBeInTheDocument()
      expect(screen.getByRole('heading', { level: 2, name: 'Unknown job' })).toBeInTheDocument()
    })
  })

  describe('Empty comment', () => {
    it.each([
      ['empty', ''],
      ['whitespace-only', '  \n\t '],
    ])('does not show the comment section for an %s comment', (_, comment) => {
      const { container } = render(<JobDetail entry={{ ...ENTRY, comment }} />)
      expect(screen.queryByRole('heading', { name: 'Comment' })).not.toBeInTheDocument()
      expect(screen.queryByText('Comment')).not.toBeInTheDocument()
      expect(container.querySelector('.bg-accent-soft')).not.toBeInTheDocument()
      // The crew follows the info list directly.
      expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Crew (3)'])
    })
  })

  describe('No crew assigned', () => {
    it('shows "No crew assigned" and a crew count of 0', () => {
      render(<JobDetail entry={{ ...ENTRY, crew: [] }} />)
      expect(screen.getByRole('heading', { level: 3, name: 'Crew (0)' })).toBeInTheDocument()
      expect(screen.getByText('No crew assigned')).toBeInTheDocument()
      expect(screen.queryByRole('list', { name: 'Crew' })).not.toBeInTheDocument()
    })
  })

  describe('Opening the address in maps', () => {
    it('links the address to a Google Maps search for it, in a new tab', () => {
      render(<JobDetail entry={ENTRY} />)
      const link = screen.getByRole('link', { name: '1200 Oak St, Springfield, IL' })
      expect(link).toHaveAttribute('href', `${MAPS_URL}1200%20Oak%20St%2C%20Springfield%2C%20IL`)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'))
    })

    it('encodes special characters of the address in the search query', () => {
      render(<JobDetail entry={{ ...ENTRY, address: '12 Elm St #4 & Co/Rear' }} />)
      const link = screen.getByRole('link', { name: '12 Elm St #4 & Co/Rear' })
      expect(link).toHaveAttribute('href', `${MAPS_URL}12%20Elm%20St%20%234%20%26%20Co%2FRear`)
    })

    it.each([
      ['empty', ''],
      ['whitespace-only', '   '],
    ])('shows no maps link for an %s address', (_, address) => {
      render(<JobDetail entry={{ ...ENTRY, address }} />)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      // The rest of the detail is still shown.
      expect(screen.getByText('Start 8:30 AM')).toBeInTheDocument()
    })
  })

  // my-schedule: Highlight the chosen employee ("Highlight in Everyone mode").
  describe('Highlight the chosen employee', () => {
    it('highlights the chosen crew member with a visually hidden " (you)", without reordering', () => {
      render(<JobDetail entry={ENTRY} highlightEmployeeId={2} />)
      const items = within(screen.getByRole('list', { name: 'Crew' })).getAllByRole('listitem')
      const name = within(items[1]!).getByText('Ben Tran')
      expect(name).toHaveTextContent(/^Ben Tran \(you\)$/)
      expect(within(name).getByText(/\(you\)/)).toHaveClass('sr-only')
      expect(name).toHaveClass('text-me-highlight')
      expect(within(items[0]!).getByText('Austin Brandt')).toBeInTheDocument()
      expect(screen.getAllByText(/\(you\)/)).toHaveLength(1)
    })

    // Employee filter for someone else: highlighted, but not "you".
    it('highlights the crew member without " (you)" when highlightIsSelf is false', () => {
      render(<JobDetail entry={ENTRY} highlightEmployeeId={2} highlightIsSelf={false} />)
      const name = within(screen.getByRole('list', { name: 'Crew' })).getByText('Ben Tran')
      expect(name).toHaveTextContent(/^Ben Tran$/)
      expect(name).toHaveClass('text-me-highlight')
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })

    it.each([
      ['not on the crew', 42],
      ['null', null],
    ])('highlights nothing when the chosen employee is %s', (_, employeeId) => {
      const { container } = render(<JobDetail entry={ENTRY} highlightEmployeeId={employeeId} />)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
    })
  })
})
