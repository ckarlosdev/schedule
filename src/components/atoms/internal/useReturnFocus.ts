import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react'

/** Returns the element when it can still take focus back: an element that is in the document. */
function connected(element: HTMLElement | null | undefined): HTMLElement | null {
  return element?.isConnected ? element : null
}

/**
 * True when the page has already put focus somewhere on purpose: a connected element other than
 * `<body>`, outside the overlay that is closing (`container`, the element Radix dispatches the
 * close event on).
 */
function focusPlacedOutside(container: EventTarget | null): boolean {
  const active = document.activeElement
  if (!(active instanceof HTMLElement) || active === document.body || !active.isConnected) return false
  return !(container instanceof Node && container.contains(active))
}

/**
 * Focus restoration for overlays that are opened from outside through a controlled `open` prop.
 *
 * Radix only returns focus to its own `Dialog.Trigger`, which our overlays never render, so on
 * close focus would fall to `<body>`. This hook remembers the element that had focus when `open`
 * became true and returns an `onCloseAutoFocus` handler that focuses it again (or `returnFocusRef`,
 * when given and still in the document).
 *
 * With no usable target (e.g. an overlay that opened on page load, with focus on `<body>`), focus
 * that the page has already moved outside the overlay stays there: the close event is prevented,
 * so Radix does not move it to `<body>` (change phone-start-day-picker: after a choice in the
 * load-time day picker, the day view focuses its heading). Otherwise Radix's default applies.
 */
export function useReturnFocus(
  open: boolean,
  returnFocusRef?: RefObject<HTMLElement | null>,
): (event: Event) => void {
  const openerRef = useRef<HTMLElement | null>(null)

  // Layout effects of this commit run before Radix's FocusScope moves focus into the content (it
  // does so in a passive effect), so `activeElement` is still the opener here.
  useLayoutEffect(() => {
    if (!open) return
    const active = document.activeElement
    openerRef.current = active instanceof HTMLElement && active !== document.body ? active : null
  }, [open])

  return useCallback(
    (event: Event) => {
      const target = connected(returnFocusRef?.current) ?? connected(openerRef.current)
      if (!target) {
        if (focusPlacedOutside(event.currentTarget)) event.preventDefault()
        return
      }
      event.preventDefault()
      // The opener was on screen when the overlay opened and the page could not scroll meanwhile.
      target.focus({ preventScroll: true })
    },
    [returnFocusRef],
  )
}
