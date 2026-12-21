import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { Button } from '../../atoms/Button'
import { cx } from '../../atoms/internal/cx'
import { Dialog } from '../../atoms/Dialog'
import { Icon } from '../../atoms/Icon'
import { IconButton } from '../../atoms/IconButton'
import { DayTile } from '../../molecules/DayTile'
import {
  addDays,
  formatDayOfMonth,
  formatMonthShort,
  formatWeekdayMonthDay,
  relativeDayLabel,
  type IsoDate,
} from '../../../lib/dates'

export interface DayPickerProps {
  open: boolean
  /** Forwarded from the dialog (Escape, overlay, close button); the page decides what dismissing means. */
  onOpenChange: (open: boolean) => void
  /** Today's date, from the page: the picker never reads the clock. */
  today: IsoDate
  /** The date centered on open. Missing, or outside the range, centers `today`. */
  initialDate?: IsoDate | null
  /** A tile was tapped. The picker does not close itself; the caller does. */
  onSelect: (date: IsoDate) => void
}

/** Days on each side of today: the track runs from today - 28 to today + 28 (57 tiles). */
const RANGE_DAYS = 28

/** One third of the track minus the two gaps (`gap-3`), so exactly three tiles fit. */
const TILE_WIDTH = 'w-[calc((100%_-_1.5rem)/3)]'

type DayTrackProps = Pick<DayPickerProps, 'today' | 'initialDate' | 'onSelect'> & {
  /** Filled with the centered tile, which the dialog focuses on open. */
  centerTileRef: RefObject<HTMLButtonElement | null>
}

/**
 * A focus this soon after a pointer press on the track comes from that press (a tap or a click on a
 * tile), not from the keyboard. On touch, the focus follows `pointerup` by a few milliseconds.
 */
const POINTER_FOCUS_MS = 500

/** Fully visible: the centered tile. */
const CENTERED_TILE_CLASS = 'scale-100 opacity-100'
/** Smaller, slightly blurred and faded: the tiles beside the center (decoration only). */
const SIDE_TILE_CLASS = 'scale-[0.85] blur-[1.5px] opacity-60'

/**
 * The arrows: translucent round buttons over the track's outer edges. `bottom-[37.5px]` with
 * `translate-y-1/2` centers them on the tiles' date box, whose height is fixed by `DayTile`
 * (bottom padding 4px + box 67px / 2). The important modifiers win over the atom's own classes.
 */
const ARROW_CLASS = cx(
  'absolute! bottom-[37.5px] z-10 translate-y-1/2',
  'border border-border bg-surface/85! shadow-[0_2px_8px_var(--color-shadow)] backdrop-blur-sm',
)

/**
 * The dialog's content: the tile track, the arrows and the "Today" button. It mounts with the
 * dialog content, which Radix renders one commit after `open` turns true, so its layout effect is
 * the first point where the tiles exist. It centers the initial tile there, before Radix moves
 * focus to it in a passive effect. The dialog unmounts it on close, so every open centers again.
 *
 * `centeredDate` drives the look (design.md Decision 7). A rAF-throttled scroll listener sets it to
 * the tile closest to the track's center, so the effect follows a swipe. The arrows, "Today" and a
 * focused tile set it right away and then scroll; while that scroll runs, measurements that have not
 * reached the target are ignored, so the effect does not flicker back. Any user scroll input
 * (pointer, touch, wheel) or the end of the scroll releases the target.
 *
 * Only keyboard (or programmatic) focus centers a tile. A tap or click focuses the tile on
 * mousedown; scrolling then would move another tile under the finger before mouseup, and the click
 * would land on the track instead of the tapped tile. So a focus right after a pointer press is
 * ignored, and the tap opens the tapped day.
 */
