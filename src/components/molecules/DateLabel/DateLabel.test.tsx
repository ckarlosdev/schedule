import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DateLabel } from './DateLabel'

describe('DateLabel', () => {
  it('renders the weekday uppercased and the day number', () => {
    render(<DateLabel weekday="mon" day={14} />)
    expect(screen.getByText('MON')).toBeInTheDocument()
    expect(screen.queryByText('mon')).not.toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
  })

  it.each(['stacked', 'row'] as const)('has no "Today" badge when not today (%s layout)', (layout) => {
    render(<DateLabel weekday="Mon" day={14} layout={layout} />)
    expect(screen.queryByText('Today')).not.toBeInTheDocument()
  })

  // Scenario: Today is highlighted -> today's day is labeled "Today".
  it.each(['stacked', 'row'] as const)('Today is highlighted: shows a "Today" badge (%s layout)', (layout) => {
    render(<DateLabel weekday="Mon" day={14} isToday layout={layout} />)
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByText('MON')).toBeInTheDocument()
    expect(screen.getByText('14')).toBeInTheDocument()
  })

  // The highlight color has no ARIA equivalent (the "Today" badge is the accessible cue): the class
  // is the behavior.
  it('Today is highlighted: uses the today color for the weekday and the day only when today', () => {
    const { rerender } = render(<DateLabel weekday="Mon" day={14} />)
    expect(screen.getByText('MON')).not.toHaveClass('text-today')
    expect(screen.getByText('14')).not.toHaveClass('text-today')

    rerender(<DateLabel weekday="Mon" day={14} isToday />)
    expect(screen.getByText('MON')).toHaveClass('text-today')
    expect(screen.getByText('14')).toHaveClass('text-today')
  })

  it('accepts the day as a string', () => {
    render(<DateLabel weekday="Sat" day="05" />)
    expect(screen.getByText('05')).toBeInTheDocument()
  })
})
