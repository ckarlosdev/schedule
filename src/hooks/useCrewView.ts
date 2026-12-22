import type { CrewView } from '../lib/schedule'
import { crewViewStore } from './preferences'
import { useStoredValue } from './storedValue'

/** Remembers the crew view on the device. Module-level, so its identity is stable across renders. */
function setCrewView(view: CrewView): void {
  crewViewStore.set(view)
}

/**
 * The phone day view's crew view (`sq.crewView`, change day-view-all-names-and-comments, design.md
 * Decision 5): "All names" (`'all'`, the default when unset) or the "+N" summary (`'summary'`).
 * Unlike the mode, it does not depend on the identity.
 */
export function useCrewView(): [CrewView, (view: CrewView) => void] {
  const crewView = useStoredValue(crewViewStore) ?? 'all'
  return [crewView, setCrewView]
}
