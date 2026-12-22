import * as RadixPopover from '@radix-ui/react-popover'
import type { ReactElement, ReactNode } from 'react'
import { cx } from '../internal/cx'

export interface PopoverProps {
  /**
   * The element that toggles the popover, usually a button. It is rendered as is (Radix
   * `Trigger asChild`), so it must accept a ref and spread its props onto a focusable element.
   */
  trigger: ReactElement
  /** Accessible name of the popover content (its `aria-label`). */
  label: string
  children?: ReactNode
  /** Extra classes for the popover panel. */
  className?: string
}

/**
 * Radix popover anchored to its trigger, below it and aligned to its end, flipping and shifting to
 * stay at least 12px inside the viewport (design.md Decision 6).
 *
 * It is `modal`: while it is open the rest of the page receives no pointer events, so a tap outside
 * only closes it and never reaches the element behind. Escape closes it too, and focus returns to
 * the trigger. Long content scrolls inside the panel.
 */
export function Popover({ trigger, label, children, className }: PopoverProps) {
  return (
    <RadixPopover.Root modal>
      <RadixPopover.Trigger asChild>{trigger}</RadixPopover.Trigger>
      <RadixPopover.Portal>
        <RadixPopover.Content
          aria-label={label}
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className={cx(
            'z-50 max-h-60 max-w-[min(20rem,90vw)] overflow-y-auto',
            'rounded-xl border border-border bg-surface px-3.5 py-3 text-sm text-text',
            'shadow-[0_12px_32px_var(--color-shadow)] outline-none',
            'origin-(--radix-popover-content-transform-origin)',
            'motion-safe:data-[state=closed]:animate-modal-out motion-safe:data-[state=open]:animate-modal-in',
            className,
          )}
        >
          {children}
        </RadixPopover.Content>
      </RadixPopover.Portal>
    </RadixPopover.Root>
  )
}
