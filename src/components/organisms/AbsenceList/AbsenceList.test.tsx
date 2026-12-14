import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MONDAY_ABSENCES, makeAbsenceEntry } from '../../../test/scheduleData'
import { AbsenceList } from './AbsenceList'

describe('AbsenceList', () => {
  describe.each([false, true])('compact: %s', (compact) => {
    // Scenario: Opening a day -> each absence with the employee name, absence type and comment.
    it('Opening a day: lists each absence under "Absent (N)" with name, type and comment', () => {
      render(<AbsenceList absences={MONDAY_ABSENCES} compact={compact} />)
      expect(screen.getByRole('heading', { level: 3, name: 'Absent (2)' })).toBeInTheDocument()
      const list = screen.getByRole('list', { name: 'Absent (2)' })
      const items = within(list).getAllByRole('listitem')
      expect(items).toHaveLength(2)

      expect(within(items[0]!).getByText('Hank Lee')).toBeInTheDocument()
      expect(within(items[0]!).getByText('Vacation')).toBeInTheDocument()
      expect(within(items[0]!).getByText('Back on Thursday')).toBeInTheDocument()

      expect(within(items[1]!).getByText('Ivy Moss')).toBeInTheDocument()
      expect(within(items[1]!).getByText('Sick')).toBeInTheDocument()
    })

    // Empty absence comment: nothing beyond the name and the type.
    it('hides an empty or whitespace-only comment', () => {
      const absences = [
        makeAbsenceEntry({ id: 1, employeeId: 1, employeeName: 'Ivy Moss', type: 'Sick', comment: '' }),
        makeAbsenceEntry({ id: 2, employeeId: 2, employeeName: 'Jo Park', type: 'Off', comment: '  \n ' }),
      ]
      render(<AbsenceList absences={absences} compact={compact} />)
      const items = within(screen.getByRole('list', { name: 'Absent (2)' })).getAllByRole('listitem')
      expect(items[0]).toHaveTextContent(/^Ivy MossSick$/)
      expect(items[1]).toHaveTextContent(/^Jo ParkOff$/)
      expect(items[0]!.querySelector('p')).toBeNull()
      expect(items[1]!.querySelector('p')).toBeNull()
    })
  })

  it('counts a single absence as "Absent (1)"', () => {
    render(<AbsenceList absences={MONDAY_ABSENCES.slice(0, 1)} />)
    expect(within(screen.getByRole('list', { name: 'Absent (1)' })).getAllByRole('listitem')).toHaveLength(1)
  })

  it('renders nothing for an empty array', () => {
    const { container } = render(<AbsenceList absences={[]} />)
    expect(container).toBeEmptyDOMElement()
  })

  // my-schedule: Highlight the chosen employee in absences.
  it('highlights the chosen employee with a visually hidden " (you)"', () => {
    render(<AbsenceList absences={MONDAY_ABSENCES} highlightEmployeeId={9} />)
    const items = within(screen.getByRole('list', { name: 'Absent (2)' })).getAllByRole('listitem')
    const name = within(items[1]!).getByText('Ivy Moss')
    expect(name).toHaveTextContent(/^Ivy Moss \(you\)$/)
    expect(within(name).getByText(/\(you\)/)).toHaveClass('sr-only')
    expect(name).toHaveClass('text-me-highlight')

    expect(items[0]).not.toHaveTextContent('(you)')
    expect(within(items[0]!).getByText('Hank Lee')).not.toHaveClass('text-me-highlight')
  })

  // Employee filter for someone else: highlighted, but not "you".
  it('highlights the employee without " (you)" when highlightIsSelf is false', () => {
    render(<AbsenceList absences={MONDAY_ABSENCES} highlightEmployeeId={9} highlightIsSelf={false} />)
    const name = screen.getByText('Ivy Moss')
    expect(name).toHaveTextContent(/^Ivy Moss$/)
    expect(name).toHaveClass('text-me-highlight')
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
  })

  it.each([
    ['not absent', 42],
    ['null', null],
  ])('highlights nothing when the chosen employee is %s', (_, employeeId) => {
    const { container } = render(<AbsenceList absences={MONDAY_ABSENCES} highlightEmployeeId={employeeId} />)
    expect(screen.queryByText(/\(you\)/)).not.toBeInTheDocument()
    expect(container.querySelector('.text-me-highlight')).not.toBeInTheDocument()
  })
})
