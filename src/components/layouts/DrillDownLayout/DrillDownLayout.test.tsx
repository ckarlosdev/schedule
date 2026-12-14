import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DrillDownLayout } from './DrillDownLayout'

const PANEL_TITLE = 'Job 2402 details'

interface HarnessProps {
  onClose: () => void
  initialOpen?: boolean
  /** Pass `returnFocusRef` pointing at the "Week list" button. */
  withReturnFocusRef?: boolean
}

/**
 * Owns `open` like PhoneSchedule would: a button in the content opens the sheet, and `onClose`
 * closes it, so the tests can check that the panel goes away after a dismiss.
 */
function Harness({ onClose, initialOpen = false, withReturnFocusRef = false }: HarnessProps) {
  const [open, setOpen] = useState(initialOpen)
  const weekListRef = useRef<HTMLButtonElement>(null)
  return (
    <DrillDownLayout
      open={open}
      onClose={() => {
        onClose()
        setOpen(false)
      }}
      panel={<p>Panel content</p>}
      panelTitle={PANEL_TITLE}
      returnFocusRef={withReturnFocusRef ? weekListRef : undefined}
    >
      <button type="button" onClick={() => setOpen(true)}>
        Open job 2402
      </button>
      <button type="button" ref={weekListRef}>
        Week list
      </button>
    </DrillDownLayout>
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

beforeEach(() => {
  vi.stubGlobal('matchMedia', fakeMatchMedia)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

type User = ReturnType<typeof userEvent.setup>

const dismissPaths: Array<[string, (user: User) => Promise<void>]> = [
  [
    'the Close button',
    (user) =>
      user.click(
        within(screen.getByRole('dialog', { name: PANEL_TITLE })).getByRole('button', {
          name: 'Close',
        }),
      ),
  ],
  ['Escape', (user) => user.keyboard('{Escape}')],
  [
    'an overlay click',
    async (user) => {
      const overlay = document.querySelector('[data-vaul-overlay]')
      expect(overlay).not.toBeNull()
      await user.click(overlay as Element)
    },
  ],
]

describe('DrillDownLayout', () => {
  it('renders children and no sheet while closed', () => {
    render(
      <DrillDownLayout
        open={false}
        onClose={() => {}}
        panel={<p>Panel content</p>}
        panelTitle={PANEL_TITLE}
      >
        <p>Week content</p>
      </DrillDownLayout>,
    )
    expect(screen.getByText('Week content')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Panel content')).not.toBeInTheDocument()
  })

  it('renders children and a sheet named by panelTitle holding the panel while open', () => {
    render(
      <DrillDownLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </DrillDownLayout>,
    )
    const sheet = screen.getByRole('dialog', { name: PANEL_TITLE })
    expect(sheet).toContainElement(screen.getByText('Panel content'))
    const content = screen.getByText('Week content')
    expect(content).toBeInTheDocument()
    expect(sheet).not.toContainElement(content)
  })

  it('names the sheet with panelTitle for screen readers only', () => {
    render(
      <DrillDownLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </DrillDownLayout>,
    )
    expect(screen.getByRole('heading', { name: PANEL_TITLE })).toHaveClass('sr-only')
  })

  it('has exactly one Close button, marked so a tap on it does not start a drag', () => {
    render(
      <DrillDownLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </DrillDownLayout>,
    )
    const sheet = screen.getByRole('dialog', { name: PANEL_TITLE })
    const closeButtons = within(sheet).getAllByRole('button', { name: 'Close' })
    expect(closeButtons).toHaveLength(1)
    expect(closeButtons[0]).toHaveAttribute('data-vaul-no-drag')
  })

  it('opening the sheet does not call onClose', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)

    await user.click(screen.getByRole('button', { name: 'Open job 2402' }))

    expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toHaveTextContent('Panel content')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('opening and closing through the open prop never calls onClose', async () => {
    const onClose = vi.fn()
    const props = {
      onClose,
      panel: <p>Panel content</p>,
      panelTitle: PANEL_TITLE,
      children: <p>Week content</p>,
    }
    const { rerender } = render(<DrillDownLayout {...props} open={false} />)

    rerender(<DrillDownLayout {...props} open />)
    expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toBeInTheDocument()
    rerender(<DrillDownLayout {...props} open={false} />)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('moves focus into the sheet when it opens', async () => {
    const user = userEvent.setup()
    render(<Harness onClose={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Open job 2402' }))

    const sheet = screen.getByRole('dialog', { name: PANEL_TITLE })
    await waitFor(() => expect(sheet).toContainElement(document.activeElement as HTMLElement))
  })

  it.each(dismissPaths)('%s calls onClose exactly once and the sheet goes away', async (_, dismiss) => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} initialOpen />)
    expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toBeInTheDocument()

    await dismiss(user)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.queryByText('Panel content')).not.toBeInTheDocument()
    expect(onClose).toHaveBeenCalledTimes(1)
    // The content stays.
    expect(screen.getByRole('button', { name: 'Week list' })).toBeInTheDocument()
  })

  it('a click inside the panel does not call onClose', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} initialOpen />)

    await user.click(screen.getByText('Panel content'))

    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toBeInTheDocument()
  })

  it.each(dismissPaths.slice(0, 2))(
    'sends focus to returnFocusRef after closing with %s',
    async (_, dismiss) => {
      const user = userEvent.setup()
      render(<Harness onClose={() => {}} withReturnFocusRef />)
      const opener = screen.getByRole('button', { name: 'Open job 2402' })
      await user.click(opener)
      const sheet = screen.getByRole('dialog', { name: PANEL_TITLE })
      await waitFor(() => expect(sheet).toContainElement(document.activeElement as HTMLElement))

      await dismiss(user)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(screen.getByRole('button', { name: 'Week list' })).toHaveFocus())
      expect(opener).not.toHaveFocus()
    },
  )
})
