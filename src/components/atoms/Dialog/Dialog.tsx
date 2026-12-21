import * as RadixDialog from '@radix-ui/react-dialog'
import type { ReactNode, RefObject } from 'react'
import { cx } from '../internal/cx'
import { ICON_PATHS, SVG_ATTRS } from '../internal/iconPaths'
import { useReturnFocus } from '../internal/useReturnFocus'

export type DialogVariant = 'modal' | 'side'

export interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** `modal`: centered picker. `side`: full-height panel on the right. */
  variant?: DialogVariant
  /** Accessible name of the dialog. */
  title: string
  /** Renders the title for screen readers only, when the content shows its own heading. */
  hideTitle?: boolean
  description?: string
  children?: ReactNode
  /** Extra classes for the dialog panel. */
  className?: string
  /**
   * Where focus goes when the dialog closes. By default it returns to the element that had focus
   * when the dialog opened; pass this when that element may be gone by then (e.g. a re-rendered list).
   */
  returnFocusRef?: RefObject<HTMLElement | null>
  /**
   * The element that takes focus when the dialog opens, instead of the first focusable one (Radix's
   * default, usually the close button). It is focused without scrolling, so content that positions
   * itself on mount (e.g. a scroll track centered on one item) keeps its position. The element must
   * be mounted by the time the dialog content is: it should live inside `children`.
   */
  initialFocusRef?: RefObject<HTMLElement | null>
}

const OVERLAY_CLASS: Record<DialogVariant, string> = {
  // Prototype `.picker::backdrop`.
  modal: 'bg-scrim backdrop-blur-[3px]',
  // Prototype `.backdrop` from 768px.
  side: 'bg-scrim/50',
}

const CONTENT_CLASS: Record<DialogVariant, string> = {
  // Prototype `.picker`.
  modal: cx(
    'top-1/2 left-1/2 max-h-[82vh] w-[min(440px,92vw)] -translate-x-1/2 -translate-y-1/2',
    'rounded-[18px] border border-border shadow-[0_24px_64px_var(--color-shadow)]',
    'motion-safe:data-[state=closed]:animate-modal-out motion-safe:data-[state=open]:animate-modal-in',
  ),
  // Prototype `.detail` from 768px.
  side: cx(
    'inset-y-0 right-0 w-[min(420px,92vw)] border-l border-border shadow-[-16px_0_48px_var(--color-shadow)]',
    'motion-safe:data-[state=closed]:animate-side-out motion-safe:data-[state=open]:animate-side-in',
  ),
}

const HEADER_CLASS: Record<DialogVariant, string> = {
  // Prototype `.picker-head`; right padding keeps the text clear of the close button.
  modal: 'px-[18px] pt-[18px] pb-3 pr-16',
  // Prototype `.detail-head` from 768px.
  side: 'border-b border-border px-4 pt-4 pb-3.5 pr-16',
}

const TITLE_CLASS: Record<DialogVariant, string> = {
  modal: 'text-xl',
  side: 'text-[19px]',
}

/**
 * Radix dialog with project styling. Focus moves into the dialog (to `initialFocusRef` when given)
 * and is trapped there; Escape, the
 * overlay and the close button all close it through `onOpenChange`. On close, focus returns to
 * `returnFocusRef` or to the element that opened it. The close button sits in the top-right corner,
 * so content with its own heading (and `hideTitle`) should leave room for it.
 */
export function Dialog({
  open,
  onOpenChange,
  variant = 'modal',
  title,
  hideTitle = false,
  description,
  children,
  className,
  returnFocusRef,
  initialFocusRef,
}: DialogProps) {
  const handleCloseAutoFocus = useReturnFocus(open, returnFocusRef)
  // Radix moves focus in a passive effect after the content mounts, so a ref set by `children` (on
  // render or in a layout effect) is already filled here. Without the ref, Radix's default applies.
  const handleOpenAutoFocus = initialFocusRef
    ? (event: Event) => {
        event.preventDefault()
        initialFocusRef.current?.focus({ preventScroll: true })
      }
    : undefined
  // Radix warns when the content has no description unless aria-describedby is explicitly undefined.
  const describedBy = description ? {} : { 'aria-describedby': undefined }

  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay
          className={cx(
            'fixed inset-0 z-40',
            'motion-safe:data-[state=closed]:animate-overlay-out motion-safe:data-[state=open]:animate-overlay-in',
            OVERLAY_CLASS[variant],
          )}
        />
        <RadixDialog.Content
          {...describedBy}
          onOpenAutoFocus={handleOpenAutoFocus}
          onCloseAutoFocus={handleCloseAutoFocus}
          className={cx(
            'fixed z-50 flex flex-col bg-surface text-text outline-none',
            CONTENT_CLASS[variant],
            className,
          )}
        >
          {hideTitle && <RadixDialog.Title className="sr-only">{title}</RadixDialog.Title>}
          {(!hideTitle || description) && (
            <div className={cx('shrink-0', HEADER_CLASS[variant])}>
              {!hideTitle && (
                <RadixDialog.Title className={cx('m-0 leading-tight font-bold', TITLE_CLASS[variant])}>
                  {title}
                </RadixDialog.Title>
              )}
              {description && (
                <RadixDialog.Description className="m-0 mt-1 text-muted">
                  {description}
                </RadixDialog.Description>
              )}
            </div>
          )}
          {/*
           * Body: scrolls as a whole by default. It is also a flex column, so a child with
           * `min-h-0 flex-1` fills the remaining height and can scroll one inner region instead
           * (e.g. a list with a pinned footer, as in EmployeePicker).
           */}
          <div className="flex min-h-0 flex-1 flex-col overflow-auto">{children}</div>
          <RadixDialog.Close
            aria-label="Close"
            className={cx(
              'absolute top-3 right-3 inline-grid size-11 cursor-pointer place-items-center md:size-10',
              'rounded-[10px] border border-border bg-surface-2 hover:bg-surface-3',
            )}
          >
            <svg {...SVG_ATTRS} width={16} height={16} aria-hidden="true" focusable="false">
              {ICON_PATHS.close}
            </svg>
          </RadixDialog.Close>
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  )
}
