import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Icon, type IconName } from './Icon'

const ALL_ICONS: IconName[] = [
  'clock',
  'pin',
  'users',
  'calendar',
  'chevron-left',
  'chevron-right',
  'close',
  'user',
  'inbox',
  'search',
  'alert',
]

describe('Icon', () => {
  it('is decorative (aria-hidden, no role) when no label is given', () => {
    const { container } = render(<Icon name="clock" />)
    const svg = container.querySelector('svg')

    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).not.toHaveAttribute('role')
    expect(svg).not.toHaveAttribute('aria-label')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })

  it('is an image named by `label` when a label is given', () => {
    render(<Icon name="alert" label="Error" />)
    const img = screen.getByRole('img', { name: 'Error' })

    expect(img).toHaveAttribute('aria-label', 'Error')
    expect(img).not.toHaveAttribute('aria-hidden')
  })

  it('is not focusable', () => {
    const { container } = render(<Icon name="clock" />)
    expect(container.querySelector('svg')).toHaveAttribute('focusable', 'false')
  })

  it('defaults to 16px and accepts a custom size', () => {
    const { container, rerender } = render(<Icon name="clock" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('width', '16')
    expect(svg).toHaveAttribute('height', '16')

    rerender(<Icon name="clock" size={24} />)
    expect(svg).toHaveAttribute('width', '24')
    expect(svg).toHaveAttribute('height', '24')
  })

  it('uses the shared 24-unit stroke style that inherits the text color', () => {
    const { container } = render(<Icon name="clock" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
    expect(svg).toHaveAttribute('stroke', 'currentColor')
    expect(svg).toHaveAttribute('fill', 'none')
  })

  it.each(ALL_ICONS)('renders drawing content for "%s"', (name) => {
    const { container } = render(<Icon name={name} />)
    const svg = container.querySelector('svg')
    expect(svg?.childElementCount).toBeGreaterThan(0)
  })

  it('renders different paths for different names', () => {
    const { container: left } = render(<Icon name="chevron-left" />)
    const { container: right } = render(<Icon name="chevron-right" />)
    expect(left.querySelector('svg')?.innerHTML).not.toBe(right.querySelector('svg')?.innerHTML)
  })
})
