import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { IconButton } from './IconButton'

const glyph = <svg aria-hidden="true" data-testid="glyph" />

describe('IconButton', () => {
  it('uses `label` as the accessible name', () => {
    render(<IconButton label="Next week">{glyph}</IconButton>)
    const button = screen.getByRole('button', { name: 'Next week' })
    expect(button).toHaveAttribute('aria-label', 'Next week')
    expect(button).toContainElement(screen.getByTestId('glyph'))
  })

  it('is type="button" by default', () => {
    render(<IconButton label="Next week">{glyph}</IconButton>)
    expect(screen.getByRole('button', { name: 'Next week' })).toHaveAttribute('type', 'button')
  })

  it('calls onClick when clicked', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <IconButton label="Next week" onClick={onClick}>
        {glyph}
      </IconButton>,
    )

    await user.click(screen.getByRole('button', { name: 'Next week' }))

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('does not call onClick when disabled', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <IconButton label="Next week" disabled onClick={onClick}>
        {glyph}
      </IconButton>,
    )
    const button = screen.getByRole('button', { name: 'Next week' })

    expect(button).toBeDisabled()
    await user.click(button)

    expect(onClick).not.toHaveBeenCalled()
  })

  it('is reachable with Tab and activated with Enter', async () => {
    const user = userEvent.setup()
    const onClick = vi.fn()
    render(
      <IconButton label="Next week" onClick={onClick}>
        {glyph}
      </IconButton>,
    )

    await user.tab()
    expect(screen.getByRole('button', { name: 'Next week' })).toHaveFocus()
    await user.keyboard('{Enter}')

    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('defaults to the md size: a bordered 44px square', () => {
    render(<IconButton label="Next week">{glyph}</IconButton>)
    const button = screen.getByRole('button', { name: 'Next week' })
    expect(button).toHaveClass('size-11', 'border')
    expect(button).not.toHaveClass('size-7')
  })

  it('sm size is a 28px circle with a ::before hit-area extender', () => {
    render(
      <IconButton label="Clear filter" size="sm">
        {glyph}
      </IconButton>,
    )
    const button = screen.getByRole('button', { name: 'Clear filter' })
    expect(button).toHaveClass('size-7', 'rounded-full', 'relative', 'before:absolute', 'before:-inset-2')
    expect(button).not.toHaveClass('size-11')
  })

  it.each([
    ['md', 'default', 'bg-surface-2'],
    ['md', 'ghost', 'bg-transparent'],
    ['sm', 'default', 'bg-surface-2'],
    ['sm', 'ghost', 'bg-transparent'],
  ] as const)('size %s applies the %s variant background', (size, variant, expectedClass) => {
    render(
      <IconButton label="Action" size={size} variant={variant}>
        {glyph}
      </IconButton>,
    )
    expect(screen.getByRole('button', { name: 'Action' })).toHaveClass(expectedClass)
  })
})
