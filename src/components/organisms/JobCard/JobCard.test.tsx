import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { BIG_CREW, JOB_2402, crew, makeEntry } from '../../../test/scheduleData'
import { Icon } from '../../atoms/Icon'
import { JobCard, type JobCardVariant } from './JobCard'

const VARIANTS: JobCardVariant[] = ['compact', 'expanded', 'full']

/**
 * The card's own button (number, start time, name), named by its content, which starts with the
 * job number. A card with a comment also holds the "Show comment" button (design.md Decision 8).
 */
function cardButton(): HTMLElement {
  return screen.getByRole('button', { name: /^#/ })
}

/** The comment indicator's button, when the card has one. */
function commentButton(): HTMLElement | null {
  return screen.queryByRole('button', { name: 'Show comment' })
}

/** The spec's example comment ("Job with a comment"). */
const COMMENT = 'Demo the kitchen cabinets. Dumpster arrives at 10 AM.'
const COMMENT_JOB = { ...JOB_2402, comment: COMMENT }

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
      const card = cardButton()
      expect(within(card).getByText('#9999')).toBeInTheDocument()
      expect(card).not.toHaveTextContent('##9999')
      expect(within(card).getByText('Unknown job')).toBeInTheDocument()
    })

    it('calls onSelect with the entry id when clicked', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={JOB_2402} variant={variant} onSelect={onSelect} />)
      await user.click(cardButton())
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(onSelect).toHaveBeenCalledWith(101)
    })

    it('calls onSelect from the keyboard (Enter and Space)', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={JOB_2402} variant={variant} onSelect={onSelect} />)
      await user.tab()
      expect(cardButton()).toHaveFocus()
      await user.keyboard('{Enter}')
      await user.keyboard(' ')
      expect(onSelect).toHaveBeenCalledTimes(2)
      expect(onSelect).toHaveBeenNthCalledWith(1, 101)
      expect(onSelect).toHaveBeenNthCalledWith(2, 101)
    })

    it('can be clicked without an onSelect callback', async () => {
      const user = userEvent.setup()
      render(<JobCard entry={JOB_2402} variant={variant} />)
      await user.click(cardButton())
      expect(cardButton()).toBeInTheDocument()
    })

    it('marks the selected card with aria-current="true"', () => {
      render(<JobCard entry={JOB_2402} variant={variant} selected />)
      expect(cardButton()).toHaveAttribute('aria-current', 'true')
    })

    it('has no aria-current when not selected', () => {
      render(<JobCard entry={JOB_2402} variant={variant} />)
      expect(cardButton()).not.toHaveAttribute('aria-current')
    })
  })

  // design.md Decision 8: every variant is a container holding the card button, then its siblings.
  describe.each(VARIANTS)('%s variant: container + overlay button structure', (variant) => {
    it('the card button sits in a container, and the comment button follows it there, outside it', () => {
      render(<JobCard entry={COMMENT_JOB} variant={variant} />)
      const button = cardButton()
      const comment = commentButton()!
      const container = button.parentElement!
      expect(container.tagName).toBe('DIV')
      expect(container).toContainElement(comment)
      // A button never holds another button.
      expect(within(button).queryByRole('button')).not.toBeInTheDocument()
      expect(button).not.toContainElement(comment)
      expect(button.compareDocumentPosition(comment) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
      // The card and its comment are the only controls.
      expect(screen.getAllByRole('button')).toEqual([button, comment])
    })

    it('the card button keeps its accessible name with a comment: "Show comment" is not part of it', () => {
      const { unmount } = render(<JobCard entry={{ ...COMMENT_JOB, comment: '' }} variant={variant} />)
      const contentWithout = cardButton().textContent
      expect(cardButton()).not.toHaveAttribute('aria-label')
      unmount()
      render(<JobCard entry={COMMENT_JOB} variant={variant} />)
      const button = cardButton()
      expect(button.textContent).toBe(contentWithout)
      expect(button).not.toHaveAccessibleName(/comment/i)
      expect(button).not.toHaveAttribute('aria-label')
      expect(button).not.toHaveAttribute('aria-labelledby')
    })

    it('a click anywhere on the card outside the comment icon still selects it', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={COMMENT_JOB} variant={variant} onSelect={onSelect} />)
      await user.click(within(cardButton()).getByText('Henderson Remodel'))
      expect(onSelect).toHaveBeenCalledExactlyOnceWith(101)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
  })

  // schedule-browsing "Crew count on job cards" (change absences-first-and-crew-count, design.md
  // Decision 3), on the phone day view ("All names" off: compact; on: expanded) and in the grid (full).
  describe.each(VARIANTS)('%s variant: Crew count on job cards', (variant) => {
    /** The `users` icon's markup, to recognize the people icon by its drawing. */
    function usersSvg(): string {
      const { container, unmount } = render(<Icon name="users" />)
      const markup = container.querySelector('svg')!.innerHTML
      unmount()
      return markup
    }

    function follows(first: Node, second: Node): boolean {
      return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
    }

    it.each([
      ['Job with several crew members', '5', 'employees', JOB_2402],
      ['Job with one crew member', '1', 'employee', { ...JOB_2402, crew: BIG_CREW.slice(0, 1) }],
      ['Job without crew', '0', 'employees', { ...JOB_2402, crew: [] }],
    ])('%s: the card shows a people icon and "%s" next to the start time, read as "N %s"', (_, count, noun, entry) => {
      const users = usersSvg()
      render(<JobCard entry={entry} variant={variant} />)
      const button = cardButton()

      // The visible number: the count's own text, inside the card button.
      const shown = within(button).getByText(count)
      // The unit is for assistive technology only (sr-only is the behavior).
      const unit = within(shown).getByText(noun)
      expect(unit).toHaveClass('sr-only')
      expect(shown.textContent).toBe(`${count} ${noun}`)

      // The people icon, decorative, sits in front of the number.
      const icon = shown.querySelector('svg')!
      expect(icon.innerHTML).toBe(users)
      expect(icon).toHaveAttribute('aria-hidden', 'true')
      expect(shown.firstElementChild).toBe(icon)

      // Next to the start time: in the same group, right after it, and before the job name.
      const time = within(button).getByText('8:30 AM')
      expect(shown.parentElement).toBe(time.parentElement)
      expect(time.nextElementSibling).toBe(shown)
      expect(follows(shown, within(button).getByText('Henderson Remodel'))).toBe(true)

      // Assistive technology reads the count right after the start time. jsdom trims the space that
      // starts the hidden unit ("5employees"); the E2E test checks the browser's "5 employees".
      expect(button).toHaveAccessibleName(new RegExp(`^#2402\\s*8:30 AM\\s*${count}\\s*${noun}\\s*Henderson Remodel`))
    })

    it('Job with one crew member: read as "1 employee", never "1 employees"', () => {
      render(<JobCard entry={{ ...JOB_2402, crew: BIG_CREW.slice(1, 2) }} variant={variant} />)
      expect(cardButton()).toHaveAccessibleName(/8:30 AM\s*1\s*employee\s*Henderson Remodel/)
      expect(cardButton()).not.toHaveAccessibleName(/employees/)
    })

    it('counts the whole crew, including members hidden behind "+N" or not in the catalog', () => {
      const entry = { ...JOB_2402, crew: [...BIG_CREW, crew(12, 'Employee #12', { title: null })] }
      render(<JobCard entry={entry} variant={variant} />)
      expect(within(cardButton()).getByText('6')).toHaveTextContent(/^6 employees$/)
      expect(cardButton()).toHaveAccessibleName(/8:30 AM\s*6\s*employees\s*Henderson Remodel/)
    })

    it('keeps the count with a comment: the comment icon is not part of it', () => {
      render(<JobCard entry={COMMENT_JOB} variant={variant} />)
      const shown = within(cardButton()).getByText('5')
      expect(shown).toHaveTextContent(/^5 employees$/)
      expect(commentButton()).not.toBeNull()
      expect(shown).not.toContainElement(commentButton())
    })
  })

  describe('compact structure (phone day view)', () => {
    it('keeps the number, start time, crew count, name and crew summary inside the card button', () => {
      render(<JobCard entry={COMMENT_JOB} variant="compact" />)
      const button = cardButton()
      expect(button).toHaveTextContent(
        /^#2402\s*8:30 AM\s*5 employees\s*Henderson Remodel\s*Austin B\., Ben T\., Cara M\./,
      )
      expect(within(button).getByText('+2')).toBeInTheDocument()
      // The summary is plain text: the compact card has no list.
      expect(screen.queryByRole('list')).not.toBeInTheDocument()
    })

    it('keeps aria-current on the card button, not on the container or the comment button', () => {
      render(<JobCard entry={COMMENT_JOB} variant="compact" selected />)
      expect(cardButton()).toHaveAttribute('aria-current', 'true')
      expect(cardButton().parentElement).not.toHaveAttribute('aria-current')
      expect(commentButton()).not.toHaveAttribute('aria-current')
    })
  })

  // schedule-browsing "Comment indicator on job cards", on the phone day view and in the grid.
  describe.each(VARIANTS)('%s variant: comment indicator', (variant) => {
    function setup(entry = COMMENT_JOB, selected = false) {
      const onSelect = vi.fn()
      render(<JobCard entry={entry} variant={variant} onSelect={onSelect} selected={selected} />)
      return { onSelect }
    }

    // Color and motion have no ARIA equivalent: the classes are the behavior.
    it('Job with a comment: the card shows a red, pulsing comment icon named "Show comment"', () => {
      setup()
      const comment = commentButton()
      expect(comment).toBeInTheDocument()
      expect(comment).toHaveClass('text-accent')
      expect(comment!.querySelector('[class*="animate-comment-pulse"]')).toHaveClass(
        'motion-safe:animate-comment-pulse',
        'motion-reduce:hidden',
      )
      expect(cardButton().parentElement).toContainElement(comment)
    })

    it.each([
      ['empty', ''],
      ['whitespace-only', '  \n\t '],
    ])('Job without a comment: an %s comment shows no comment icon', (_, comment) => {
      setup({ ...JOB_2402, comment })
      expect(commentButton()).not.toBeInTheDocument()
      expect(screen.getAllByRole('button')).toEqual([cardButton()])
    })

    it('Reading the comment: activating the icon shows the full comment in a popover; the card is not selected', async () => {
      const user = userEvent.setup()
      const { onSelect } = setup()
      await user.click(commentButton()!)

      const popover = screen.getByRole('dialog', { name: 'Comment' })
      expect(popover).toHaveTextContent(COMMENT)
      // The modal popover hides the rest of the page from assistive technology, hence `hidden`.
      expect(screen.getByRole('button', { name: 'Show comment', hidden: true })).toHaveAttribute('aria-expanded', 'true')
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('Reading the comment: from the keyboard (Tab past the card to the icon, Enter), the card is not selected', async () => {
      const user = userEvent.setup()
      const { onSelect } = setup()
      await user.tab()
      expect(cardButton()).toHaveFocus()
      if (variant === 'expanded') {
        // The expanded card's address link comes between the card and the icon.
        await user.tab()
        expect(screen.getByRole('link', { name: COMMENT_JOB.address })).toHaveFocus()
      }
      await user.tab()
      expect(commentButton()).toHaveFocus()
      await user.keyboard('{Enter}')

      expect(screen.getByRole('dialog', { name: 'Comment' })).toHaveTextContent(COMMENT)
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('Reading the comment: line breaks of a multi-line comment are kept', async () => {
      const user = userEvent.setup()
      const multiLine = 'Bring the tile saw.\nGate code 4512.'
      setup({ ...JOB_2402, comment: multiLine })
      await user.click(commentButton()!)
      const text = screen.getByRole('dialog', { name: 'Comment' }).querySelector('p')!
      expect(text.textContent).toBe(multiLine)
      expect(text).toHaveClass('whitespace-pre-line')
    })

    it('Closing the comment: Escape closes it, focus returns to the icon, and the card is unchanged', async () => {
      const user = userEvent.setup()
      const { onSelect } = setup(COMMENT_JOB, true)
      const icon = commentButton()!
      await user.click(icon)
      expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()

      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(icon).toHaveFocus())
      expect(onSelect).not.toHaveBeenCalled()
      expect(cardButton()).toHaveAttribute('aria-current', 'true')
    })

    it('Closing the comment: while open the card cannot be activated; a tap outside closes it without selecting the card', async () => {
      const user = userEvent.setup()
      const { onSelect } = setup()
      const icon = commentButton()!
      await user.click(icon)
      expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()

      // The modal popover makes the page inert: the card behind takes no pointer events.
      const card = screen.getByRole('button', { name: /^#/, hidden: true })
      await expect(user.click(card)).rejects.toThrow(/pointer-events: none/)
      // A browser targets the outside tap at <html> while <body> is inert.
      await user.click(document.documentElement)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(onSelect).not.toHaveBeenCalled()
      await waitFor(() => expect(icon).toHaveFocus())

      // Once closed, the card opens its detail again.
      await user.click(cardButton())
      expect(onSelect).toHaveBeenCalledExactlyOnceWith(101)
    })
  })

  describe('compact variant (phone day view)', () => {
    // Scenario: Large crew on a card.
    it('Large crew on a card: shows the first 3 short names followed by "+N"', () => {
      render(<JobCard entry={JOB_2402} variant="compact" />)
      const card = cardButton()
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
      const card = cardButton()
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
      expect(within(cardButton()).getByText('No crew assigned')).toBeInTheDocument()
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
          const card = cardButton()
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
        const card = cardButton()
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

  // schedule-browsing "Crew view on the phone day view", "All names" on (design.md Decisions 2 and 3).
  describe('expanded variant (phone day view, "All names" on)', () => {
    /**
     * jsdom name of the card button: its own content only, number, start time, crew count and name
     * (see the full variant's note on spaces).
     */
    const BUTTON_NAME = /^#2402\s*8:30 AM\s*5\s*employees\s*Henderson Remodel$/
    const MAPS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(JOB_2402.address)}`

    /** The card container: the button's parent, which also holds the address row and the crew. */
    function expandedCard(): HTMLElement {
      const card = cardButton().parentElement
      if (!card) throw new Error('the expanded card has no container')
      return card
    }

    function addressLink(address = JOB_2402.address): HTMLElement {
      return screen.getByRole('link', { name: address })
    }

    function follows(first: Node, second: Node): boolean {
      return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
    }

    it('names the card button by its own content (number, start time, crew count, name), without address or crew', () => {
      render(<JobCard entry={JOB_2402} variant="expanded" />)
      const button = screen.getByRole('button', { name: BUTTON_NAME })
      expect(button).not.toHaveAttribute('aria-label')
      expect(button).not.toHaveAttribute('aria-labelledby')
      expect(button).not.toHaveTextContent(JOB_2402.address)
      for (const member of BIG_CREW) expect(button).not.toHaveTextContent(member.name)
    })

    it('Default view: the order is number and start time, name, address, then the crew', () => {
      render(<JobCard entry={JOB_2402} variant="expanded" />)
      const button = cardButton()
      const number = within(button).getByText('#2402')
      const time = within(button).getByText('8:30 AM')
      const name = within(button).getByText('Henderson Remodel')
      const link = addressLink()
      const list = within(expandedCard()).getByRole('list')
      expect(follows(number, time)).toBe(true)
      expect(follows(time, name)).toBe(true)
      expect(follows(name, link)).toBe(true)
      expect(follows(link, list)).toBe(true)
      // The address and the crew are siblings after the button, in the card: a button holds no link
      // and no list.
      expect(button).not.toContainElement(link)
      expect(button).not.toContainElement(list)
      expect(expandedCard()).toContainElement(link)
      expect(list.parentElement).toBe(expandedCard())
    })

    it('Default view: every crew member\'s full name and title, in the given order (supervisors first), no "+N"', () => {
      render(<JobCard entry={JOB_2402} variant="expanded" />)
      const card = expandedCard()
      const items = within(card).getAllByRole('listitem')
      expect(items.map((item) => item.textContent)).toEqual([
        'Austin BrandtForeman',
        'Ben TranCarpenter',
        'Cara MendezLaborer',
        'Dan KimLaborer',
        'Eva LopezLaborer',
      ])
      for (const member of BIG_CREW) expect(within(card).getByText(member.name)).toBeVisible()
      expect(within(card).queryByText(/^\+\d+$/)).not.toBeInTheDocument()
      expect(card).not.toHaveTextContent('Austin B.,')
      expect(within(card).queryByText(/and \d+ more/)).not.toBeInTheDocument()
    })

    it('shows the supervisor\'s title in the supervisor tone, the others in the neutral tone', () => {
      render(<JobCard entry={JOB_2402} variant="expanded" />)
      const items = within(expandedCard()).getAllByRole('listitem')
      expect(within(items[0]!).getByText('Foreman').closest('.rounded-full')).toHaveClass('bg-supervisor-soft')
      expect(within(items[1]!).getByText('Carpenter').closest('.rounded-full')).toHaveClass('bg-surface-3')
      expect(screen.queryByText('Sup')).not.toBeInTheDocument()
    })

    it('shows "—" for a crew member without a title (not in the catalog)', () => {
      const entry = makeEntry({ id: 1, crew: [crew(12, 'Employee #12', { title: null })] })
      render(<JobCard entry={entry} variant="expanded" />)
      const item = within(expandedCard()).getByRole('listitem')
      expect(item).toHaveTextContent(/^Employee #12—$/)
    })

    it('Address opens the map: the address is a Google Maps search link that opens in a new tab', () => {
      render(<JobCard entry={JOB_2402} variant="expanded" />)
      const link = addressLink()
      expect(link).toHaveAttribute('href', MAPS_URL)
      expect(new URL(link.getAttribute('href')!).searchParams.get('query')).toBe(JOB_2402.address)
      expect(link).toHaveAttribute('target', '_blank')
      expect(link).toHaveAttribute('rel', 'noopener noreferrer')
      // The link sits above the card button's overlay (no ARIA equivalent: the class is the behavior).
      expect(link.closest('.z-10')).not.toBeNull()
      expect(expandedCard()).toContainElement(link.closest('.z-10') as HTMLElement)
    })

    it('Address opens the map: activating the address does not select the card (click and Enter)', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      // jsdom has no navigation: stop the link's default action, after checking it was the target.
      const linkClicks = vi.fn((event: MouseEvent) => event.preventDefault())
      document.addEventListener('click', linkClicks)
      try {
        render(<JobCard entry={JOB_2402} variant="expanded" onSelect={onSelect} />)
        const link = addressLink()
        await user.click(link)
        link.focus()
        await user.keyboard('{Enter}')

        expect(linkClicks).toHaveBeenCalledTimes(2)
        for (const [event] of linkClicks.mock.calls) expect(event.target).toBe(link)
        expect(onSelect).not.toHaveBeenCalled()
      } finally {
        document.removeEventListener('click', linkClicks)
      }
    })

    it('Card opens the detail: activating the card button calls onSelect with the entry id', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(<JobCard entry={JOB_2402} variant="expanded" onSelect={onSelect} />)
      await user.click(within(cardButton()).getByText('Henderson Remodel'))
      expect(onSelect).toHaveBeenCalledExactlyOnceWith(101)
    })

    it('Card opens the detail: the card button keeps aria-current, not the link or the container', () => {
      render(<JobCard entry={COMMENT_JOB} variant="expanded" selected />)
      expect(cardButton()).toHaveAttribute('aria-current', 'true')
      expect(expandedCard()).not.toHaveAttribute('aria-current')
      expect(addressLink()).not.toHaveAttribute('aria-current')
    })

    it('the card button, the address link and the comment icon are the only controls, all siblings', () => {
      render(<JobCard entry={COMMENT_JOB} variant="expanded" />)
      const button = cardButton()
      const comment = commentButton()!
      expect(screen.getAllByRole('button')).toEqual([button, comment])
      expect(screen.getAllByRole('link')).toEqual([addressLink()])
      expect(within(button).queryByRole('link')).not.toBeInTheDocument()
      expect(within(button).queryByRole('button')).not.toBeInTheDocument()
      expect(expandedCard()).toContainElement(comment)
    })

    it.each([
      ['empty', ''],
      ['whitespace-only', '  \t '],
    ])('Job without address or crew: an %s address shows no address row', (_, address) => {
      render(<JobCard entry={{ ...JOB_2402, address }} variant="expanded" />)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      const card = expandedCard()
      // The crew list follows the button directly.
      expect(cardButton().nextElementSibling).toBe(within(card).getByRole('list'))
      expect(within(card).getAllByRole('listitem')).toHaveLength(5)
    })

    it('Job without address or crew: an empty crew shows "No crew assigned", outside the button', () => {
      render(<JobCard entry={{ ...JOB_2402, crew: [] }} variant="expanded" />)
      const card = expandedCard()
      expect(within(card).getByText('No crew assigned')).toBeVisible()
      expect(within(card).queryByRole('list')).not.toBeInTheDocument()
      expect(within(cardButton()).queryByText('No crew assigned')).not.toBeInTheDocument()
      // The address still shows, before it.
      expect(follows(addressLink(), within(card).getByText('No crew assigned'))).toBe(true)
    })

    it('Job without address or crew: no address row and "No crew assigned"', () => {
      render(<JobCard entry={makeEntry({ id: 1, address: '', crew: [] })} variant="expanded" />)
      const card = expandedCard()
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(within(card).getByText('No crew assigned')).toBeVisible()
      expect(cardButton().nextElementSibling).toBe(within(card).getByText('No crew assigned'))
    })

    it('Highlighted employee in all names: highlighted in place with " (you)", without reordering', () => {
      const { container } = render(<JobCard entry={JOB_2402} variant="expanded" highlightEmployeeId={4} />)
      const items = within(expandedCard()).getAllByRole('listitem')
      expect(items.map((item) => item.textContent)).toEqual([
        'Austin BrandtForeman',
        'Ben TranCarpenter',
        'Cara MendezLaborer',
        'Dan Kim (you)Laborer',
        'Eva LopezLaborer',
      ])
      expect(within(items[3]!).getByText(/\(you\)/)).toHaveClass('sr-only')
      expect(within(items[3]!).getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
      expect(container.querySelectorAll('.text-me-highlight')).toHaveLength(1)
      expect(screen.getAllByText(/\(you\)/)).toHaveLength(1)
    })

    it('highlights in place without " (you)" when highlightIsSelf is false', () => {
      render(<JobCard entry={JOB_2402} variant="expanded" highlightEmployeeId={4} highlightIsSelf={false} />)
      const items = within(expandedCard()).getAllByRole('listitem')
      expect(items[3]).toHaveTextContent(/^Dan KimLaborer$/)
      expect(within(items[3]!).getByText('Dan Kim').closest('.text-me-highlight')).not.toBeNull()
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    })

    it('highlights nothing when the employee is not in the crew', () => {
      const { container } = render(<JobCard entry={JOB_2402} variant="expanded" highlightEmployeeId={42} />)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
    })
  })

  describe('full variant (tablet/desktop grid column)', () => {
    /**
     * The button's name from its own content. jsdom loads no CSS, so the block-level parts are not
     * separated by spaces in its name computation (a browser reads "#2402 8:30 AM 5 employees
     * Henderson Remodel"); the E2E deep-link test checks the browser's name.
     */
    const FULL_NAME = /^#2402\s*8:30 AM\s*5\s*employees\s*Henderson Remodel$/

    /** The card container: the button's parent, which also holds the crew list after the button. */
    function fullCard() {
      const card = cardButton().parentElement
      if (!card) throw new Error('the full card has no container')
      return card
    }

    it('names the button by its own content (number, start time, crew count, name), without the crew', () => {
      render(<JobCard entry={JOB_2402} variant="full" />)
      const button = screen.getByRole('button', { name: FULL_NAME })
      expect(button).not.toHaveAttribute('aria-labelledby')
      for (const member of BIG_CREW) {
        expect(button).not.toHaveTextContent(member.name)
      }
    })

    it('keeps the crew list outside the button (a button holds no list)', () => {
      render(<JobCard entry={JOB_2402} variant="full" />)
      const button = cardButton()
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
      expect(within(cardButton()).queryByText('No crew assigned')).not.toBeInTheDocument()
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
