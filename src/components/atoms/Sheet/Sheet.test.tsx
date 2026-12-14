import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState, type ReactNode, type RefObject } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { Sheet, type SheetProps } from './Sheet'

type HarnessProps = Partial<Omit<SheetProps, 'open' | 'onOpenChange'>> & {
  initialOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: ReactNode
}

/** Owns `open` like a page would: a trigger opens the sheet, `onOpenChange` drives the state. */
function Harness({ initialOpen = false, onOpenChange, title = 'Job details', ...rest }: HarnessProps) {
  const [open, setOpen] = useState(initialOpen)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <Sheet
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
  /**
   * `target`: `returnFocusRef` points at the "Search" button on the page.
   * `detached`: `returnFocusRef` points at a button that is not in the document.
   */
  returnTo?: 'opener' | 'target' | 'detached'
}

/**
 * Page-like owner for the focus-return tests: an opener, another focusable "Search" button, and
 * content controls that close the sheet from the parent (`open={false}`) or remove the opener.
 */
function FocusHarness({ returnTo = 'opener' }: FocusHarnessProps) {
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
      <Sheet title="Job details" open={open} onOpenChange={setOpen} returnFocusRef={returnFocusRef}>
        <button type="button" onClick={() => setOpen(false)}>
          Done
        </button>
        <button type="button" onClick={() => setOpenerShown(false)}>
          Remove opener
        </button>
      </Sheet>
    </>
  )
}

/** Vaul reads `(display-mode: standalone)` when it opens; jsdom has no matchMedia. */
function fakeMatchMedia(query: string): MediaQueryList {
  return {
    media: query,
    matches: false,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => true,
  } as unknown as MediaQueryList
}

let consoleError: MockInstance
let consoleWarn: MockInstance

beforeEach(() => {
  vi.stubGlobal('matchMedia', fakeMatchMedia)
  consoleError = vi.spyOn(console, 'error')
  consoleWarn = vi.spyOn(console, 'warn')
})

afterEach(() => {
  consoleError.mockRestore()
  consoleWarn.mockRestore()
  vi.unstubAllGlobals()
})

describe('Sheet', () => {
  it('renders nothing while closed', () => {
    render(<Sheet open={false} onOpenChange={() => {}} title="Job details" />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders a dialog named by its title, with its children, when open', () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Job details">
        <p>Body</p>
      </Sheet>,
    )
    const sheet = screen.getByRole('dialog', { name: 'Job details' })
    expect(sheet).toHaveTextContent('Body')
    expect(screen.getByRole('heading', { name: 'Job details' })).not.toHaveClass('sr-only')
  })

  it('uses `description` as the accessible description', () => {
    render(
      <Sheet open onOpenChange={() => {}} title="Job details" description="Tuesday, Dec 1" />,
    )
    expect(screen.getByRole('dialog', { name: 'Job details' })).toHaveAccessibleDescription(
      'Tuesday, Dec 1',
    )
  })

  it('has no accessible description when none is given', () => {
    render(<Sheet open onOpenChange={() => {}} title="Job details" />)
    expect(screen.getByRole('dialog', { name: 'Job details' })).not.toHaveAttribute(
      'aria-describedby',
    )
  })

  it('`hideTitle` keeps the accessible name but renders the title for screen readers only', () => {
    render(<Sheet open onOpenChange={() => {}} title="Job details" hideTitle />)
    expect(screen.getByRole('dialog', { name: 'Job details' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Job details' })).toHaveClass('sr-only')
  })

  it('logs no Radix accessibility warnings (title, description)', () => {
    render(<Sheet open onOpenChange={() => {}} title="Job details" />)
    render(<Sheet open onOpenChange={() => {}} title="Hidden" hideTitle />)
    render(<Sheet open onOpenChange={() => {}} title="Described" description="Text" />)
    expect(consoleError).not.toHaveBeenCalled()
    expect(consoleWarn).not.toHaveBeenCalled()
  })

  it('opens from a trigger without calling onOpenChange (the owner controls `open`)', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(<Harness onOpenChange={onOpenChange} />)

    await user.click(screen.getByRole('button', { name: 'Open' }))

    expect(screen.getByRole('dialog', { name: 'Job details' })).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it('moves focus to the sheet panel itself, not its first control, when it opens', async () => {
    const user = userEvent.setup()
    render(
      <Harness>
        <a href="https://example.com">Open in Maps</a>
        <input aria-label="Notes" />
      </Harness>,
    )

    await user.click(screen.getByRole('button', { name: 'Open' }))

    const sheet = screen.getByRole('dialog', { name: 'Job details' })
    await waitFor(() => expect(sheet).toHaveFocus())
    expect(screen.getByRole('link', { name: 'Open in Maps' })).not.toHaveFocus()
    expect(screen.getByRole('textbox', { name: 'Notes' })).not.toHaveFocus()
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
    const overlay = document.querySelector('[data-vaul-overlay]')
    expect(overlay).not.toBeNull()

    await user.click(overlay as Element)

    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('a click inside the panel does not close it', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    render(
      <Harness initialOpen onOpenChange={onOpenChange}>
        <button type="button">Inside</button>
      </Harness>,
    )

    await user.click(screen.getByRole('button', { name: 'Inside' }))

    expect(onOpenChange).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: 'Job details' })).toBeInTheDocument()
  })

  it('keeps the caller className on the panel', () => {
    render(<Sheet open onOpenChange={() => {}} title="Job details" className="extra" />)
    expect(screen.getByRole('dialog')).toHaveClass('extra')
  })
})

describe('Sheet focus return', () => {
  /** Opens the sheet from the "Open" button and waits until the panel has focus. */
  async function openFromOpener(user: ReturnType<typeof userEvent.setup>) {
    const opener = screen.getByRole('button', { name: 'Open' })
    await user.click(opener)
    const sheet = screen.getByRole('dialog', { name: 'Job details' })
    await waitFor(() => expect(sheet).toHaveFocus())
    return opener
  }

  it.each<[string, (user: ReturnType<typeof userEvent.setup>) => Promise<void>]>([
    ['Escape', (user) => user.keyboard('{Escape}')],
    [
      'the parent setting open={false}',
      (user) => user.click(screen.getByRole('button', { name: 'Done' })),
    ],
  ])('returns focus to the opener when closed by %s', async (_, close) => {
    const user = userEvent.setup()
    render(<FocusHarness />)
    const opener = await openFromOpener(user)

    await close(user)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('sends focus to `returnFocusRef` instead of the opener', async () => {
    const user = userEvent.setup()
    render(<FocusHarness returnTo="target" />)
    const opener = await openFromOpener(user)

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Search' })).toHaveFocus())
    expect(opener).not.toHaveFocus()
  })

  it('falls back to the opener when `returnFocusRef` is detached', async () => {
    const user = userEvent.setup()
    render(<FocusHarness returnTo="detached" />)
    const opener = await openFromOpener(user)

    await user.keyboard('{Escape}')

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await waitFor(() => expect(opener).toHaveFocus())
  })

  it('leaves focus on <body> when the opener was removed while open', async () => {
    const user = userEvent.setup()
    render(<FocusHarness />)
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
