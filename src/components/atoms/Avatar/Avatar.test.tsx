import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { describe, expect, it } from 'vitest'
import { Avatar } from './Avatar'

function renderAvatar(ui: ReactElement) {
  const { container } = render(ui)
  const avatar = container.firstElementChild as HTMLElement
  return avatar
}

describe('Avatar', () => {
  it.each([
    ['Austin Brandt', 'AB'],
    ['austin brandt', 'AB'],
    ['Maria José de la Cruz', 'MC'],
    ['Cher', 'C'],
    ['  Austin   Brandt  ', 'AB'],
  ])('shows the initials of "%s" as "%s"', (name, initials) => {
    const avatar = renderAvatar(<Avatar name={name} />)
    expect(avatar).toHaveTextContent(new RegExp(`^${initials}$`))
    expect(avatar.querySelector('svg')).toBeNull()
  })

  it('never shows more than two initials', () => {
    const avatar = renderAvatar(<Avatar name="Ana Beatriz Carla Diaz" />)
    expect(avatar.textContent).toHaveLength(2)
  })

  it.each([
    ['no name', undefined],
    ['an empty name', ''],
    ['a blank name', '   '],
  ])('shows the user icon with %s', (_label, name) => {
    const avatar = renderAvatar(<Avatar name={name} />)
    expect(avatar.querySelector('svg')).not.toBeNull()
    expect(avatar).toHaveTextContent(/^$/)
  })

  it('is always hidden from assistive tech', () => {
    const withName = renderAvatar(<Avatar name="Austin Brandt" />)
    expect(withName).toHaveAttribute('aria-hidden', 'true')

    const withoutName = renderAvatar(<Avatar />)
    expect(withoutName).toHaveAttribute('aria-hidden', 'true')
  })

  // The highlight has no ARIA equivalent (the avatar is aria-hidden): the class is the behavior.
  it('uses the neutral style by default', () => {
    const avatar = renderAvatar(<Avatar name="Austin Brandt" />)
    expect(avatar).toHaveClass('bg-surface-3', 'text-muted')
    expect(avatar).not.toHaveClass('text-me-highlight')
  })

  it('uses the me-highlight style when `highlighted`', () => {
    const avatar = renderAvatar(<Avatar name="Austin Brandt" highlighted />)
    expect(avatar).toHaveClass('bg-me-highlight-soft', 'text-me-highlight')
    expect(avatar).not.toHaveClass('bg-surface-3')
  })

  it('keeps the caller className', () => {
    const avatar = renderAvatar(<Avatar name="Austin Brandt" className="extra" />)
    expect(avatar).toHaveClass('extra')
  })
})
