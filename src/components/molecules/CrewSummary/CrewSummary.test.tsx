import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CrewSummary } from './CrewSummary'

const FIVE = ['Ana R.', 'Ben T.', 'Cal M.', 'Dee K.', 'Eve L.']

describe('CrewSummary', () => {
  // Scenario: Large crew on a card -> the first names followed by "+N".
  it('Large crew on a card: shows the first 3 names and "+N" for the rest', () => {
    render(<CrewSummary names={FIVE} />)
    expect(screen.getByText('Ana R., Ben T., Cal M.')).toBeInTheDocument()
    expect(screen.queryByText(/Dee K\./)).not.toBeInTheDocument()
    expect(screen.queryByText(/Eve L\./)).not.toBeInTheDocument()

    const plus = screen.getByText('+2')
    expect(plus).toHaveAttribute('aria-hidden', 'true')
    const more = screen.getByText('and 2 more')
    expect(more).toHaveClass('sr-only')
  })

  it('respects a custom max', () => {
    render(<CrewSummary names={FIVE} max={2} />)
    expect(screen.getByText('Ana R., Ben T.')).toBeInTheDocument()
    expect(screen.queryByText(/Cal M\./)).not.toBeInTheDocument()
    expect(screen.getByText('+3')).toBeInTheDocument()
    expect(screen.getByText('and 3 more')).toBeInTheDocument()
  })

  it.each([
    ['exactly max', ['Ana R.', 'Ben T.', 'Cal M.'], 'Ana R., Ben T., Cal M.'],
    ['below max', ['Ana R.', 'Ben T.'], 'Ana R., Ben T.'],
    ['a single name', ['Ana R.'], 'Ana R.'],
  ])('shows every name and no "+N" with %s', (_, names, text) => {
    const { container } = render(<CrewSummary names={names} />)
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument()
    expect(screen.queryByText(/more/)).not.toBeInTheDocument()
    expect(container).toHaveTextContent(new RegExp(`^${text.replace(/\./g, '\\.')}$`))
  })

  // Scenario: No crew assigned.
  it('shows "No crew assigned" for an empty crew', () => {
    render(<CrewSummary names={[]} />)
    expect(screen.getByText('No crew assigned')).toBeInTheDocument()
    expect(screen.queryByText(/^\+\d+$/)).not.toBeInTheDocument()
  })

  it('shows a custom emptyLabel', () => {
    render(<CrewSummary names={[]} emptyLabel="Nobody yet" />)
    expect(screen.getByText('Nobody yet')).toBeInTheDocument()
    expect(screen.queryByText('No crew assigned')).not.toBeInTheDocument()
  })

  // my-schedule: Highlight the chosen employee (not by color alone).
  describe('highlightedIndex', () => {
    it.each([
      [0, 'Ana R.'],
      [1, 'Ben T.'],
      [2, 'Cal M.'],
    ])('highlights the visible name at index %i with a visually hidden " (you)"', (index, name) => {
      const { container } = render(<CrewSummary names={FIVE} highlightedIndex={index} />)
      const highlighted = screen.getByText(name)
      expect(highlighted).toHaveTextContent(new RegExp(`^${name.replace(/\./g, '\\.')} \\(you\\)$`))
      const you = screen.getByText(/\(you\)/)
      expect(you).toHaveClass('sr-only')
      expect(highlighted).toContainElement(you)
      // The highlight color has no ARIA equivalent, so the class is the behavior.
      expect(highlighted).toHaveClass('text-me-highlight')
      expect(screen.getAllByText(/\(you\)/)).toHaveLength(1)
      // The other names, the order and the "+N" are unchanged.
      const expected = ['Ana R.', 'Ben T.', 'Cal M.']
      expected[index] = `${name} (you)`
      expect(container).toHaveTextContent(`${expected.join(', ')} +2and 2 more`)
    })

    it.each([3, 4])('shows no highlight when index %i is inside "+N"', (index) => {
      const { container } = render(<CrewSummary names={FIVE} highlightedIndex={index} />)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(screen.getByText('Ana R., Ben T., Cal M.')).toBeInTheDocument()
      expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
      expect(screen.getByText('+2')).toBeInTheDocument()
    })

    it.each([
      ['a negative index', -1],
      ['an index past the end', 99],
    ])('shows no highlight for %s', (_, index) => {
      const { container } = render(<CrewSummary names={FIVE} highlightedIndex={index} />)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
    })

    it('without the prop, the output is unchanged (the names stay a single text node)', () => {
      const plain = render(<CrewSummary names={FIVE} />)
      const plainHtml = plain.container.innerHTML
      plain.unmount()

      const undefinedIndex = render(<CrewSummary names={FIVE} highlightedIndex={undefined} />)
      expect(undefinedIndex.container.innerHTML).toBe(plainHtml)
      expect(screen.getByText('Ana R., Ben T., Cal M.')).toBeInTheDocument()
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(undefinedIndex.container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
    })

    // Employee filter for someone else: highlighted, but not "you".
    it('keeps the highlight color but adds no " (you)" when highlightIsSelf is false', () => {
      const { container } = render(<CrewSummary names={FIVE} highlightedIndex={1} highlightIsSelf={false} />)
      const highlighted = screen.getByText('Ben T.')
      expect(highlighted).toHaveTextContent(/^Ben T\.$/)
      expect(highlighted).toHaveClass('text-me-highlight')
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(container).toHaveTextContent('Ana R., Ben T., Cal M. +2and 2 more')
    })

    it('adds no " (you)" without a highlighted index, even with highlightIsSelf', () => {
      const { container } = render(<CrewSummary names={FIVE} highlightIsSelf />)
      expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
      expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
    })

    it('highlights a name in a crew that fits without "+N"', () => {
      const { container } = render(<CrewSummary names={['Ana R.', 'Ben T.']} highlightedIndex={1} />)
      expect(screen.getByText('Ben T.')).toHaveTextContent(/^Ben T\. \(you\)$/)
      expect(container).toHaveTextContent(/^Ana R\., Ben T\. \(you\)$/)
    })
  })
})
