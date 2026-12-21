import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { Dialog, type DialogProps, type DialogVariant } from './Dialog'

type HarnessProps = Partial<Omit<DialogProps, 'open' | 'onOpenChange'>> & {
  initialOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
}

/** Owns `open` like a page would: a trigger opens the dialog, `onOpenChange` drives the state. */
function Harness({ initialOpen = false, onOpenChange, title = 'Who are you?', ...rest }: HarnessProps) {
  const [open, setOpen] = useState(initialOpen)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog
        {...rest}
        title={title}
        open={open}
        onOpenChange={(next) => {
          onOpenChange?.(next)
          setOpen(next)
        }}
      />
    </>
  )
}

interface FocusHarnessProps {
  variant?: DialogVariant
  /**
   * `target`: `returnFocusRef` points at the "Search" button on the page.
   * `detached`: `returnFocusRef` points at a button that is not in the document.
   */
  returnTo?: 'opener' | 'target' | 'detached'
}

/**
 * Page-like owner for the focus-return tests: an opener, another focusable "Search" button, and
 * content controls that close the dialog from the parent (`open={false}`) or remove the opener.
 */
function FocusHarness({ variant = 'modal', returnTo = 'opener' }: FocusHarnessProps) {
  const [open, setOpen] = useState(false)
  const [openerShown, setOpenerShown] = useState(true)
  const targetRef = useRef<HTMLButtonElement>(null)
  // A ref whose element was never attached to the document.
  const [detachedRef] = useState<RefObject<HTMLElement | null>>(() => ({
    current: document.createElement('button'),
  }))
  const returnFocusRef: RefObject<HTMLElement | null> | undefined =
    returnTo === 'target' ? targetRef : returnTo === 'detached' ? detachedRef : undefined

  return (
    <>
      {openerShown && (
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
      )}
      <button type="button" ref={targetRef}>
        Search
      </button>
      <Dialog
        variant={variant}
        title="Who are you?"
        open={open}
        onOpenChange={setOpen}
        returnFocusRef={returnFocusRef}
      >
        <button type="button" onClick={() => setOpen(false)}>
          Done
        </button>
        <button type="button" onClick={() => setOpenerShown(false)}>
          Remove opener
        </button>
      </Dialog>
    </>
  )
}

let consoleError: MockInstance
let consoleWarn: MockInstance

beforeEach(() => {
  consoleError = vi.spyOn(console, 'error')
  consoleWarn = vi.spyOn(console, 'warn')
})

afterEach(() => {
  consoleError.mockRestore()
  consoleWarn.mockRestore()
})