function DayTrack({ today, initialDate, onSelect, centerTileRef }: DayTrackProps) {
  const trackRef = useRef<HTMLUListElement>(null)
  const tilesRef = useRef(new Map<IsoDate, HTMLButtonElement>())
  /** The date a programmatic scroll is heading to, or null while the user scrolls freely. */
  const targetRef = useRef<IsoDate | null>(null)
  /** `timeStamp` of the last pointer press or release on the track. */
  const lastPointerRef = useRef(-Infinity)
  const dates = Array.from({ length: 2 * RANGE_DAYS + 1 }, (_, index) => addDays(today, index - RANGE_DAYS))
  const first = dates[0] ?? today
  const last = dates[dates.length - 1] ?? today
  // ISO dates compare correctly as strings.
  const center = initialDate && initialDate >= first && initialDate <= last ? initialDate : today
  const [centeredDate, setCenteredDate] = useState(center)

  useLayoutEffect(() => {
    // Instant: the track must open already centered, not animate from the first tile.
    tilesRef.current.get(center)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' })
  }, [center])

  useEffect(() => {
    const track = trackRef.current
    if (!track) return
    let frame = 0

    const measure = () => {
      frame = 0
      const box = track.getBoundingClientRect()
      const middle = box.left + box.width / 2
      let closest: IsoDate | null = null
      let closestDistance = Infinity
      for (const [date, tile] of tilesRef.current) {
        const rect = tile.getBoundingClientRect()
        const distance = Math.abs(rect.left + rect.width / 2 - middle)
        if (distance < closestDistance) {
          closest = date
          closestDistance = distance
        }
      }
      if (closest === null) return
      if (targetRef.current !== null) {
        if (closest !== targetRef.current) return
        targetRef.current = null
      }
      setCenteredDate(closest)
    }
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(measure)
    }
    const release = () => {
      targetRef.current = null
    }
    const onPointer = (event: PointerEvent) => {
      release()
      lastPointerRef.current = event.timeStamp
    }
    const onScrollEnd = () => {
      release()
      onScroll()
    }

    const pointerInput = ['pointerdown', 'pointerup'] as const
    const otherInput = ['touchstart', 'wheel'] as const
    track.addEventListener('scroll', onScroll, { passive: true })
    track.addEventListener('scrollend', onScrollEnd, { passive: true })
    for (const type of pointerInput) track.addEventListener(type, onPointer, { passive: true })
    for (const type of otherInput) track.addEventListener(type, release, { passive: true })
    return () => {
      track.removeEventListener('scroll', onScroll)
      track.removeEventListener('scrollend', onScrollEnd)
      for (const type of pointerInput) track.removeEventListener(type, onPointer)
      for (const type of otherInput) track.removeEventListener(type, release)
      if (frame !== 0) cancelAnimationFrame(frame)
    }
  }, [])

  /** Marks `date` as centered now and scrolls it to the center (smooth unless reduced motion). */
  const centerOn = (date: IsoDate) => {
    targetRef.current = date
    setCenteredDate(date)
    // 'auto' follows the track's CSS scroll-behavior: smooth, or instant with reduced motion.
    tilesRef.current.get(date)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'auto' })
  }

  const onTileFocus = (date: IsoDate, timeStamp: number) => {
    // Event time stamps share one clock, so the focus can be compared with the last pointer event.
    if (timeStamp - lastPointerRef.current < POINTER_FOCUS_MS) return
    centerOn(date)
  }

  const step = (delta: number, arrow: HTMLButtonElement) => {
    const next = addDays(centeredDate, delta)
    if (next < first || next > last) return
    centerOn(next)
    // At either end the arrow turns disabled, and a focused button that turns disabled drops the
    // focus out of the dialog. Hand it to the centered tile instead.
    if ((next === first || next === last) && document.activeElement === arrow) {
      tilesRef.current.get(next)?.focus({ preventScroll: true })
    }
  }

  const tileRef = (date: IsoDate) => (element: HTMLButtonElement | null) => {
    if (element) tilesRef.current.set(date, element)
    else tilesRef.current.delete(date)
    if (date === center) centerTileRef.current = element
  }

  return (
    <div className="flex flex-col gap-3 px-[18px] pb-[18px]">
      <div className="relative">
        <ul
          ref={trackRef}
          aria-label="Dates"
          className={cx(
            'm-0 flex list-none snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain p-0',
            '[scrollbar-width:none] motion-safe:scroll-smooth [&::-webkit-scrollbar]:hidden',
          )}
        >
          {/* Spacers one tile wide, so the first and last tiles can reach the center. */}
          <li aria-hidden="true" className={cx(TILE_WIDTH, 'shrink-0')} />
          {dates.map((date) => {
            const label = relativeDayLabel(date, today)
            const centered = date === centeredDate
            return (
              <li
                key={date}
                data-centered={centered || undefined}
                // React's onFocus bubbles: a tile that gets keyboard focus moves to the center.
                onFocus={(event) => onTileFocus(date, event.timeStamp)}
                className={cx(TILE_WIDTH, 'shrink-0 snap-center')}
              >
                <DayTile
                  ref={tileRef(date)}
                  label={label}
                  month={formatMonthShort(date)}
                  day={formatDayOfMonth(date)}
                  accessibleName={`${label}, ${formatWeekdayMonthDay(date)}`}
                  isToday={date === today}
                  onSelect={() => onSelect(date)}
                  // Only visual properties change, so the layout box and the snap points stay put.
                  className={cx(
                    'motion-safe:transition-[scale,filter,opacity] motion-safe:duration-200 motion-safe:ease-out',
                    centered ? CENTERED_TILE_CLASS : SIDE_TILE_CLASS,
                  )}
                />
              </li>
            )
          })}
          <li aria-hidden="true" className={cx(TILE_WIDTH, 'shrink-0')} />
        </ul>
        <IconButton
          label="Previous date"
          size="sm"
          disabled={centeredDate <= first}
          onClick={(event) => step(-1, event.currentTarget)}
          className={cx(ARROW_CLASS, '-left-2')}
        >
          <Icon name="chevron-left" />
        </IconButton>
        <IconButton
          label="Next date"
          size="sm"
          disabled={centeredDate >= last}
          onClick={(event) => step(1, event.currentTarget)}
          className={cx(ARROW_CLASS, '-right-2')}
        >
          <Icon name="chevron-right" />
        </IconButton>
      </div>
      <div className="flex justify-center">
        <Button onClick={() => centerOn(today)}>Today</Button>
      </div>
    </div>
  )
}

