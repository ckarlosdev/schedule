import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { PointerEventsCheckLevel } from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Popover } from './Popover'

/**
 * Popover atom (change day-view-all-names-and-comments, design.md Decision 6): a modal Radix
 * popover anchored to its trigger. Backs the "Closing the comment" scenario: an outside tap or
 * Escape closes it, and the view behind is unchanged.
 */

/** A trigger and a control behind the popover, as a page would have them. */
function setup(content = 'Gate code 4512.') {
  const onBehind = vi.fn()
  const view = render(
    <>
      <button type="button" onClick={onBehind}>
        Behind
      </button>
      <Popover label="Comment" trigger={<button type="button">Open</button>}>
        <p>{content}</p>
      </Popover>
    </>,
  )
  return { ...view, onBehind }
}

describe('Popover', () => {
  it('renders only the trigger while closed', () => {
    setup()
    expect(screen.getByRole('button', { name: 'Open' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Gate code 4512.')).not.toBeInTheDocument()
  })

  it('opens on the trigger: the content is named by `label` and holds the children', async () => {
    const user = userEvent.setup()
    setup()
    const trigger = screen.getByRole('button', { name: 'Open' })
    await user.click(trigger)

    const content = screen.getByRole('dialog', { name: 'Comment' })
    expect(content).toHaveTextContent('Gate code 4512.')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(trigger).toHaveAttribute('aria-controls', content.id)
  })

  it('opens from the keyboard (Enter on the focused trigger)', async () => {
    const user = userEvent.setup()
    setup()
    screen.getByRole('button', { name: 'Open' }).focus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()
  })

  it('Escape closes it and focus returns to the trigger', async () => {
    const user = userEvent.setup()
    const { onBehind } = setup()
    const trigger = screen.getByRole('button', { name: 'Open' })
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(onBehind).not.toHaveBeenCalled()
  })

  it('while open, the element behind cannot be clicked (modal: the page receives no pointer events)', async () => {
    const user = userEvent.setup()
    const { onBehind } = setup()
    await user.click(screen.getByRole('button', { name: 'Open' }))
    // The modal popover hides the rest of the page from assistive technology, hence `hidden`.
    const behind = screen.getByRole('button', { name: 'Behind', hidden: true })

    // user-event refuses, like a browser, to press an element that has or inherits pointer-events: none.
    await expect(user.click(behind)).rejects.toThrow(/pointer-events: none/)
    expect(onBehind).not.toHaveBeenCalled()
  })

  it('an outside tap closes it without activating the element behind; focus returns to the trigger', async () => {
    const user = userEvent.setup()
    const { onBehind } = setup()
    const trigger = screen.getByRole('button', { name: 'Open' })
    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()

    // With the page inert (pointer-events: none on <body>), a browser targets an outside tap at
    // <html>, never at the control behind. Radix closes the popover on that press and click.
    await user.click(document.documentElement)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onBehind).not.toHaveBeenCalled()
    await waitFor(() => expect(trigger).toHaveFocus())
    // Once closed, the page takes pointer events again.
    await user.click(screen.getByRole('button', { name: 'Behind' }))
    expect(onBehind).toHaveBeenCalledTimes(1)
  })

  it('an outside pointer down on the page closes it (primary press and release)', async () => {
    // The check is off only so the press can be aimed at the inert page, as a touch screen reports it.
    const user = userEvent.setup({ pointerEventsCheck: PointerEventsCheckLevel.Never })
    setup()
    await user.click(screen.getByRole('button', { name: 'Open' }))

    await user.pointer({ keys: '[TouchA]', target: document.body })

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('a pointer down inside the content keeps it open', async () => {
    const user = userEvent.setup()
    setup()
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByText('Gate code 4512.'))
    expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()
  })

  it('can be opened again after it closes', async () => {
    const user = userEvent.setup()
    setup()
    const trigger = screen.getByRole('button', { name: 'Open' })
    await user.click(trigger)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await user.click(trigger)
    expect(screen.getByRole('dialog', { name: 'Comment' })).toBeInTheDocument()
  })

  // jsdom has no layout: the panel's size limits and scrolling are classes, which are the behavior here.
  it('long content scrolls inside a size-limited panel; the caller className is kept', async () => {
    const user = userEvent.setup()
    render(
      <Popover label="Comment" className="extra" trigger={<button type="button">Open</button>}>
        <p>Long text</p>
      </Popover>,
    )
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('dialog', { name: 'Comment' })).toHaveClass(
      'max-h-60',
      'overflow-y-auto',
      'max-w-[min(20rem,90vw)]',
      'extra',
    )
  })
})