describe('Dialog', () => {
  it('renders nothing while closed', () => {
    render(<Dialog open={false} onOpenChange={() => {}} title="Who are you?" />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders a dialog named by its title when open', () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Who are you?">
        <p>Body</p>
      </Dialog>,
    )
    const dialog = screen.getByRole('dialog', { name: 'Who are you?' })
    expect(dialog).toHaveTextContent('Body')
    expect(screen.getByRole('heading', { name: 'Who are you?' })).toBeVisible()
  })

  it('uses `description` as the accessible description', () => {
    render(
      <Dialog open onOpenChange={() => {}} title="Who are you?" description="Pick your name" />,
    )
    expect(screen.getByRole('dialog', { name: 'Who are you?' })).toHaveAccessibleDescription(
      'Pick your name',
    )
    expect(screen.getByText('Pick your name')).toBeInTheDocument()
  })

  it('has no accessible description when none is given', () => {
    render(<Dialog open onOpenChange={() => {}} title="Who are you?" />)
    const dialog = screen.getByRole('dialog', { name: 'Who are you?' })
    expect(dialog).not.toHaveAttribute('aria-describedby')
  })

  it('`hideTitle` keeps the accessible name but renders the title for screen readers only', () => {
    render(<Dialog open onOpenChange={() => {}} title="Job details" hideTitle />)
    expect(screen.getByRole('dialog', { name: 'Job details' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Job details' })).toHaveClass('sr-only')
  })

  it('logs no Radix accessibility warnings (title, description)', () => {
    render(<Dialog open onOpenChange={() => {}} title="Who are you?" />)
    render(<Dialog open onOpenChange={() => {}} title="Hidden" hideTitle />)
    render(<Dialog open onOpenChange={() => {}} title="Described" description="Text" />)
    expect(consoleError).not.toHaveBeenCalled()
    expect(consoleWarn).not.toHaveBeenCalled()
  })

  it('has a close button named "Close" that closes through onOpenChange(false)', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Harness initialOpen onOpenChange={onOpenChange} />)

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('Escape closes it through onOpenChange(false)', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Harness initialOpen onOpenChange={onOpenChange} />)
    expect(screen.getByRole('dialog')).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('a click on the overlay closes it through onOpenChange(false)', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Harness initialOpen onOpenChange={onOpenChange} />)
    const overlay = screen.getByRole('dialog').previousElementSibling
    expect(overlay).toHaveAttribute('data-state', 'open')

    await user.click(overlay as Element)

    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('opens from a trigger without calling onOpenChange (the owner controls `open`)', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Harness onOpenChange={onOpenChange} />)

    await user.click(screen.getByRole('button', { name: 'Open' }))

    expect(screen.getByRole('dialog', { name: 'Who are you?' })).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('moves focus to the first tabbable element when it opens', async () => {
    const user = userEvent.setup()
    render(
      <Harness>
        <input aria-label="Search employees" />
        <button type="button">Skip</button>
      </Harness>,
    )

    await user.click(screen.getByRole('button', { name: 'Open' }))

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Search employees' })).toHaveFocus(),
    )
  })

  it('moves focus to the close button when the content has nothing tabbable', async () => {
    const user = userEvent.setup()
    render(
      <Harness>
        <p>Read-only content</p>
      </Harness>,
    )

    await user.click(screen.getByRole('button', { name: 'Open' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus())
  })

  it('traps Tab focus inside the dialog', async () => {
    const user = userEvent.setup()
    render(
      <Harness initialOpen>
        <button type="button">Inside</button>
      </Harness>,
    )
    const dialog = screen.getByRole('dialog')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Inside' })).toHaveFocus())

    for (let i = 0; i < 4; i += 1) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
  })

  it('reports the controlled `open` prop (reopen after close)', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Harness onOpenChange={onOpenChange} />)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    await user.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Open' }))

    expect(screen.getByRole('dialog', { name: 'Who are you?' })).toBeInTheDocument()
    expect(onOpenChange).toHaveBeenCalledTimes(1)
  })

  // The variants differ only in placement and styling, which jsdom cannot lay out.
  it('the modal variant (default) is a centered panel', () => {
    render(<Dialog open onOpenChange={() => {}} title="Who are you?" />)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveClass('top-1/2', 'left-1/2')
    expect(dialog).not.toHaveClass('right-0')
  })

  it('the side variant is a full-height panel on the right', () => {
    render(<Dialog open onOpenChange={() => {}} title="Job details" variant="side" />)
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveClass('inset-y-0', 'right-0')
    expect(dialog).not.toHaveClass('left-1/2')
  })

  it('keeps the caller className on the panel', () => {
    render(<Dialog open onOpenChange={() => {}} title="Who are you?" className="extra" />)
    expect(screen.getByRole('dialog')).toHaveClass('extra')
  })
})

describe('Dialog focus return', () => {
  /** Opens the dialog from the "Open" button and waits until focus has moved inside it. */
  async function openFromOpener(user: ReturnType<typeof userEvent.setup>) {
    const opener = screen.getByRole('button', { name: 'Open' })
    await user.click(opener)
    const dialog = screen.getByRole('dialog', { name: 'Who are you?' })
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement))
    return opener
  }

  const closers: Array<[string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>]> = [
    ['Escape', (user) => user.keyboard('{Escape}')],
    ['the Close button', (user) => user.click(screen.getByRole('button', { name: 'Close' }))],
    [
      'the parent setting open={false}',
      (user) => user.click(screen.getByRole('button', { name: 'Done' })),
    ],
  ]

  describe.each<DialogVariant>(['modal', 'side'])('%s variant', (variant) => {
    it.each(closers)('returns focus to the opener when closed by %s', async (_, close) => {
      const user = userEvent.setup()
      render(<FocusHarness variant={variant} />)
      const opener = await openFromOpener(user)

      await close(user)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(opener).toHaveFocus())
    })

    it('sends focus to `returnFocusRef` instead of the opener', async () => {
      const user = userEvent.setup()
      render(<FocusHarness variant={variant} returnTo="target" />)
      const opener = await openFromOpener(user)

      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(screen.getByRole('button', { name: 'Search' })).toHaveFocus())
      expect(opener).not.toHaveFocus()
    })

    it('falls back to the opener when `returnFocusRef` is detached', async () => {
      const user = userEvent.setup()
      render(<FocusHarness variant={variant} returnTo="detached" />)
      const opener = await openFromOpener(user)

      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(opener).toHaveFocus())
    })

    it('leaves focus on <body> when the opener was removed while open', async () => {
      const user = userEvent.setup()
      render(<FocusHarness variant={variant} />)
      const opener = await openFromOpener(user)

      await user.click(screen.getByRole('button', { name: 'Remove opener' }))
      expect(opener).not.toBeInTheDocument()
      await user.keyboard('{Escape}')

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      // Radix schedules onCloseAutoFocus with setTimeout(0) when the content unmounts; a timeout
      // queued after that point runs after it, so the assertion sees the final focus.
      await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)))
      expect(document.activeElement).toBe(document.body)
      expect(document.activeElement).not.toBe(opener)
      expect(consoleError).not.toHaveBeenCalled()
    })
  })
})

