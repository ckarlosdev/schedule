/** Prefix of the fallback name that buildWeek gives employees missing from the catalog. */
const UNKNOWN_EMPLOYEE_PREFIX = 'Employee #'

/**
 * Short form of a full name for the compact job card (prototype `short`): the first token plus the
 * initial of the last token, "Austin Brandt" -> "Austin B.". A single token and the unknown-employee
 * fallback ("Employee #12") are returned unchanged, apart from trimming.
 */
export function shortName(name: string): string {
  const trimmed = name.trim()
  if (trimmed.startsWith(UNKNOWN_EMPLOYEE_PREFIX)) {
    return trimmed
  }
  const tokens = trimmed.split(/\s+/)
  const first = tokens[0] ?? ''
  const last = tokens[tokens.length - 1] ?? ''
  if (tokens.length < 2) {
    return trimmed
  }
  // Array.from keeps a leading surrogate pair (e.g. an emoji or rare script) as one character.
  const initial = Array.from(last)[0] ?? ''
  return `${first} ${initial}.`
}

/**
 * Job number as shown on cards and in the detail: "2402" -> "#2402". Unknown jobs already carry
 * their internal ID with a "#" ("#9999", see buildWeek), so no second "#" is added.
 */
export function jobNumberLabel(number: string): string {
  return number.startsWith('#') ? number : `#${number}`
}
