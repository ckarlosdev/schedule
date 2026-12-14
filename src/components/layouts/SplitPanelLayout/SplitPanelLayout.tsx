import type { ReactNode, RefObject } from 'react'
import { Dialog } from '../../atoms/Dialog'

export interface SplitPanelLayoutProps {
  /** The main content (the week grid). */
  children: ReactNode
  /** Whether the side panel with `panel` is shown. */
  open: boolean
  /** Called once the panel is dismissed: Close button, overlay click or Escape. */
  onClose: () => void
  /** The side panel content (the JobDetail organism). It brings its own visible heading. */
  panel: ReactNode
  /** Accessible name of the side panel, read by screen readers only. */
  panelTitle: string
  /** Where focus goes when the panel closes, when the opener may be gone by then. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * Layout from 768px (prototype `.drill` from 768px): the content plus a side `Dialog` (prototype
 * `.backdrop` + `.detail` as a right-hand panel) holding `panel`, controlled by `open` / `onClose`.
 * Same props as `DrillDownLayout`, so the pages wire both the same way.
 *
 * The dialog title is visually hidden because the panel shows its own heading; the Dialog's own
 * Close button sits in the top-right corner, so the panel's header must leave room for it.
 */
export function SplitPanelLayout({
  children,
  open,
  onClose,
  panel,
  panelTitle,
  returnFocusRef,
}: SplitPanelLayoutProps) {
  return (
    <div>
      {children}
      <Dialog
        variant="side"
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        title={panelTitle}
        hideTitle
        returnFocusRef={returnFocusRef}
      >
        {panel}
      </Dialog>
    </div>
  )
}
