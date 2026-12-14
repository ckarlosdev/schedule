import type { ComponentType } from 'react'

/** One component's demo: an anchored sub-section of the playground. */
export interface Demo {
  /** Anchor id, unique within its level (e.g. `button`). */
  id: string
  title: string
  /** Short hint for the reviewer, e.g. which prototype rule to compare against. */
  note?: string
  Component: ComponentType
}

/** One Atomic Design level: a top-level section of the playground. */
export interface DemoLevel {
  id: string
  title: string
  demos: Demo[]
}
