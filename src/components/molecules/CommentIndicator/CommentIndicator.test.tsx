import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CommentIndicator } from './CommentIndicator'

/**
 * CommentIndicator molecule (change day-view-all-names-and-comments, design.md Decision 7), spec
 * "Comment indicator on job cards".
 */

const COMMENT = 'Demo the kitchen cabinets. Dumpster arrives at 10 AM.'
const MULTI_LINE = 'Concrete pour for the upper deck.\nArrive by 6:15.\n- Confirm the rebar inspection'
const LONG = Array.from({ length: 30 }, (_, index) => `Line ${index + 1} of the site notes.`).join('\n')

/** Every class of the element and its descendants. */
function allClasses(root: Element): string[] {
  return [root, ...root.querySelectorAll('*')].flatMap((element) => [...element.classList])
}

describe('CommentIndicator', () => {
  describe('Job without a comment', () => {
    it.each([
      ['empty', ''],
      ['whitespace-only', '   '],
      ['whitespace with line breaks and tabs', ' \n\t \n '],
    ])('renders nothing for an %s comment', (_, comment) => {
      const { container } = render(<CommentIndicator comment={comment} />)
      expect(container).toBeEmptyDOMElement()
      expect(screen.queryByRole('button', { name: 'Show comment' })).not.toBeInTheDocument()
    })
  })

  describe('Job with a comment', () => {
    it('shows a button named "Show comment" that announces a popup and starts collapsed', () => {
      render(<CommentIndicator comment={COMMENT} />)
      const button = screen.getByRole('button', { name: 'Show comment' })
      expect(button).toHaveAttribute('type', 'button')
      expect(button).toHaveAttribute('aria-haspopup', 'dialog')
      expect(button).toHaveAttribute('aria-expanded', 'false')
      // Icon only: nothing visible is read besides the label.
      expect(button).toHaveTextContent(/^$/)
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Color and motion have no ARIA equivalent: the classes are the behavior.
    it('is red and pulses: the button is accent-colored, with a halo that animates (motion-safe)', () => {
      render(<CommentIndicator comment={COMMENT} />)
      const button = screen.getByRole('button', { name: 'Show comment' })
      expect(button).toHaveClass('text-accent')
      const halo = button.querySelector('[class*="animate-comment-pulse"]')
      expect(halo).not.toBeNull()
      expect(halo).toHaveAttribute('aria-hidden', 'true')
      expect(halo).toHaveClass('motion-safe:animate-comment-pulse', 'bg-accent/30', 'pointer-events-none')
      expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    })

    it('keeps the caller className on the button', () => {
      render(<CommentIndicator comment={COMMENT} className="extra" />)
      expect(screen.getByRole('button', { name: 'Show comment' })).toHaveClass('extra', 'text-accent')
    })
  })

  // jsdom cannot evaluate prefers-reduced-motion, so the check is that every animation is gated by it.
  describe('Reduced motion', () => {
    it('animates only under motion-safe:, and hides the halo under motion-reduce:, so the icon stays red and still', () => {
      render(<CommentIndicator comment={COMMENT} />)
      const button = screen.getByRole('button', { name: 'Show comment' })
      const animations = allClasses(button).filter((name) => name.includes('animate-'))
      expect(animations.length).toBeGreaterThan(0)
      for (const name of animations) expect(name).toMatch(/^motion-safe:/)
      const halo = button.querySelector('[class*="animate-comment-pulse"]')
      expect(halo).toHaveClass('motion-reduce:hidden')
      // The color does not depend on motion.
      expect(button).toHaveClass('text-accent')
      expect(allClasses(button).filter((name) => name.startsWith('motion-reduce:') && name.includes('text-'))).toEqual([])
    })
  })

  describe('Reading the comment', () => {
    it('the button opens a popover named "Comment" with the full comment', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={COMMENT} />)
      const button = screen.getByRole('button', { name: 'Show comment' })
      await user.click(button)

      const popover = screen.getByRole('dialog', { name: 'Comment' })
      expect(popover).toHaveTextContent(COMMENT)
      expect(button).toHaveAttribute('aria-expanded', 'true')
    })

    it('keeps the line breaks of a multi-line comment', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={MULTI_LINE} />)
      await user.click(screen.getByRole('button', { name: 'Show comment' }))

      const popover = screen.getByRole('dialog', { name: 'Comment' })
      const text = popover.querySelector('p')!
      expect(text.textContent).toBe(MULTI_LINE)
      // jsdom does not render white space: `whitespace-pre-line` is what keeps the breaks on screen.
      expect(text).toHaveClass('whitespace-pre-line')
    })

    it('shows a long comment in full, scrolling inside the popover', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={LONG} />)
      await user.click(screen.getByRole('button', { name: 'Show comment' }))

      const popover = screen.getByRole('dialog', { name: 'Comment' })
      expect(popover.querySelector('p')!.textContent).toBe(LONG)
      expect(popover).toHaveClass('max-h-60', 'overflow-y-auto')
    })

    it('shows the comment without its surrounding white space', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={`  \n${COMMENT}\n  `} />)
      await user.click(screen.getByRole('button', { name: 'Show comment' }))
      expect(screen.getByRole('dialog', { name: 'Comment' }).querySelector('p')!.textContent).toBe(COMMENT)
    })

    it('opens from the keyboard (Tab to the button, then Enter)', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={COMMENT} />)
      await user.tab()
      expect(screen.getByRole('button', { name: 'Show comment' })).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(screen.getByRole('dialog', { name: 'Comment' })).toHaveTextContent(COMMENT)
    })
  })

  describe('Closing the comment', () => {
    it('Escape closes the popover and focus returns to the button', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={COMMENT} />)
      const button = screen.getByRole('button', { name: 'Show comment' })
      await user.click(button)
      expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()

      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(button).toHaveAttribute('aria-expanded', 'false')
      await waitFor(() => expect(button).toHaveFocus())
    })

    it('a tap outside closes the popover and focus returns to the button', async () => {
      const user = userEvent.setup()
      render(<CommentIndicator comment={COMMENT} />)
      const button = screen.getByRole('button', { name: 'Show comment' })
      await user.click(button)

      // The modal popover makes the page inert: a browser targets the outside tap at <html>.
      await user.click(document.documentElement)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(button).toHaveFocus())
    })
  })
})
