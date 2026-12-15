import { useRef, type ReactNode, type RefObject } from 'react'
import { Drawer } from 'vaul'
import { cx } from '../internal/cx'
import { useReturnFocus } from '../internal/useReturnFocus'

export interface SheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Accessible name of the sheet. */
  title: string
  /** Renders the title for screen readers only, when the content shows its own heading. */
  hideTitle?: boolean
  description?: string
  children?: ReactNode
  /** Extra classes for the sheet panel. */
  className?: string
  /**
   * Where focus goes when the sheet closes. By default it returns to the element that had focus
   * when the sheet opened; pass this when that element may be gone by then (e.g. a re-rendered list).
   */
  returnFocusRef?: RefObject<HTMLElement | null>
}

/**
 * Bottom sheet for phones (Vaul drawer, prototype `.detail` below 768px). It closes by dragging it
 * down, tapping the overlay or pressing Escape, and always reports through `onOpenChange`. On close,
 * focus returns to `returnFocusRef` or to the element that opened it.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  hideTitle = false,
  description,
  children,
  className,
  returnFocusRef,
}: SheetProps) {
  const contentRef = useRef<HTMLDivElement>(null)
  const handleCloseAutoFocus = useReturnFocus(open, returnFocusRef)
  // Radix warns when the content has no description unless aria-describedby is explicitly undefined.
  const describedBy = description ? {} : { 'aria-describedby': undefined }

  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-40 bg-scrim" />
        <Drawer.Content
          ref={contentRef}
          {...describedBy}
          // Move focus to the panel itself rather than its first control, so opening the sheet
          // neither raises the phone keyboard nor puts a focus ring on the first link.
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            contentRef.current?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={handleCloseAutoFocus}
          className={cx(
            'fixed inset-x-0 bottom-0 z-50 flex max-h-[88vh] flex-col rounded-t-[20px] border border-border bg-surface text-text',
            'pb-[env(safe-area-inset-bottom)] shadow-[0_-16px_48px_var(--color-shadow)] outline-none',
            className,
          )}
        >
          <div aria-hidden="true" className="mx-auto mt-2 mb-1 h-1 w-10 shrink-0 rounded-sm bg-faint" />
          {hideTitle && <Drawer.Title className="sr-only">{title}</Drawer.Title>}
          {(!hideTitle || description) && (
            <div className="shrink-0 px-4 pt-1.5 pb-3">
              {!hideTitle && (
                <Drawer.Title className="m-0 text-lg leading-tight font-bold">{title}</Drawer.Title>
              )}
              {description && (
                <Drawer.Description className="m-0 mt-1 text-[13px] text-muted">
                  {description}
                </Drawer.Description>
              )}
            </div>
          )}
          <div className="min-h-0 flex-1 overflow-auto">{children}</div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  )
}
