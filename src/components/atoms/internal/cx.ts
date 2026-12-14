/*
 * Private helpers shared by the atoms. Atoms may not import other atoms (design.md Decision 6), so
 * code that several atoms need (class joining, SVG icon paths) lives here instead. This folder holds
 * no components, and no atom barrel re-exports it.
 */

type ClassValue = string | false | null | undefined

/** Joins the truthy class names with a space. */
export function cx(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(' ')
}
