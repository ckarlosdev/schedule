import { fireEvent } from '@testing-library/react'

/**
 * Simulates a one-finger touch swipe on `element` (jsdom has no gestures): touch start at
 * (300, 100), one move by (dx, dy), then touch end. A negative `dx` is a swipe left.
 */
export function swipe(element: Element, dx: number, dy = 0): void {
  const startX = 300
  const startY = 100
  fireEvent.touchStart(element, { touches: [{ clientX: startX, clientY: startY }] })
  fireEvent.touchMove(element, { touches: [{ clientX: startX + dx, clientY: startY + dy }] })
  fireEvent.touchEnd(element)
}
