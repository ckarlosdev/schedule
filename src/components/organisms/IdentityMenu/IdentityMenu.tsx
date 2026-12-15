import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Avatar } from '../../atoms/Avatar'
import { Button } from '../../atoms/Button'
import { cx } from '../../atoms/internal/cx'

export interface IdentityMenuProps {
  /** The chosen employee's full name, or null when none is chosen. */
  employeeName: string | null
  /** "Change": the page opens the employee picker. */
  onChange: () => void
  /** "Clear": the page forgets the chosen employee. Offered only when one is chosen. */
  onClear: () => void
  /** Classes for the wrapper (e.g. its grid area in the header). */
  className?: string
}

/** First whitespace-separated token of the name. */
function firstNameOf(name: string): string {
  return name.trim().split(/\s+/)[0] ?? name
}

/**
 * The identity pill (prototype `.identity`): avatar plus the chosen employee's first name, or
 * "Not set". It is a disclosure button that shows a small panel with "Change" and, when an employee
 * is chosen, "Clear". The panel closes on Escape (focus returns to the pill), on a click or focus
 * outside, and after either action. Before calling back, focus moves to the pill, so a dialog the
 * page opens returns focus there.
 */
export function IdentityMenu({ employeeName, onChange, onClear, className }: IdentityMenuProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()
  const fullName = employeeName?.trim() || null
  const visibleName = fullName ? firstNameOf(fullName) : 'Not set'

  useEffect(() => {
    if (!open) return
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [open])

  function closeAndFocusTrigger() {
    setOpen(false)
    triggerRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault()
      closeAndFocusTrigger()
    }
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    // Focus moved to another element outside (e.g. Tab). A null target is a click on a
    // non-focusable spot, which the pointerdown listener handles.
    const next = event.relatedTarget
    if (next instanceof Node && !event.currentTarget.contains(next)) {
      setOpen(false)
    }
  }

  function run(action: () => void) {
    closeAndFocusTrigger()
    action()
  }

  return (
    <div ref={rootRef} onKeyDown={handleKeyDown} onBlur={handleBlur} className={cx('relative', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Identity: ${fullName ?? 'Not set'}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((current) => !current)}
        className={cx(
          'inline-flex max-w-full min-h-11 cursor-pointer items-center gap-2 rounded-full border border-border bg-surface-2 py-1 pr-3 pl-1 font-semibold md:min-h-10',
          'hover:bg-surface-3',
        )}
      >
        <Avatar name={fullName ?? undefined} highlighted={fullName !== null} />
        <span className={cx('min-w-0 truncate', fullName === null && 'text-muted')}>{visibleName}</span>
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={cx(
          'absolute top-[calc(100%+6px)] right-0 z-30 flex min-w-40 flex-col gap-0.5 p-1.5',
          'rounded-xl border border-border bg-surface-2 shadow-[0_12px_32px_var(--color-shadow)]',
        )}
      >
        <Button variant="ghost" className="justify-start! border-transparent!" onClick={() => run(onChange)}>
          Change
        </Button>
        {fullName !== null && (
          <Button variant="ghost" className="justify-start! border-transparent!" onClick={() => run(onClear)}>
            Clear
          </Button>
        )}
      </div>
    </div>
  )
}
