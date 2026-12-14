import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Text } from './Text'

describe('Text', () => {
  it('renders a paragraph with the body variant by default', () => {
    render(<Text>Hello</Text>)
    const el = screen.getByText('Hello')
    expect(el.tagName).toBe('P')
    expect(el).toHaveClass('text-sm')
  })

  it('title variant renders a level-2 heading by default', () => {
    render(<Text variant="title">Week of Nov 29</Text>)
    expect(screen.getByRole('heading', { level: 2, name: 'Week of Nov 29' })).toBeInTheDocument()
  })

  it.each(['body', 'caption', 'muted'] as const)('%s variant renders a <p> by default', (variant) => {
    render(<Text variant={variant}>Content</Text>)
    expect(screen.getByText('Content').tagName).toBe('P')
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })

  it('`as` overrides the element of a title', () => {
    render(
      <Text variant="title" as="h1">
        Schedule
      </Text>,
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Schedule' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument()
  })

  it.each([
    ['span', 'SPAN'],
    ['div', 'DIV'],
    ['h3', 'H3'],
  ] as const)('`as="%s"` renders a <%s>', (as, tag) => {
    render(
      <Text variant="muted" as={as}>
        Content
      </Text>,
    )
    expect(screen.getByText('Content').tagName).toBe(tag)
  })

  it.each([
    ['title', 'font-bold'],
    ['body', 'text-sm'],
    ['caption', 'uppercase'],
    ['muted', 'text-muted'],
  ] as const)('%s variant has its own style', (variant, expectedClass) => {
    render(<Text variant={variant}>Content</Text>)
    expect(screen.getByText('Content')).toHaveClass(expectedClass)
  })

  it('keeps the caller className and passes HTML attributes through', () => {
    render(
      <Text className="extra" id="t1">
        Content
      </Text>,
    )
    const el = screen.getByText('Content')
    expect(el).toHaveClass('extra')
    expect(el).toHaveAttribute('id', 't1')
  })
})