/**
 * `initialFocusRef` (change phone-start-day-picker, design.md Decision 4): the dialog focuses the
 * given element on open instead of Radix's default (the first tabbable element).
 */
function InitialFocusHarness({ withRef = true }: { withRef?: boolean }) {
  const [open, setOpen] = useState(false)
  const targetRef = useRef<HTMLButtonElement>(null)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Dialog
        title="Choose a day"
        open={open}
        onOpenChange={setOpen}
        initialFocusRef={withRef ? targetRef : undefined}
      >
        <input aria-label="Search employees" />
        <button type="button">Before</button>
        <button type="button" ref={targetRef}>
          Target
        </button>
        <button type="button">After</button>
      </Dialog>
    </>
  )
}

describe('Dialog initialFocusRef', () => {
  it('focuses the element in `initialFocusRef` when it opens, not the first tabbable one', async () => {
    const user = userEvent.setup()
    render(<InitialFocusHarness />)

    await user.click(screen.getByRole('button', { name: 'Open' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Target' })).toHaveFocus())
    expect(screen.getByRole('textbox', { name: 'Search employees' })).not.toHaveFocus()
    expect(screen.getByRole('button', { name: 'Close' })).not.toHaveFocus()
  })

  it('focuses the element without scrolling it into view', async () => {
    const user = userEvent.setup()
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    try {
      render(<InitialFocusHarness />)
      await user.click(screen.getByRole('button', { name: 'Open' }))
      const target = screen.getByRole('button', { name: 'Target' })
      await waitFor(() => expect(target).toHaveFocus())

      const targetCalls = focus.mock.calls.filter((_, index) => focus.mock.contexts[index] === target)
      expect(targetCalls).toEqual([[{ preventScroll: true }]])
    } finally {
      focus.mockRestore()
    }
  })

  it('focuses the element again on every open, and Tab moves on from it', async () => {
    const user = userEvent.setup()
    render(<InitialFocusHarness />)

    await user.click(screen.getByRole('button', { name: 'Open' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Target' })).toHaveFocus())
    await user.tab()
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: 'Open' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Target' })).toHaveFocus())
  })

  it('still returns focus to the opener on close', async () => {
    const user = userEvent.setup()
    render(<InitialFocusHarness />)
    const opener = screen.getByRole('button', { name: 'Open' })

    await user.click(opener)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Target' })).toHaveFocus())
    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('without `initialFocusRef`, behavior is unchanged: focus goes to the first tabbable element', async () => {
    const user = userEvent.setup()
    render(<InitialFocusHarness withRef={false} />)

    await user.click(screen.getByRole('button', { name: 'Open' }))

    await waitFor(() =>
      expect(screen.getByRole('textbox', { name: 'Search employees' })).toHaveFocus(),
    )
    expect(screen.getByRole('button', { name: 'Target' })).not.toHaveFocus()
  })

  it('logs no warnings with `initialFocusRef`', async () => {
    const user = userEvent.setup()
    render(<InitialFocusHarness />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Target' })).toHaveFocus())
    expect(consoleError).not.toHaveBeenCalled()
    expect(consoleWarn).not.toHaveBeenCalled()
  })
})
