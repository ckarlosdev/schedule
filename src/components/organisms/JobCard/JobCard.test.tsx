import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BIG_CREW, JOB_2402, crew, makeEntry } from '../../../test/scheduleData'
import { JobCard, type JobCardVariant } from './JobCard'

const VARIANTS: JobCardVariant[] = ['compact', 'full']

const UNKNOWN_JOB = makeEntry({
  id: 900,
  jobsId: 9999,
  number: '#9999',
  name: 'Unknown job',
  address: '',
  isUnknownJob: true,
  crew: [crew(1, 'Austin Brandt')],
})

describe('JobCard', () => {
  describe.each(VARIANTS)('%s variant: common content and selection', (variant) => {
    // Phone day view "Opening a day" / desktop overview: number, name and start time on the card.
    it('is a button with the job number, the 12-hour start time and the name', () => {
      render(<JobCard entry={JOB_2402} variant={variant} />)
      const card = screen.getByRole('button', { name: /#2402/ })
      expect(within(card).getByText('#2402')).toBeInTheDocument()
      expect(within(card).getByText('8:30 AM')).toBeInTheDocument()
      expect(within(card).getByText('Henderson Remodel')).toBeInTheDocument()
    })

    it('shows an unknown job as "#9999", never "##9999"', () => {
      render(<JobCard entry={UNKNOWN_JOB} variant={variant} />)
      const card = screen.getByRole('button')
      expect(within(card).getByText('#9999')).toBeInTheDocument()
      expect(card).not.toHaveTextContent('##9999')
      expect(within(card).getByText('Unknown job')).toBeInTheDocument()
    })

    it('calls onSelect with the entry id when clicked', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={JOB_2402} variant={variant} onSelect={onSelect} />)
      await user.click(screen.getByRole('button'))
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(onSelect).toHaveBeenCalledWith(101)
    })

    it('calls onSelect from the keyboard (Enter and Space)', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={JOB_2402} variant={variant} onSelect={onSelect} />)
      await user.tab()
      expect(screen.getByRole('button')).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      expect(onSelect).toHaveBeenCalledTimes(2)
      expect(onSelect).toHaveBeenNthCalledWith(1, 101)
      expect(onSelect).toHaveBeenNthCalledWith(2, 101)
    })

    it('can be clicked without an onSelect callback', async () => {
      const user = userEvent.setup()
      render(<JobCard entry={JOB_2402} variant={variant} />)
      await user.click(screen.getByRole('button'))
      expect(screen.getByRole('button')).toBeInTheDocument()
    })

    it('marks the selected card with aria-current="true"', () => {
      render(<JobCard entry={JOB_2402} variant={variant} selected />)
      expect(screen.getByRole('button')).toHaveAttribute('aria-current', 'true')
    })

    it('has no aria-current when not selected', () => {
      render(<JobCard entry={JOB_2402} variant={variant} />)
      expect(screen.getByRole('button')).not.toHaveAttribute('aria-current')
    })
  })

  describe('compact variant (phone day view)', () => {
    // Scenario: Large crew on a card.
    it('Large crew on a card: shows the first 3 short names followed by "+N"', () => {
      render(<JobCard entry={JOB_2402} variant="compact" />)
      const card = screen.getByRole('button')
      expect(within(card).getByText('Austin B., Ben T., Cara M.')).toBeInTheDocument()
      expect(within(card).getByText('+2')).toBeInTheDocument()
      expect(within(card).getByText('and 2 more')).toHaveClass('sr-only')
      expect(card).not.toHaveTextContent('Dan K.')
      expect(card).not.toHaveTextContent('Eva L.')
      expect(card).not.toHaveTextContent('Austin Brandt')
    })

    it('shows every short name and no "+N" for a crew that fits', () => {
      const entry = makeEntry({ id: 1, crew: [crew(1, 'Austin Brandt'), crew(2, 'Ben Tran')] })
      render(<JobCard entry={entry} variant="compact" />)
      const card = screen.getByRole('button')
      expect(within(card).getByText('Austin B., Ben T.')).toBeInTheDocument()
      expect(within(card).queryByText(/^\+\d+$/)).not.toBeInTheDocument()
    })

    it('keeps the unknown-employee fallback name unshortened', () => {
      const entry = makeEntry({ id: 1, crew: [crew(1, 'Austin Brandt'), crew(12, 'Employee #12')] })
      render(<JobCard entry={entry} variant="compact" />)
      expect(screen.getByText('Austin B., Employee #12')).toBeInTheDocument()
    })

    it('shows "No crew assigned" for an empty crew', () => {
      render(<JobCard entry={makeEntry({ id: 1, crew: [] })} variant="compact" />)
      expect(within(screen.getByRole('button')).getByText('No crew assigned')).toBeInTheDocument()
    })

    // my-schedule: Highlight the chosen employee. Reorder rule: the chosen member moves to the front.
    describe('chosen employee (reorder rule)', () => {
      it.each([
        ['already first (Austin)', 1, 'Austin B.', 'Austin B. (you), Ben T., Cara M. +2'],
        ['third (Cara)', 3, 'Cara M.', 'Cara M. (you), Austin B., Ben T. +2'],
        ['hidden inside "+N" (Dan)', 4, 'Dan K.', 'Dan K. (you), Austin B., Ben T. +2'],
        ['last (Eva)', 5, 'Eva L.', 'Eva L. (you), Austin B., Ben T. +2'],
      ])(
        'moves the chosen member %s to the front, highlighted; the others keep their order',
        (_, employeeId, shortForm, text) => {
          const { container } = render(
            <JobCard entry={JOB_2402} variant="compact" highlightEmployeeId={employeeId} />,
          )
          const card = screen.getByRole('button')
          expect(card).toHaveTextContent(text)
          const you = within(card).getByText(shortForm)
          expect(you).toHaveTextContent(new RegExp(`^${shortForm.replace(/\./g, '\\.')} \\(you\\)$`))
          expect(within(you).getByText(/\(you\)/)).toHaveClass('sr-only')
          expect(you).toHaveClass('text-me-highlight')
          expect(within(card).getAllByText(/\(you\)/)).toHaveLength(1)
          expect(container.querySelectorAll('.text-me-highlight')).toHaveLength(1)
        },
      )

      it('keeps the order and highlights nothing when the employee is not in the crew', () => {
        const { container } = render(<JobCard entry={JOB_2402} variant="compact" highlightEmployeeId={42} />)
        expect(screen.getByText('Austin B., Ben T., Cara M.')).toBeInTheDocument()
        expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
        expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
      })

      it('keeps the order and highlights nothing without a chosen employee (null)', () => {
        const { container } = render(<JobCard entry={JOB_2402} variant="compact" highlightEmployeeId={null} />)
        expect(screen.getByText('Austin B., Ben T., Cara M.')).toBeInTheDocument()
        expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
        expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
      })

      // Employee filter for someone else: highlighted and moved first, but not "you".
      it('moves the highlighted member first without " (you)" when highlightIsSelf is false', () => {
        render(<JobCard entry={JOB_2402} variant="compact" highlightEmployeeId={4} highlightIsSelf={false} />)
        const card = screen.getByRole('button')
        expect(card).toHaveTextContent('Dan K., Austin B., Ben T. +2')
        expect(within(card).getByText('Dan K.')).toHaveClass('text-me-highlight')
        expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      })

      it('does not change the entry passed in', () => {
        const before = JOB_2402.crew.map((member) => member.id)
        render(<JobCard entry={JOB_2402} variant="compact" highlightEmployeeId={4} />)
        expect(JOB_2402.crew.map((member) => member.id)).toEqual(before)
      })
    })
  })

  describe('full variant (tablet/desktop grid column)', () => {
    /**
     * The button's name from its own content. jsdom loads no CSS, so the block-level parts are not
     * separated by spaces in its name computation (a browser reads "#2402 8:30 AM Henderson
     * Remodel"); the E2E deep-link test checks the browser's name.
     */
    const FULL_NAME = /^#2402\s*8:30 AM\s*Henderson Remodel$/

    /** The card container: the button's parent, which also holds the crew list after the button. */
    function fullCard() {
      const card = screen.getByRole('button').parentElement
      if (!card) throw new Error('the full card has no container')
      return card
    }

    it('names the button by its own content (number, start time, name), without the crew', () => {
      render(<JobCard entry={JOB_2402} variant="full" />)
      const button = screen.getByRole('button', { name: FULL_NAME })
      expect(button).not.toHaveAttribute('aria-labelledby')
      for (const member of BIG_CREW) {
        expect(button).not.toHaveTextContent(member.name)
      }
    })

    it('keeps the crew list outside the button (a button holds no list)', () => {
      render(<JobCard entry={JOB_2402} variant="full" />)
      const button = screen.getByRole('button')
      expect(within(button).queryByRole('list')).not.toBeInTheDocument()
      expect(within(button).queryByRole('listitem')).not.toBeInTheDocument()
      const list = within(fullCard()).getByRole('list')
      expect(list.parentElement).toBe(fullCard())
      // The crew follows the button in the card.
      expect(button.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    })

    it('lists every crew member by full name, in the given order, with no "+N"', () => {
      render(<JobCard entry={JOB_2402} variant="full" />)
      const card = fullCard()
      const items = within(card).getAllByRole('listitem')
      expect(items).toHaveLength(5)
      BIG_CREW.forEach((member, index) => {
        expect(items[index]).toHaveTextContent(member.name)
        expect(within(card).getByText(member.name)).toBeVisible()
      })
      expect(within(card).queryByText(/^\+\d+$/)).not.toBeInTheDocument()
      expect(card).not.toHaveTextContent('Austin B.')
    })

    it('calls onSelect with the entry id when the button is clicked', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={JOB_2402} variant="full" onSelect={onSelect} />)
      await user.click(screen.getByRole('button', { name: FULL_NAME }))
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(onSelect).toHaveBeenCalledWith(101)
    })

    it('shows a "Sup" badge, announced as "Supervisor", only for supervisors', () => {
      render(<JobCard entry={JOB_2402} variant="full" />)
      const items = within(fullCard()).getAllByRole('listitem')
      expect(within(items[0]!).getByText('Sup')).toHaveAttribute('aria-hidden', 'true')
      expect(within(items[0]!).getByText('Supervisor')).toHaveClass('sr-only')
      for (const item of items.slice(1)) {
        expect(within(item).queryByText('Sup')).not.toBeInTheDocument()
        expect(within(item).queryByText('Supervisor')).not.toBeInTheDocument()
      }
    })

    it('shows "No crew assigned" for an empty crew, outside the button', () => {
      render(<JobCard entry={makeEntry({ id: 1, crew: [] })} variant="full" />)
      const card = fullCard()
      expect(within(card).getByText('No crew assigned')).toBeVisible()
      expect(within(card).queryByRole('listitem')).not.toBeInTheDocument()
      expect(within(screen.getByRole('button')).queryByText('No crew assigned')).not.toBeInTheDocument()
    })

    // my-schedule: Highlight the chosen employee. No reordering in the full variant.
    it('highlights the chosen employee in place with " (you)", without reordering', () => {
      render(<JobCard entry={JOB_2402} variant="full" highlightEmployeeId={4} />)
      const items = within(fullCard()).getAllByRole('listitem')
      expect(items.map((item) => item.textContent)).toEqual([
        'Austin BrandtSupSupervisor',
        'Ben Tran',
        'Cara Mendez',
        'Dan Kim (you)',
        'Eva Lopez',
      ])
      expect(within(items[3]!).getByText(/\(you\)/)).toHaveClass('sr-only')
      expect(within(items[3]!).getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
      for (const index of [0, 1, 2, 4]) {
        expect(items[index]!.querySelector('.text-me-highlight')).toBeNull()
      }
    })

    it('highlights in place without " (you)" when highlightIsSelf is false', () => {
      render(<JobCard entry={JOB_2402} variant="full" highlightEmployeeId={4} highlightIsSelf={false} />)
      const items = within(fullCard()).getAllByRole('listitem')
      expect(items[3]).toHaveTextContent(/^Dan Kim$/)
      expect(within(items[3]!).getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })

    it('highlights nothing when the employee is not in the crew', () => {
      const { container } = render(<JobCard entry={JOB_2402} variant="full" highlightEmployeeId={42} />)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
    })
  })
})
