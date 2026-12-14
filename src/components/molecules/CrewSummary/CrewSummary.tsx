import { Icon } from '../../atoms/Icon'
import { cx } from '../../atoms/internal/cx'

export interface CrewSummaryProps {
  /** Crew names in display order, already shortened by the caller (e.g. "Ana R."). */
  names: string[]
  /** How many names to show before the "+N" overflow. */
  max?: number
  /** Text shown when the crew is empty. */
  emptyLabel?: string
  /**
   * Index into `names` of the highlighted employee (the chosen one, or the employee filter's). When
   * that name is visible it gets the highlight color; inside "+N" it has no effect.
   */
  highlightedIndex?: number
  /**
   * Whether the highlighted employee is the chosen one: only then a visually hidden " (you)" is
   * added to the highlighted name. Default true.
   */
  highlightIsSelf?: boolean
  className?: string
}

/**
 * One-line crew summary for the compact job card (prototype `.crew-sum`): the first `max` names
 * and a bold "+N" for the rest. Screen readers hear "and N more" instead of "+N".
 */
export function CrewSummary({
  names,
  max = 3,
  emptyLabel = 'No crew assigned',
  highlightedIndex,
  highlightIsSelf = true,
  className,
}: CrewSummaryProps) {
  const limit = Math.max(0, max)
  const visible = names.slice(0, limit)
  const extra = names.length - visible.length
  const highlight =
    highlightedIndex !== undefined && highlightedIndex >= 0 && highlightedIndex < visible.length
      ? highlightedIndex
      : -1

  return (
    <span className={cx('flex items-center gap-1.5 text-[13px] text-muted', className)}>
      <Icon name="users" />
      {names.length === 0 ? (
        // Prototype `.no-crew`.
        <span className="text-[12.5px] text-faint italic">{emptyLabel}</span>
      ) : (
        <span className="min-w-0">
          {highlight === -1 ? (
            // Without a visible highlight the names stay a single text node.
            visible.join(', ')
          ) : (
            <HighlightedNames names={visible} index={highlight} isSelf={highlightIsSelf} />
          )}
          {extra > 0 && (
            <>
              {' '}
              <b aria-hidden="true" className="font-bold">
                +{extra}
              </b>
              <span className="sr-only">{`and ${extra} more`}</span>
            </>
          )}
        </span>
      )}
    </span>
  )
}

/** The visible names, comma-separated, with `names[index]` highlighted (and marked "you" if `isSelf`). */
function HighlightedNames({ names, index, isSelf }: { names: string[]; index: number; isSelf: boolean }) {
  const before = names.slice(0, index).map((name) => `${name}, `).join('')
  const after = names.slice(index + 1).map((name) => `, ${name}`).join('')
  return (
    <>
      {before}
      <span className="font-semibold text-me-highlight">
        {names[index]}
        {isSelf && <span className="sr-only"> (you)</span>}
      </span>
      {after}
    </>
  )
}