/**
 * "Choose a day" modal (change phone-start-day-picker, design.md Decisions 1, 2, 4 and 7): a native
 * horizontal scroll track with CSS scroll snap, one `DayTile` per date from today - 28 to today + 28.
 * Exactly three tiles are visible and one snaps to the center, so a left swipe shows later dates and
 * a right swipe earlier ones, with the browser's own momentum.
 *
 * - On open, `initialDate` (or `today` when it is missing or out of range) is centered without
 *   animation and takes the focus. The tiles are plain buttons in DOM order, so Tab walks them.
 * - The centered tile is full size and sharp; the others are smaller, faded and slightly blurred,
 *   and the effect follows the tile that reaches the center while swiping. A tile that gets focus
 *   moves to the center, so the focused tile is always the sharp one.
 * - "Previous date" / "Next date" float over the track's edges and move the tiles by one date; each
 *   is disabled at its end of the range. "Today" scrolls today's tile back to the center. Both
 *   scroll smoothly unless reduced motion is preferred (the track's `motion-safe:scroll-smooth`;
 *   the organism reads no media query).
 * - A tile tap, centered or not, calls `onSelect(date)`. Closing (Escape, overlay, close button) only calls
 *   `onOpenChange(false)`. The picker never closes itself.
 */
export function DayPicker({ open, onOpenChange, today, initialDate = null, onSelect }: DayPickerProps) {
  const centerTileRef = useRef<HTMLButtonElement | null>(null)

  return (
    <Dialog
      variant="modal"
      open={open}
      onOpenChange={onOpenChange}
      title="Choose a day"
      initialFocusRef={centerTileRef}
    >
      {/* Keyed so a new `today` or `initialDate` while open starts over, with its own centered date. */}
      <DayTrack
        key={`${today}|${initialDate ?? ''}`}
        today={today}
        initialDate={initialDate}
        onSelect={onSelect}
        centerTileRef={centerTileRef}
      />
    </Dialog>
  )
}
