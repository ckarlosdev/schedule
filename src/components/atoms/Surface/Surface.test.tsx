import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Surface, type SurfaceLevel } from './Surface'

describe('Surface', () => {
  it('renders a div at level 1 with no border by default', () => {
    render(<Surface data-testid="surface">Content</Surface>)
    const surface = screen.getByTestId('surface')
    expect(surface.tagName).toBe('DIV')
    expect(surface).toHaveTextContent('Content')
    expect(surface).toHaveClass('bg-surface')
    expect(surface).not.toHaveClass('border')
  })

  it.each<[SurfaceLevel, string]>([
    [1, 'bg-surface'],
    [2, 'bg-surface-2'],
    [3, 'bg-surface-3'],
  ])('level %s uses its background', (level, expectedClass) => {
    render(<Surface data-testid="surface" level={level} />)
    expect(screen.getByTestId('surface')).toHaveClass(expectedClass)
  })

  it('`bordered` adds a solid border', () => {
    render(<Surface data-testid="surface" bordered />)
    const surface = screen.getByTestId('surface')
    expect(surface).toHaveClass('border', 'border-border')
    expect(surface).not.toHaveClass('border-dashed')
  })

  it('`dashed` adds a dashed border', () => {
    render(<Surface data-testid="surface" dashed />)
    expect(screen.getByTestId('surface')).toHaveClass('border', 'border-dashed')
  })

  it('`dashed` takes precedence over `bordered`', () => {
    render(<Surface data-testid="surface" bordered dashed />)
    expect(screen.getByTestId('surface')).toHaveClass('border-dashed')
  })

  it.each([
    ['section', 'region'],
    ['article', 'article'],
    ['ul', 'list'],
  ] as const)('`as="%s"` renders that element (role %s)', (as, role) => {
    render(
      <Surface as={as} aria-label="Panel">
        {as === 'ul' ? <li>Item</li> : 'Content'}
      </Surface>,
    )
    expect(screen.getByRole(role, { name: 'Panel' }).tagName).toBe(as.toUpperCase())
  })

  it('keeps the caller className and passes HTML attributes through', () => {
    render(<Surface data-testid="surface" className="extra" id="s1" />)
    const surface = screen.getByTestId('surface')
    expect(surface).toHaveClass('extra', 'rounded-card')
    expect(surface).toHaveAttribute('id', 's1')
  })
})
