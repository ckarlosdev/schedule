import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { SplitPanelLayout } from './SplitPanelLayout'

const PANEL_TITLE = 'Job 2402 details'

interface HarnessProps {
  onClose: () => void
  initialOpen?: boolean
  /** Pass `returnFocusRef` pointing at the "Week grid" button. */
  withReturnFocusRef?: boolean
}

/**
 * Owns `open` like GridSchedule would: a button in the content opens the side panel, and
 * `onClose` closes it, so the tests can check that the panel goes away after a dismiss.
 */
function Harness({ onClose, initialOpen = false, withReturnFocusRef = false }: HarnessProps) {
  const [open, setOpen] = useState(initialOpen)
  const weekGridRef = useRef<HTMLButtonElement>(null)
  return (
    <SplitPanelLayout
      open={open}
      onClose={() => {
        onClose()
        setOpen(false)
      }}
      panel={<p>Panel content</p>}
      panelTitle={PANEL_TITLE}
      returnFocusRef={withReturnFocusRef ? weekGridRef : undefined}
    >
      <button type="button" onClick={() => setOpen(true)}>
        Open job 2402
      </button>
      <button type="button" ref={weekGridRef}>
        Week grid
      </button>
    </SplitPanelLayout>
  )
}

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
      const overlay = screen.getByRole('dialog', { name: PANEL_TITLE }).previousElementSibling
      expect(overlay).toHaveAttribute('data-state', 'open')
      await user.click(overlay as Element)
    },
  ],
]

describe('SplitPanelLayout', () => {
  it('renders children and no side panel while closed', () => {
    render(
      <SplitPanelLayout
        open={false}
        onClose={() => {}}
        panel={<p>Panel content</p>}
        panelTitle={PANEL_TITLE}
      >
        <p>Week content</p>
      </SplitPanelLayout>,
    )
    expect(screen.getByText('Week content')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.queryByText('Panel content')).not.toBeInTheDocument()
  })

  it('renders children and a side panel named by panelTitle holding the panel while open', () => {
    render(
      <SplitPanelLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </SplitPanelLayout>,
    )
    const panel = screen.getByRole('dialog', { name: PANEL_TITLE })
    expect(panel).toContainElement(screen.getByText('Panel content'))
    const content = screen.getByText('Week content')
    expect(content).toBeInTheDocument()
    expect(panel).not.toContainElement(content)
  })

  it('names the side panel with panelTitle for screen readers only', () => {
    render(
      <SplitPanelLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </SplitPanelLayout>,
    )
    expect(screen.getByRole('heading', { name: PANEL_TITLE })).toHaveClass('sr-only')
  })

  it('is the side variant of the Dialog (a full-height panel on the right)', () => {
    render(
      <SplitPanelLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </SplitPanelLayout>,
    )
    // Placement has no ARIA equivalent and jsdom cannot lay it out: the classes are the behavior.
    expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toHaveClass('inset-y-0', 'right-0')
  })

  it('has exactly one Close button', () => {
    render(
      <SplitPanelLayout open onClose={() => {}} panel={<p>Panel content</p>} panelTitle={PANEL_TITLE}>
        <p>Week content</p>
      </SplitPanelLayout>,
    )
    const panel = screen.getByRole('dialog', { name: PANEL_TITLE })
    expect(within(panel).getAllByRole('button', { name: 'Close' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'Close', hidden: true })).toHaveLength(1)
  })

  it('opening the side panel does not call onClose', async () => {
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
    const { rerender } = render(<SplitPanelLayout {...props} open={false} />)

    rerender(<SplitPanelLayout {...props} open />)
    expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toBeInTheDocument()
    rerender(<SplitPanelLayout {...props} open={false} />)

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(onClose).not.toHaveBeenCalled()
  })

  it('moves focus into the side panel when it opens', async () => {
    const user = userEvent.setup()
    render(<Harness onClose={() => {}} />)

    await user.click(screen.getByRole('button', { name: 'Open job 2402' }))

    const panel = screen.getByRole('dialog', { name: PANEL_TITLE })
    await waitFor(() => expect(panel).toContainElement(document.activeElement as HTMLElement))
  })

  it.each(dismissPaths)(
    '%s calls onClose exactly once and the side panel goes away',
    async (_, dismiss) => {
      const user = userEvent.setup()
      const onClose = vi.fn()
      render(<Harness onClose={onClose} initialOpen />)
      expect(screen.getByRole('dialog', { name: PANEL_TITLE })).toBeInTheDocument()

      await dismiss(user)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.queryByText('Panel content')).not.toBeInTheDocument()
      expect(onClose).toHaveBeenCalledTimes(1)
      // The content stays.
      expect(screen.getByRole('button', { name: 'Week grid' })).toBeInTheDocument()
    },
  )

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
      const panel = screen.getByRole('dialog', { name: PANEL_TITLE })
      await waitFor(() => expect(panel).toContainElement(document.activeElement as HTMLElement))

      await dismiss(user)

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      await waitFor(() => expect(screen.getByRole('button', { name: 'Week grid' })).toHaveFocus())
      expect(opener).not.toHaveFocus()
    },
  )
})
