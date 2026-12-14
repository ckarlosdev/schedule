import type { ReactNode, RefObject } from 'react'
import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { Sheet } from '../../atoms/Sheet'

export interface DrillDownLayoutProps {
  /** The drill-down content (week list, then day agenda). */
  children: ReactNode
  /** Whether the bottom sheet with `panel` is shown. */
  open: boolean
  /** Called once the sheet is dismissed: Close button, drag down, overlay tap or Escape. */
  onClose: () => void
  /** The sheet content (the JobDetail organism). It brings its own visible heading. */
  panel: ReactNode
  /** Accessible name of the sheet, read by screen readers only. */
  panelTitle: string
  /** Where focus goes when the sheet closes, when the opener may be gone by then. */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * Phone layout (prototype `.drill` below 768px): the content plus a bottom `Sheet` (prototype
 * `.backdrop` + `.detail` + `.sheet-handle`) holding `panel`, controlled by `open` / `onClose`.
 *
 * The sheet title is visually hidden because the panel shows its own heading. A Close button sits
 * in the panel's top-right corner, where the side Dialog has its own, so the panel's header must
 * leave room for it (JobDetail does). It is positioned against the sheet panel rather than its
 * scrolling body, so it stays put while the content scrolls.
 */
export function DrillDownLayout({
  children,
  open,
  onClose,
  panel,
  panelTitle,
  returnFocusRef,
}: DrillDownLayoutProps) {
  return (
    <div>
      {children}
      <Sheet
        open={open}
        onOpenChange={(next) => {
          if (!next) onClose()
        }}
        title={panelTitle}
        hideTitle
        returnFocusRef={returnFocusRef}
      >
        {panel}
        {/*
         * Absolute against the sheet panel (the fixed Drawer content), not the scrolling body it is
         * rendered in. Last in the DOM, like the side Dialog's Close button. `data-vaul-no-drag`
         * keeps a tap on it from starting a drag.
         */}
        <IconButton label="Close" data-vaul-no-drag="" onClick={onClose} className="absolute top-3 right-3">
          <Icon name="close" />
        </IconButton>
      </Sheet>
    </div>
  )
}
