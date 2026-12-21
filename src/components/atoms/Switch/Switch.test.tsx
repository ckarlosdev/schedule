import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Switch } from './Switch'

/** change day-view-all-names-and-comments, design.md Decision 1: the "All names" switch. */
describe('Switch', () => {
  function setup(checked: boolean) {
    const onCheckedChange = vi.fn()
    render(<Switch label="All names" checked={checked} onCheckedChange={onCheckedChange} />)
    return { onCheckedChange, user: userEvent.setup() }
  }

  it('is a switch named by its visible label', () => {
    setup(true)
    const control = screen.getByRole('switch', { name: 'All names' })
    expect(control.tagName).toBe('BUTTON')
    expect(control).toHaveAttribute('type', 'button')
    // The visible label is the accessible name: no aria-label hides it.
    expect(control).not.toHaveAttribute('aria-label')
    expect(screen.getByText('All names')).toBeVisible()
    expect(control).toContainElement(screen.getByText('All names'))
  })

  it.each([
    [true, 'true'],
    [false, 'false'],
  ])('checked=%s sets aria-checked="%s"', (checked, value) => {
    setup(checked)
    const control = screen.getByRole('switch', { name: 'All names' })
    expect(control).toHaveAttribute('aria-checked', value)
    if (checked) expect(control).toBeChecked()
    else expect(control).not.toBeChecked()
  })

  it('the track is decorative: the label is the only text read', () => {
    setup(true)
    const control = screen.getByRole('switch', { name: 'All names' })
    expect(control).toHaveAccessibleName('All names')
    expect(control.querySelector('[aria-hidden="true"]')).not.toBeNull()
  })

  it.each([
    [true, false],
    [false, true],
  ])('a click when checked=%s calls onCheckedChange(%s) once', async (checked, next) => {
    const { onCheckedChange, user } = setup(checked)
    await user.click(screen.getByRole('switch', { name: 'All names' }))
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(next)
  })

  it.each([
    ['Space', ' '],
    ['Enter', '{Enter}'],
  ])('%s toggles it from the keyboard, both ways', async (_, key) => {
    const onCheckedChange = vi.fn()
    const user = userEvent.setup()
    const { rerender } = render(<Switch label="All names" checked onCheckedChange={onCheckedChange} />)
    await user.tab()
    expect(screen.getByRole('switch', { name: 'All names' })).toHaveFocus()

    await user.keyboard(key)
    expect(onCheckedChange).toHaveBeenCalledExactlyOnceWith(false)

    rerender(<Switch label="All names" checked={false} onCheckedChange={onCheckedChange} />)
    await user.keyboard(key)
    expect(onCheckedChange).toHaveBeenCalledTimes(2)
    expect(onCheckedChange).toHaveBeenLastCalledWith(true)
  })

  it('is controlled: it does not change state on its own', async () => {
    const { user } = setup(true)
    const control = screen.getByRole('switch', { name: 'All names' })
    await user.click(control)
    expect(control).toHaveAttribute('aria-checked', 'true')
  })

  // The colors have no ARIA equivalent: the classes are the behavior.
  it('the track is accent red when on and surface-3 when off', () => {
    const { rerender } = render(<Switch label="All names" checked onCheckedChange={() => {}} />)
    const track = () => screen.getByRole('switch').querySelector('[aria-hidden="true"]')!
    expect(track()).toHaveClass('bg-accent')
    expect(track()).not.toHaveClass('bg-surface-3')
    rerender(<Switch label="All names" checked={false} onCheckedChange={() => {}} />)
    expect(track()).toHaveClass('bg-surface-3')
    expect(track()).not.toHaveClass('bg-accent')
  })

  it('has a 44px hit area and keeps the caller className', () => {
    render(<Switch label="All names" checked onCheckedChange={() => {}} className="extra" />)
    expect(screen.getByRole('switch')).toHaveClass('min-h-11', 'extra')
  })
})
