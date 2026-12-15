import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { AppShell } from './AppShell'

/**
 * A header slot like the AppHeader organism's: a `<header>` (banner) with a level-one heading. The
 * heading's markup is AppHeader's concern (tested there); here it only needs a stable name.
 */
const BRAND = 'HM Brandt Demolition Schedule'

function renderShell() {
  return render(
    <AppShell
      header={
        <header>
          <h1>{BRAND}</h1>
        </header>
      }
    >
      <p>Week content</p>
    </AppShell>,
  )
}

describe('AppShell', () => {
  it('renders the header slot inside the sticky header container', () => {
    renderShell()
    const header = screen.getByRole('banner')
    expect(header).toContainElement(screen.getByRole('heading', { name: BRAND }))
    // Stickiness has no ARIA equivalent: the sticky classes are the behavior under test.
    const stickyContainer = header.parentElement
    expect(stickyContainer).toHaveClass('sticky', 'top-0', 'z-20')
  })

  it('renders children inside the main landmark', () => {
    renderShell()
    expect(screen.getByRole('main')).toContainElement(screen.getByText('Week content'))
  })

  it('keeps the header content out of main', () => {
    renderShell()
    const main = screen.getByRole('main')
    expect(main).not.toContainElement(screen.getByRole('banner'))
    expect(main).not.toContainElement(screen.getByRole('heading', { name: BRAND }))
  })

  it('renders the header container before main', () => {
    renderShell()
    const stickyContainer = screen.getByRole('banner').parentElement as HTMLElement
    const main = screen.getByRole('main')
    expect(stickyContainer.nextElementSibling).toBe(main)
  })

  it('puts an aria-hidden top safe-area strip above the header slot', () => {
    renderShell()
    const header = screen.getByRole('banner')
    const stickyContainer = header.parentElement as HTMLElement
    const strip = stickyContainer.firstElementChild as HTMLElement
    expect(strip).not.toBe(header)
    expect(strip).toHaveAttribute('aria-hidden', 'true')
    expect(strip).toBeEmptyDOMElement()
    expect(strip.nextElementSibling).toBe(header)
  })

  it('renders exactly one main landmark', () => {
    renderShell()
    expect(screen.getAllByRole('main')).toHaveLength(1)
  })
})
